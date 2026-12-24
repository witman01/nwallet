// The proof command: runs every attack on n.wallet on Stellar testnet and prints, for each one,
// what should happen, what actually happened, and the transaction hash or the network's error.
//
//   cd web && npm run proof            # print the table
//   cd web && npm run proof -- --save  # also write it to docs/proof-YYYY-MM-DD.md
//
// Fresh keys every run. Testnet only: nothing here is real money.

import {
  Address,
  BASE_FEE,
  Contract,
  Keypair,
  Operation,
  TransactionBuilder,
  authorizeEntry,
  nativeToScVal,
  humanizeEvents,
  rpc,
  scValToNative,
} from '@stellar/stellar-sdk'
import { writeFileSync } from 'node:fs'
import net from '../src/lib/network.json' with { type: 'json' }

const server = new rpc.Server(net.rpcUrl)

// The public testnet server is sometimes busy: wait and try again rather than give up.
async function retry(fn) {
  for (let i = 0; ; i++) {
    try {
      return await fn()
    } catch (e) {
      const busy = /queue full|retry later|429|503|ECONNRESET|fetch failed/i.test(String(e?.message ?? e))
      if (!busy || i >= 6) throw e
      await new Promise((r) => setTimeout(r, 1500 * (i + 1)))
    }
  }
}
const simulate = (tx) => retry(() => server.simulateTransaction(tx))
const UNIT = 10_000_000n
const DAY = 86_400
const usd = (n) => BigInt(Math.round(n * 100)) * (UNIT / 100n)
const addr = (a) => new Address(typeof a === 'string' ? a : a.publicKey()).toScVal()
const i128 = (n) => nativeToScVal(n, { type: 'i128' })
const u64 = (n) => nativeToScVal(BigInt(n), { type: 'u64' })
const u32 = (n) => nativeToScVal(n, { type: 'u32' })
const TX = 'https://stellar.expert/explorer/testnet/tx/'

const ERRORS = {
  1: 'Locked',
  2: 'NotOnList',
  3: 'BadLength',
  6: 'NotPending',
  11: 'OverLimit',
  12: 'LimitUp',
  13: 'Shorter',
}

// ---------- talking to the network ----------

async function fund(kp) {
  const r = await fetch(`${net.friendbot}?addr=${kp.publicKey()}`)
  if (!r.ok && r.status !== 400) throw new Error(`friendbot ${r.status}`)
}

/** The network's reason, short: "Error(Contract, #2) NotOnList" or "Error(Auth, InvalidAction)". */
function reason(text) {
  const c = String(text).match(/Error\(Contract, #(\d+)\)/)
  if (c) return `Error(Contract, #${c[1]}) ${ERRORS[c[1]] ?? ''}`.trim()
  const a = String(text).match(/Error\((Auth|WasmVm|Value|Storage|Context|Budget|Object|Crypto), (\w+)\)/)
  if (a) return `Error(${a[1]}, ${a[2]})`
  if (/non-existent|MissingValue|not found/i.test(text)) return 'no such function'
  return String(text).split('\n')[0].slice(0, 80)
}

/**
 * Builds, simulates and (if the simulation passes) sends one call.
 * `authSigner` signs the auth entries instead of the source, for the bad-signature attack.
 */
async function attempt(source, op, { authSigner } = {}) {
  const account = await retry(() => server.getAccount(source.publicKey()))
  let tx = new TransactionBuilder(account, { fee: BASE_FEE, networkPassphrase: net.passphrase })
    .addOperation(op)
    .setTimeout(60)
    .build()
  let sim = await simulate(tx)
  if (rpc.Api.isSimulationError(sim)) return { ok: false, where: 'simulation', error: reason(sim.error) }

  if (authSigner) {
    // sign every auth entry with the wrong key, then ask the network again
    const { sequence } = await server.getLatestLedger()
    const entries = await Promise.all(
      (sim.result?.auth ?? []).map((e) => authorizeEntry(e, authSigner, sequence + 100, net.passphrase)),
    )
    tx = new TransactionBuilder(account, { fee: BASE_FEE, networkPassphrase: net.passphrase })
      .addOperation(Operation.invokeHostFunction({ func: tx.operations[0].func, auth: entries }))
      .setTimeout(60)
      .build()
    sim = await simulate(tx)
    if (rpc.Api.isSimulationError(sim)) return { ok: false, where: 'simulation', error: reason(sim.error) }
  }

  const ready = rpc.assembleTransaction(tx, sim).build()
  ready.sign(source)
  let sent = await retry(() => server.sendTransaction(ready))
  for (let i = 0; i < 5 && sent.status === 'TRY_AGAIN_LATER'; i++) {
    await new Promise((r) => setTimeout(r, 2000 * (i + 1)))
    sent = await server.sendTransaction(ready)
  }
  if (sent.status === 'ERROR') return { ok: false, where: 'network', error: 'rejected on submit', hash: sent.hash }
  for (let i = 0; i < 60; i++) {
    await new Promise((r) => setTimeout(r, 1000))
    const got = await retry(() => server.getTransaction(sent.hash))
    if (got.status === 'SUCCESS') {
      return { ok: true, hash: sent.hash, value: got.returnValue ? scValToNative(got.returnValue) : undefined }
    }
    if (got.status === 'FAILED') {
      // the network's own reason, from the failed transaction's diagnostic events
      let why = 'transaction failed'
      try {
        const text = JSON.stringify(humanizeEvents(got.diagnosticEventsXdr ?? []), (_, v) =>
          typeof v === 'bigint' ? String(v) : v,
        )
        const m = text.match(/Error\((Auth|Contract), ?#?(\w+)\)/) ?? text.match(/"(Auth|auth)[^"]*"/)
        if (m) why = m[2] ? `Error(${m[1]}, ${m[2]})` : m[0]
      } catch {
        // keep the general reason
      }
      return { ok: false, where: 'network', error: `failed on the network: ${why}`, hash: sent.hash }
    }
  }
  throw new Error('timed out waiting for ' + sent.hash)
}

async function must(source, op, what) {
  const r = await attempt(source, op)
  if (!r.ok) throw new Error(`${what} failed: ${r.error}`)
  return r
}

async function read(contract, method, ...args) {
  const kp = Keypair.random()
  const { Account } = await import('@stellar/stellar-sdk')
  const tx = new TransactionBuilder(new Account(kp.publicKey(), '0'), {
    fee: BASE_FEE,
    networkPassphrase: net.passphrase,
  })
    .addOperation(new Contract(contract).call(method, ...args))
    .setTimeout(60)
    .build()
  const sim = await simulate(tx)
  return scValToNative(sim.result.retval)
}

const balance = async (who) => Number(await read(net.testDollar, 'balance', addr(who))) / Number(UNIT)

async function deploy(owner, wasmHash, args) {
  const salt = Buffer.alloc(32)
  crypto.getRandomValues(salt)
  const r = await must(
    owner,
    Operation.createCustomContract({
      address: new Address(owner.publicKey()),
      wasmHash: Buffer.from(wasmHash, 'hex'),
      salt,
      constructorArgs: args,
    }),
    'deploy',
  )
  return String(r.value)
}

// ---------- the run ----------

const rows = []
const log = (s) => process.stdout.write(s + '\n')

/** Records one row: `expect` is 'allowed' or the error the network must give. */
async function row(kind, name, expect, run) {
  process.stdout.write(`  ${name} … `)
  const r = await run()
  const actual = r.ok ? 'allowed' : r.error
  const pass = expect === 'allowed' ? r.ok : !r.ok && (expect === 'refused' || actual.startsWith(expect))
  rows.push({
    kind,
    name,
    expect,
    actual,
    proof: r.hash ? TX + r.hash : r.where === 'simulation' ? 'simulation' : '',
    pass,
  })
  log(pass ? 'ok' : `MISMATCH (got ${actual})`)
  return r
}

log('n.wallet proof: every attack, on Stellar testnet\n')
log('Setting up fresh accounts and a new wallet…')
const [owner, friend, attacker] = [Keypair.random(), Keypair.random(), Keypair.random()]
const landlord = Keypair.random()
const bookie = Keypair.random()
await Promise.all([owner, friend, attacker].map(fund))

const wallet = await deploy(owner, net.walletWasmHash, [
  addr(owner),
  addr(friend),
  addr(net.testDollar),
  nativeToScVal(false, { type: 'bool' }), // a real wallet: no 3-minute demo locks
])
const call = (method, ...args) => new Contract(wallet).call(method, ...args)
const token = (method, ...args) => new Contract(net.testDollar).call(method, ...args)
await must(owner, token('claim', addr(wallet), i128(usd(500))), 'add money')
await must(owner, call('add_safe', addr(landlord), i128(usd(100))), 'add landlord')
const { sequence } = await server.getLatestLedger()
const now = Math.floor(Date.now() / 1000)
const until = now + 30 * DAY
const locked = await must(owner, call('lock', u64(until)), 'lock')
log(`  wallet ${wallet}`)
log(`  landlord on the list, weekly limit $100; $500 in the wallet; locked for 30 days (${TX + locked.hash})\n`)

log('Running the checks…')
await row('control', 'Pay the landlord $60 (on the list, within the limit)', 'allowed', () =>
  attempt(owner, call('pay', addr(landlord), i128(usd(60)))),
)
await row('attack', 'Pay a new address $10', 'Error(Contract, #2)', () =>
  attempt(owner, call('pay', addr(bookie), i128(usd(10)))),
)
await row('attack', 'Pay the landlord $50 more (over the $100 limit)', 'Error(Contract, #11)', () =>
  attempt(owner, call('pay', addr(landlord), i128(usd(50)))),
)
const batcher = await deploy(owner, net.batcherWasmHash, [])
const batch = (amounts) =>
  new Contract(batcher).call(
    'pay_many',
    addr(owner),
    addr(wallet),
    addr(landlord),
    nativeToScVal(amounts.map(usd), { type: 'i128' }),
  )
await row(
  'attack',
  'Batch: $20 + $30 to the landlord in one transaction (over the limit)',
  'Error(Contract, #11)',
  () => attempt(owner, batch([20, 30])),
)
await row('control', 'Batch: $10 + $10 in one transaction (within the limit)', 'allowed', () =>
  attempt(owner, batch([10, 10])),
)
await row('attack', "Raise the landlord's limit to $1,000 while locked", 'Error(Contract, #12)', () =>
  attempt(owner, call('set_limit', addr(landlord), i128(usd(1000)))),
)
await row('attack', "approve(): let another address spend the wallet's money", 'refused', () =>
  attempt(owner, token('approve', addr(wallet), addr(attacker), i128(usd(500)), u32(sequence + 10_000))),
)
await row('attack', 'Move the money with the token directly (transfer from the wallet)', 'refused', () =>
  attempt(owner, token('transfer', addr(wallet), addr(attacker), i128(usd(100)))),
)
await row('attack', 'Remove the lock: set it to end now', 'Error(Contract, #3)', () =>
  attempt(owner, call('lock', u64(now))),
)
await row('attack', 'Remove the lock: call unlock() (there is none)', 'refused', () => attempt(owner, call('unlock')))
await row('attack', 'Shorten the lock by a day', 'Error(Contract, #13)', () =>
  attempt(owner, call('lock', u64(until - DAY))),
)
await row('attack', 'Change the friend to an accomplice', 'Error(Contract, #1)', () =>
  attempt(owner, call('set_friend', addr(attacker))),
)
const asked = await must(owner, call('ask', addr(bookie), i128(usd(5))), 'ask')
const id = Number(asked.value)
await row('control', 'The friend approves one payment of $5 to the new address', 'allowed', () =>
  attempt(friend, call('approve', u32(id))),
)
await row('attack', 'Use the same friend approval again', 'Error(Contract, #6)', () =>
  attempt(friend, call('approve', u32(id))),
)
const asked2 = await must(owner, call('ask', addr(bookie), i128(usd(200))), 'ask')
await row('attack', 'A stranger approves a request instead of the friend', 'refused', () =>
  attempt(attacker, call('approve', u32(Number(asked2.value)))),
)
const fake = await deploy(attacker, net.tokenWasmHash, [])
await must(attacker, new Contract(fake).call('claim', addr(wallet), i128(usd(100))), 'fake claim')
await row('attack', 'Wrong token: move another token out of the wallet', 'refused', () =>
  attempt(owner, new Contract(fake).call('transfer', addr(wallet), addr(attacker), i128(usd(100)))),
)
await row('attack', 'Bad signature: pay the landlord $1, signed with the wrong key', 'refused', () =>
  attempt(attacker, call('pay', addr(landlord), i128(usd(1))), { authSigner: attacker }),
)

const [w, l, b, a] = await Promise.all([wallet, landlord, bookie, attacker].map(balance))
const money = { wallet: w, landlord: l, newAddress: b, attacker: a }
const moneyOk = w === 415 && l === 80 && b === 5 && a === 0
log(`\nWhere the money is: wallet $${w}, landlord $${l}, new address $${b}, attacker $${a}`)
log(moneyOk ? 'Exactly as expected: $500 − $60 − $10 − $10 − $5 = $415.' : 'NOT what was expected.')

// ---------- the table ----------

log('')
rows.forEach((r, i) => {
  log(`${r.pass ? '✓' : '✗'} ${i + 1}. ${r.name}`)
  log(
    `     expected: ${r.expect === 'allowed' ? 'allowed' : `refused ${r.expect === 'refused' ? '' : r.expect}`.trim()}`,
  )
  log(`     actual:   ${r.actual === 'allowed' ? 'allowed' : `refused: ${r.actual}`}`)
  log(`     proof:    ${r.proof === 'simulation' ? 'refused in simulation, nothing sent' : r.proof}`)
})
const passed = rows.filter((r) => r.pass).length
log(`\n${passed} of ${rows.length} as expected. Money: ${moneyOk ? 'as expected' : 'NOT as expected'}.`)

if (process.argv.includes('--save')) {
  const day = new Date().toISOString().slice(0, 10)
  const md = [
    `# n.wallet proof run, ${day}`,
    '',
    'Every attack, run on Stellar testnet with fresh keys by `cd web && npm run proof`.',
    `Wallet: [${wallet}](https://stellar.expert/explorer/testnet/contract/${wallet}). Landlord on the list with a $100 weekly limit, $500 in the wallet, locked for 30 days ([lock](${TX + locked.hash})).`,
    '',
    '"simulation" means the network refused the call before it could be sent, with the error shown. A tx link on a refused row is a transaction the network took in and then failed: nothing moved.',
    '',
    '| | What was tried | Expected | Actual | Proof |',
    '|---|---|---|---|---|',
    ...rows.map(
      (r, i) =>
        `| ${r.pass ? '✓' : '✗'} | ${i + 1}. ${r.name} | ${r.expect === 'allowed' ? 'allowed' : `refused ${r.expect === 'refused' ? '' : r.expect}`} | ${r.actual === 'allowed' ? 'allowed' : `refused: ${r.actual}`} | ${r.proof.startsWith('http') ? `[tx](${r.proof})` : r.proof} |`,
    ),
    '',
    `Money afterwards: wallet $${money.wallet}, landlord $${money.landlord}, new address $${money.newAddress}, attacker $${money.attacker}. ${moneyOk ? 'Exactly as expected.' : 'Not as expected.'}`,
    '',
    `${passed} of ${rows.length} as expected.`,
    '',
  ].join('\n')
  const file = new URL(`../../docs/proof-${day}.md`, import.meta.url)
  writeFileSync(file, md)
  log(`Saved to docs/proof-${day}.md`)
}

process.exit(passed === rows.length && moneyOk ? 0 : 1)

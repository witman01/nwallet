// Talks to the nWallet contract on Stellar testnet.
// Keys live in this browser's storage. Testnet only: these keys never hold real money.

import {
  Account,
  Address,
  BASE_FEE,
  Contract,
  Keypair,
  Operation,
  TransactionBuilder,
  nativeToScVal,
  rpc,
  scValToNative,
  type xdr,
} from '@stellar/stellar-sdk'
import { Buffer } from 'buffer'
import net from './network.json'

export const TX_URL = 'https://stellar.expert/explorer/testnet/tx/'
export const CONTRACT_URL = 'https://stellar.expert/explorer/testnet/contract/'
export const UNIT = 10_000_000n

const server = new rpc.Server(net.rpcUrl)

/** Contract errors, by number, in plain words. Matches `Error` in contracts/no-wallet. */
export const ERRORS: Record<number, string> = {
  1: 'Your wallet is locked, so this has to wait until it opens.',
  2: "This person isn't on your list.",
  3: 'A lock is 7, 30 or 90 days.',
  4: 'The amount has to be more than zero.',
  5: "We couldn't find that request.",
  6: 'This request was already answered.',
  7: 'This request is more than a day old, so it has expired.',
  8: 'Your friend has to be someone else.',
  9: "Your wallet isn't locked, so you can pay directly.",
  10: "The wallet can't pay itself.",
}

export class ContractError extends Error {
  code: number
  constructor(code: number) {
    super(ERRORS[code] ?? 'The network said no.')
    this.code = code
  }
}

export class NetworkError extends Error {}

// ---------- keys and local names ----------

const store = {
  get: (k: string) => localStorage.getItem(`nw.${k}`),
  set: (k: string, v: string) => localStorage.setItem(`nw.${k}`, v),
  del: (k: string) => localStorage.removeItem(`nw.${k}`),
}

export function ownerKey(): Keypair | null {
  const s = store.get('owner')
  return s ? Keypair.fromSecret(s) : null
}

export function friendKey(): Keypair | null {
  const s = store.get('friendKey')
  return s ? Keypair.fromSecret(s) : null
}

export function newFriendKey(): Keypair {
  const kp = Keypair.random()
  store.set('friendKey', kp.secret())
  return kp
}

export const walletId = () => store.get('wallet')

export function names(): Record<string, string> {
  try {
    return JSON.parse(store.get('names') ?? '{}')
  } catch {
    return {}
  }
}

export function setName(address: string, name: string) {
  store.set('names', JSON.stringify({ ...names(), [address]: name }))
}

export function forgetWallet() {
  for (const k of ['owner', 'wallet', 'names', 'friendKey', 'since']) store.del(k)
}

export const randomAddress = () => Keypair.random().publicKey()

export function isAddress(a: string) {
  try {
    Keypair.fromPublicKey(a.trim())
    return true
  } catch {
    return false
  }
}

// ---------- amounts ----------

export const toUnits = (dollars: number) => BigInt(Math.round(dollars * 100)) * (UNIT / 100n)
export const toDollars = (units: bigint) => Number(units) / Number(UNIT)

// ---------- transactions ----------

async function fund(address: string) {
  try {
    await server.getAccount(address)
    return
  } catch {
    // not on the network yet
  }
  const r = await fetch(`${net.friendbot}?addr=${address}`)
  if (!r.ok) throw new NetworkError("We couldn't set up your test account. Try again in a minute.")
}

function contractError(message: string): ContractError | null {
  const m = message.match(/Error\(Contract, #(\d+)\)/)
  return m ? new ContractError(Number(m[1])) : null
}

async function submit(signer: Keypair, op: xdr.Operation): Promise<{ hash: string; value: unknown }> {
  let account
  try {
    account = await server.getAccount(signer.publicKey())
  } catch {
    throw new NetworkError("We couldn't reach the network. Your money is safe. Try again.")
  }
  const tx = new TransactionBuilder(account, { fee: BASE_FEE, networkPassphrase: net.passphrase })
    .addOperation(op)
    .setTimeout(60)
    .build()

  const sim = await server.simulateTransaction(tx)
  if (rpc.Api.isSimulationError(sim)) {
    throw contractError(sim.error) ?? new NetworkError('The network turned this down. Nothing was sent.')
  }
  const ready = rpc.assembleTransaction(tx, sim).build()
  ready.sign(signer)

  // The network can be busy for a moment: retry a few times before giving up.
  let sent = await server.sendTransaction(ready)
  for (let i = 0; i < 4 && sent.status === 'TRY_AGAIN_LATER'; i++) {
    await new Promise((r) => setTimeout(r, 2000 * (i + 1)))
    sent = await server.sendTransaction(ready)
  }
  if (sent.status === 'ERROR' || sent.status === 'TRY_AGAIN_LATER') {
    throw new NetworkError('The network is busy. Nothing was sent. Try again.')
  }

  for (let i = 0; i < 45; i++) {
    await new Promise((r) => setTimeout(r, 1000))
    const got = await server.getTransaction(sent.hash)
    if (got.status === rpc.Api.GetTransactionStatus.SUCCESS) {
      return { hash: sent.hash, value: got.returnValue ? scValToNative(got.returnValue) : undefined }
    }
    if (got.status === rpc.Api.GetTransactionStatus.FAILED) {
      throw new NetworkError('The network turned this down. Nothing was sent.')
    }
  }
  throw new NetworkError('This is taking longer than usual. Check again in a minute.')
}

async function read(contractId: string, method: string, ...args: xdr.ScVal[]): Promise<unknown> {
  const source = new Account(Keypair.random().publicKey(), '0')
  const tx = new TransactionBuilder(source, { fee: BASE_FEE, networkPassphrase: net.passphrase })
    .addOperation(new Contract(contractId).call(method, ...args))
    .setTimeout(60)
    .build()
  let sim
  try {
    sim = await server.simulateTransaction(tx)
  } catch {
    throw new NetworkError("We couldn't reach the network. Your money is safe.")
  }
  if (rpc.Api.isSimulationError(sim)) {
    throw contractError(sim.error) ?? new NetworkError("We couldn't read your wallet.")
  }
  return sim.result ? scValToNative(sim.result.retval) : undefined
}

const addr = (a: string) => new Address(a).toScVal()
const i128 = (n: bigint) => nativeToScVal(n, { type: 'i128' })
const u32 = (n: number) => nativeToScVal(n, { type: 'u32' })
const call = (wallet: string, method: string, ...args: xdr.ScVal[]) =>
  new Contract(wallet).call(method, ...args)

// ---------- the wallet ----------

export type ChainWallet = {
  id: string
  owner: string
  friend: string
  balance: bigint
  lockedUntil: number | null // ms
  safe: string[]
}

export type ChainRequest = {
  to: string
  amount: bigint
  created: number // ms
  status: 'pending' | 'approved' | 'declined' | 'cancelled'
}

const STATUS = ['pending', 'approved', 'declined', 'cancelled'] as const

function keysOf(m: unknown): string[] {
  if (m instanceof Map) return [...m.keys()].map(String)
  if (m && typeof m === 'object') return Object.keys(m)
  return []
}

export async function loadWallet(id: string): Promise<ChainWallet> {
  const s = (await read(id, 'state')) as Record<string, unknown>
  const until = Number(s.locked_until) * 1000
  return {
    id,
    owner: String(s.owner),
    friend: String(s.friend),
    balance: BigInt(s.balance as bigint),
    lockedUntil: until > Date.now() ? until : null,
    safe: keysOf(s.safe),
  }
}

export async function loadRequest(wallet: string, id: number): Promise<ChainRequest> {
  const r = (await read(wallet, 'request', u32(id))) as Record<string, unknown>
  return {
    to: String(r.to),
    amount: BigInt(r.amount as bigint),
    created: Number(r.created) * 1000,
    status: STATUS[Number(r.status)] ?? 'pending',
  }
}

/** Creates a test account and a wallet contract for it. `onStep` reports progress for the screen. */
export async function createWallet(
  friend: string,
  safe: { name: string; address: string }[],
  friendName: string,
  onStep: (step: number) => void,
): Promise<string> {
  const owner = ownerKey() ?? Keypair.random()
  store.set('owner', owner.secret())

  onStep(0)
  await fund(owner.publicKey())

  onStep(1)
  const salt = new Uint8Array(32)
  crypto.getRandomValues(salt)
  const { value } = await submit(
    owner,
    Operation.createCustomContract({
      address: new Address(owner.publicKey()),
      wasmHash: Buffer.from(net.walletWasmHash, 'hex'),
      salt: Buffer.from(salt),
      constructorArgs: [addr(owner.publicKey()), addr(friend), addr(net.testDollar)],
    }),
  )
  const id = String(value)
  store.set('wallet', id)
  store.set('since', String((await server.getLatestLedger()).sequence - 10))
  setName(friend, friendName)

  onStep(2)
  for (const p of safe) {
    setName(p.address, p.name)
    await submit(owner, call(id, 'add_safe', addr(p.address)))
  }

  onStep(3)
  await addMoney(id)
  return id
}

function owner(): Keypair {
  const k = ownerKey()
  if (!k) throw new NetworkError('No wallet on this device yet.')
  return k
}

export async function addMoney(wallet: string) {
  return submit(owner(), new Contract(net.testDollar).call('claim', addr(wallet), i128(500n * UNIT)))
}

export const addSafe = (wallet: string, payee: string) => submit(owner(), call(wallet, 'add_safe', addr(payee)))
export const removeSafe = (wallet: string, payee: string) =>
  submit(owner(), call(wallet, 'remove_safe', addr(payee)))
export const lock = (wallet: string, days: 7 | 30 | 90) => submit(owner(), call(wallet, 'lock', u32(days)))
export const pay = (wallet: string, to: string, amount: bigint) =>
  submit(owner(), call(wallet, 'pay', addr(to), i128(amount)))
export const ask = async (wallet: string, to: string, amount: bigint) => {
  const r = await submit(owner(), call(wallet, 'ask', addr(to), i128(amount)))
  return { ...r, id: Number(r.value) }
}
export const cancel = (wallet: string, id: number) => submit(owner(), call(wallet, 'cancel', u32(id)))

export async function answer(wallet: string, id: number, yes: boolean) {
  const k = friendKey()
  if (!k) throw new NetworkError("This device doesn't hold your friend key.")
  await fund(k.publicKey())
  return submit(k, call(wallet, yes ? 'approve' : 'decline', u32(id)))
}

// ---------- activity ----------

export type Activity = {
  id: string
  kind: 'locked' | 'paid' | 'added' | 'safe_added' | 'safe_removed' | 'requested' | 'answered' | 'friend_changed'
  at: number // ms
  hash: string
  to?: string
  amount?: bigint
  days?: number
  until?: number // ms
  requestId?: number
  status?: string
}

const KINDS = new Set(['locked', 'paid', 'safe_added', 'safe_removed', 'requested', 'answered', 'friend_changed'])

/** Everything the wallet did that the network still remembers (testnet keeps about a week), newest first. */
export async function loadActivity(wallet: string): Promise<Activity[]> {
  const { oldestLedger, latestLedger } = await server.getHealth()
  // The server scans about 10,000 ledgers per request, so ask for the history in windows, all at once.
  const since = Number(store.get('since') ?? 0)
  const from = Math.max(oldestLedger + 1, since > 0 ? since : latestLedger - 120_000)
  const filters: rpc.Api.EventFilter[] = [
    { type: 'contract', contractIds: [wallet] },
    {
      type: 'contract',
      contractIds: [net.testDollar],
      topics: [[nativeToScVal('mint', { type: 'symbol' }).toXDR('base64'), addr(wallet).toXDR('base64')]],
    },
  ]
  const STEP = 9_000
  const windows: number[] = []
  for (let start = from; start <= latestLedger; start += STEP) windows.push(start)
  const pages = await Promise.all(
    windows.map((start) =>
      server.getEvents({ startLedger: start, endLedger: Math.min(start + STEP, latestLedger + 1), limit: 200, filters }),
    ),
  )
  const res = { events: pages.flatMap((p) => p.events) }

  const out: Activity[] = []
  for (const e of res.events) {
    const name = String(scValToNative(e.topic[0]))
    const data = scValToNative(e.value) as Record<string, unknown> | bigint
    const base = { id: e.id, at: Date.parse(e.ledgerClosedAt), hash: e.txHash }
    const d = (typeof data === 'object' ? data : {}) as Record<string, unknown>
    if (name === 'mint') {
      out.push({ ...base, kind: 'added', amount: BigInt(data as bigint) })
    } else if (KINDS.has(name)) {
      const topic1 = e.topic[1] ? scValToNative(e.topic[1]) : undefined
      out.push({
        ...base,
        kind: name as Activity['kind'],
        to: (d.to as string) ?? (name !== 'requested' && name !== 'answered' ? (topic1 as string) : undefined) ?? (d.friend as string),
        amount: d.amount !== undefined ? BigInt(d.amount as bigint) : undefined,
        days: d.days !== undefined ? Number(d.days) : undefined,
        until: d.until !== undefined ? Number(d.until) * 1000 : undefined,
        requestId: name === 'requested' || name === 'answered' ? Number(topic1) : undefined,
        status: d.status !== undefined ? STATUS[Number(d.status)] : undefined,
      })
    }
  }
  return out.sort((a, b) => b.at - a.at)
}

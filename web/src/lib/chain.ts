// Talks to the n.wallet contract on Stellar testnet.
// Keys live in this browser's storage. Testnet only: these keys never hold real money.

import {
  Account,
  Address,
  BASE_FEE,
  Contract,
  Keypair,
  Operation,
  SorobanDataBuilder,
  StrKey,
  TransactionBuilder,
  authorizeEntry,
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
  11: "That's more than this person's weekly limit.",
  12: 'While your wallet is locked, a limit can go down but never up.',
  13: 'A lock can be made longer, never shorter.',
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

// `nw2.`: wallets made with the first contract (no weekly limits) are left behind on purpose.
const store = {
  get: (k: string) => localStorage.getItem(`nw2.${k}`),
  set: (k: string, v: string) => localStorage.setItem(`nw2.${k}`, v),
  del: (k: string) => localStorage.removeItem(`nw2.${k}`),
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
  for (const k of ['owner', 'wallet', 'names', 'friendKey', 'since', 'note', 'kept']) store.del(k)
}

// ---------- things kept on this device only, never on-chain or on a server ----------

export type Note = { text: string; at: number }

export function note(): Note | null {
  try {
    const n = JSON.parse(store.get('note') ?? 'null')
    return n && typeof n.text === 'string' ? n : null
  } catch {
    return null
  }
}

export function setNote(text: string) {
  const t = text.trim().slice(0, 120)
  if (t) store.set('note', JSON.stringify({ text: t, at: Date.now() }))
  else store.del('note')
}

/** The lock (its end time) whose "You kept it" screen was already shown or put off. */
export const keptSeen = () => Number(store.get('kept') ?? 0)
export const setKeptSeen = (until: number) => store.set('kept', String(until))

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

const funding = new Map<string, Promise<void>>()

/** Gets test lumens for an account once; asking again while it's on its way waits for the same answer. */
function fund(address: string): Promise<void> {
  let p = funding.get(address)
  if (!p) {
    p = fundOnce(address)
    funding.set(address, p)
    p.catch(() => funding.delete(address))
  }
  return p
}

async function exists(address: string) {
  try {
    await server.getAccount(address)
    return true
  } catch {
    return false
  }
}

async function fundOnce(address: string) {
  if (await exists(address)) return
  const r = await fetch(`${net.friendbot}?addr=${address}`)
  // friendbot answers 400 when the account is already funded
  if (!r.ok && !(await exists(address))) {
    throw new NetworkError("We couldn't set up your test account. Try again in a minute.")
  }
}

function contractError(message: string): ContractError | null {
  const m = message.match(/Error\(Contract, #(\d+)\)/)
  return m ? new ContractError(Number(m[1])) : null
}

async function submit(
  signer: Keypair,
  op: xdr.Operation,
  /** Extra room for checking signatures the simulation didn't count. */
  headroom = false,
): Promise<{ hash: string; value: unknown }> {
  let account
  try {
    account = await server.getAccount(signer.publicKey())
  } catch {
    throw new NetworkError("We couldn't reach the network. Your money is safe. Try again.")
  }
  // with headroom, the fee also covers the larger resource fee set below
  const fee = headroom ? '400000' : BASE_FEE
  const tx = new TransactionBuilder(account, { fee, networkPassphrase: net.passphrase })
    .addOperation(op)
    .setTimeout(60)
    .build()

  const sim = await server.simulateTransaction(tx)
  if (rpc.Api.isSimulationError(sim)) {
    console.warn('simulation failed', sim.error)
    throw contractError(sim.error) ?? new NetworkError('The network turned this down. Nothing was sent.')
  }
  const assembled = rpc.assembleTransaction(tx, sim)
  if (headroom) {
    const data = sim.transactionData.build()
    const r = data.resources
    assembled.setSorobanData(
      new SorobanDataBuilder(data)
        .setResources(
          Math.ceil(Number(r.instructions) * 1.3) + 2_000_000,
          Number(r.diskReadBytes) + 4_000,
          Number(r.writeBytes) + 4_000,
        )
        .setResourceFee(BigInt(sim.minResourceFee) + 200_000n)
        .build(),
    )
  }
  const ready = assembled.build()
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

  for (let i = 0; i < 90; i++) {
    await new Promise((r) => setTimeout(r, i < 2 ? 1500 : 500))
    const got = await server.getTransaction(sent.hash)
    if (got.status === rpc.Api.GetTransactionStatus.SUCCESS) {
      return { hash: sent.hash, value: got.returnValue ? scValToNative(got.returnValue) : undefined }
    }
    if (got.status === rpc.Api.GetTransactionStatus.FAILED) {
      console.warn('transaction failed', sent.hash)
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
    console.warn('simulation failed', sim.error)
    throw contractError(sim.error) ?? new NetworkError("We couldn't read your wallet.")
  }
  return sim.result ? scValToNative(sim.result.retval) : undefined
}

const addr = (a: string) => new Address(a).toScVal()
const i128 = (n: bigint) => nativeToScVal(n, { type: 'i128' })
const u32 = (n: number) => nativeToScVal(n, { type: 'u32' })
const u64 = (n: number) => nativeToScVal(BigInt(n), { type: 'u64' })
const call = (wallet: string, method: string, ...args: xdr.ScVal[]) => new Contract(wallet).call(method, ...args)

// ---------- the wallet ----------

export type ChainWallet = {
  id: string
  owner: string
  friend: string
  balance: bigint
  lockedUntil: number | null // ms, null when open
  lastLock: { from: number; until: number } | null // ms, the latest lock even if it has ended
  demo: boolean
  limits: Record<string, bigint> // safe-list address -> weekly limit
  spent: Record<string, bigint> // paid this week of the lock
  weekEnds: number | null // ms
}

export type ChainRequest = {
  to: string
  amount: bigint
  created: number // ms
  status: 'pending' | 'approved' | 'declined' | 'cancelled'
}

const STATUS = ['pending', 'approved', 'declined', 'cancelled'] as const

function amounts(m: unknown): Record<string, bigint> {
  const entries = m instanceof Map ? [...m.entries()] : m && typeof m === 'object' ? Object.entries(m) : []
  return Object.fromEntries(entries.map(([k, v]) => [String(k), BigInt(v as bigint)]))
}

export async function loadWallet(id: string): Promise<ChainWallet> {
  const s = (await read(id, 'state')) as Record<string, unknown>
  const until = Number(s.locked_until) * 1000
  const from = Number(s.locked_from) * 1000
  // the chain's clock, not this device's, decides whether it is locked
  const now = Number(s.now) * 1000
  return {
    id,
    owner: String(s.owner),
    friend: String(s.friend),
    balance: BigInt(s.balance as bigint),
    lockedUntil: until > now ? until : null,
    lastLock: until > 0 ? { from, until } : null,
    demo: Boolean(s.demo),
    limits: amounts(s.safe),
    spent: amounts(s.spent),
    weekEnds: Number(s.week_ends) > 0 ? Number(s.week_ends) * 1000 : null,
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

// ---------- faster set-up ----------
// Each account can only send one transaction per ledger. To save the list and add test dollars at the
// same time, throwaway helper accounts send them, and the owner only signs its permission for each call.

let helpers: Promise<Keypair>[] = []

/** Starts making the test accounts as soon as set-up opens, so they're ready when it's time to create. */
export function warmUp() {
  if (!ownerKey()) store.set('owner', Keypair.random().secret())
  void fund(ownerKey()!.publicKey()).catch(() => {})
  while (helpers.length < 4) helpers.push(newHelper())
}

function newHelper(): Promise<Keypair> {
  const k = Keypair.random()
  const p = fund(k.publicKey()).then(() => k)
  p.catch(() => {})
  return p
}

function takeHelper(): Promise<Keypair> {
  const h = helpers.shift() ?? newHelper()
  // a failed pre-funding gets one fresh try
  return h.catch(() => newHelper())
}

/** Sends `op` from a helper account; `auth`, if given, signs the contract's permission request. */
async function submitVia(op: xdr.Operation, auth?: Keypair) {
  const helper = await takeHelper()
  if (!auth) return submit(helper, op)
  const account = await server.getAccount(helper.publicKey())
  const draft = new TransactionBuilder(account, { fee: BASE_FEE, networkPassphrase: net.passphrase })
    .addOperation(op)
    .setTimeout(60)
    .build()
  const sim = await server.simulateTransaction(draft)
  if (rpc.Api.isSimulationError(sim)) {
    console.warn('simulation failed', sim.error)
    throw contractError(sim.error) ?? new NetworkError('The network turned this down. Nothing was sent.')
  }
  const until = (await server.getLatestLedger()).sequence + 60
  // authorizeEntry leaves anything that isn't a request for the owner's signature as it is
  const signed = await Promise.all((sim.result?.auth ?? []).map((e) => authorizeEntry(e, auth, until, net.passphrase)))
  const { func } = Operation.fromXDRObject(op) as Operation.InvokeHostFunction
  return submit(helper, Operation.invokeHostFunction({ func, auth: signed }), true)
}

export async function createWallet(
  friend: string,
  safe: { name: string; address: string; limit: number }[],
  friendName: string,
  onStep: (step: number) => void,
): Promise<string> {
  if (!ownerKey()) warmUp()
  const owner = ownerKey()!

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
      // demo: on testnet a lock can also be 3 minutes, to see one end
      constructorArgs: [
        addr(owner.publicKey()),
        addr(friend),
        addr(net.testDollar),
        nativeToScVal(true, { type: 'bool' }),
      ],
    }),
  )
  const id = String(value)
  store.set('wallet', id)
  store.set('since', String((await server.getLatestLedger()).sequence - 10))
  setName(friend, friendName)

  // The list and the test dollars go out together, each from its own helper account.
  onStep(2)
  for (const p of safe) setName(p.address, p.name)
  await Promise.all([
    ...safe.map((p) => submitVia(call(id, 'add_safe', addr(p.address), i128(toUnits(p.limit))), owner)),
    submitVia(new Contract(net.testDollar).call('claim', addr(id), i128(500n * UNIT))),
  ])
  onStep(3)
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

export const addSafe = (wallet: string, payee: string, limit: number) =>
  submit(owner(), call(wallet, 'add_safe', addr(payee), i128(toUnits(limit))))
export const setLimit = (wallet: string, payee: string, limit: number) =>
  submit(owner(), call(wallet, 'set_limit', addr(payee), i128(toUnits(limit))))
export const removeSafe = (wallet: string, payee: string) => submit(owner(), call(wallet, 'remove_safe', addr(payee)))
/** Locks until `until` (ms). */
export const lock = (wallet: string, until: number) =>
  submit(owner(), call(wallet, 'lock', u64(Math.floor(until / 1000))))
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
  kind:
    | 'locked'
    | 'paid'
    | 'added'
    | 'safe_added'
    | 'safe_removed'
    | 'limit_set'
    | 'requested'
    | 'answered'
    | 'friend_changed'
  at: number // ms
  hash: string
  to?: string
  amount?: bigint
  days?: number
  until?: number // ms
  limit?: bigint
  requestId?: number
  status?: string
}

const KINDS = new Set([
  'locked',
  'paid',
  'safe_added',
  'safe_removed',
  'limit_set',
  'requested',
  'answered',
  'friend_changed',
])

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
      server.getEvents({
        startLedger: start,
        endLedger: Math.min(start + STEP, latestLedger + 1),
        limit: 200,
        filters,
      }),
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
        to:
          (d.to as string) ??
          (name !== 'requested' && name !== 'answered' ? (topic1 as string) : undefined) ??
          (d.friend as string),
        amount: d.amount !== undefined ? BigInt(d.amount as bigint) : undefined,
        days: d.from !== undefined ? Math.round((Number(d.until) - Number(d.from)) / 86_400) : undefined,
        limit: d.limit !== undefined ? BigInt(d.limit as bigint) : undefined,
        until: d.until !== undefined ? Number(d.until) * 1000 : undefined,
        requestId: name === 'requested' || name === 'answered' ? Number(topic1) : undefined,
        status: d.status !== undefined ? STATUS[Number(d.status)] : undefined,
      })
    }
  }
  return out.sort((a, b) => b.at - a.at)
}

// ---------- receipts ----------

export type Receipt = {
  hash: string
  /** Short, unique receipt number, taken from the transaction hash: NW-2B83-39AB */
  uid: string
  at: number
  ledger: number
  from: string
  to: string
  amount: bigint
  /** Paid through the friend's approval rather than straight from the list. */
  approved: boolean
}

export const receiptId = (hash: string) => `NW-${hash.slice(0, 4)}-${hash.slice(4, 8)}`.toUpperCase()

/** Reads one payment back from Stellar, so a receipt can't be made up: the token's own transfer event,
 * sent from an n.wallet contract that also published "paid" in the same transaction. */
export async function loadReceipt(hash: string): Promise<Receipt> {
  if (!/^[0-9a-f]{64}$/i.test(hash)) throw new NetworkError("This receipt link isn't complete.")
  let t
  try {
    t = await server.getTransaction(hash.toLowerCase())
  } catch {
    throw new NetworkError("We couldn't reach the network. Try again in a moment.")
  }
  if (t.status !== rpc.Api.GetTransactionStatus.SUCCESS) {
    throw new NetworkError(
      t.status === rpc.Api.GetTransactionStatus.NOT_FOUND
        ? "We couldn't find this payment. Testnet keeps about a week of history."
        : 'This transaction did not go through, so there is no receipt.',
    )
  }
  const events = t.events.contractEventsXdr.flat().map((e) => {
    const body = e.body.v0
    return {
      contract: StrKey.encodeContract(Buffer.from(e.contractId!.toXDR())),
      topics: body.topics.map((x) => scValToNative(x)),
      data: scValToNative(body.data),
    }
  })
  const transfer = events.find((e) => e.contract === net.testDollar && e.topics[0] === 'transfer')
  const from = transfer ? String(transfer.topics[1]) : ''
  const paid = events.find((e) => e.contract === from && e.topics[0] === 'paid')
  if (!transfer || !paid) throw new NetworkError("This transaction isn't an n.wallet payment.")
  return {
    hash: hash.toLowerCase(),
    uid: receiptId(hash),
    at: t.createdAt * 1000,
    ledger: t.ledger,
    from,
    to: String(transfer.topics[2]),
    amount: BigInt(transfer.data as bigint),
    approved: events.some((e) => e.contract === from && e.topics[0] === 'answered'),
  }
}

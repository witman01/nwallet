// Wallet data for the screens. For now this is example data chosen by `?state=`;
// the next step reads the same shape from the wallet on Stellar testnet.

export type Payee = { name: string; address: string }

export type Wallet = {
  balance: number // in dollars
  lockedUntil: number | null // ms since epoch, null when open
  safe: Payee[]
  friend: Payee
}

export type Load =
  | { kind: 'loading' }
  | { kind: 'error'; message: string }
  | { kind: 'ready'; wallet: Wallet }

const DAY = 86_400_000

const safe: Payee[] = [
  { name: 'Landlord, Mr Adeyemi', address: 'GBX4RKQ7VZ3M2TLOJ5AW6HN8CDEP9FSU1YGI0QXL4MBNR7TCAKW2D7FQ' },
  { name: 'Chidi Grammar School', address: 'GCQ7M3XWPLV2HAZ8NK5ER4TJ6DYBSOUF9I0GQC1WMXEL3RNVPA6TK2HB' },
  { name: 'Mum', address: 'GA2NV8PKXQ5MJ3RL7WTE4ZHC6YDBO9SUF1IGA0KQNXM3PLR8VTEW5JCD' },
]

const friend: Payee = {
  name: 'Tolu',
  address: 'GDTL5WQ3XKM8PNV2RZ7HJ4AEC6YBO9SUF1IGD0LQWXN3KMP8RVTE5ZAB',
}

/** Example wallet for each screen state, so every state can be checked. */
export function exampleWallet(state: string | null, now = Date.now()): Load {
  switch (state) {
    case 'loading':
      return { kind: 'loading' }
    case 'error':
      return { kind: 'error', message: "We couldn't reach the network. Your money is safe." }
    case 'empty':
      return { kind: 'ready', wallet: { balance: 0, lockedUntil: null, safe: [], friend } }
    case 'locked':
      return {
        kind: 'ready',
        wallet: { balance: 1240, lockedUntil: now + 23 * DAY - 3_600_000, safe, friend },
      }
    default:
      return { kind: 'ready', wallet: { balance: 1240, lockedUntil: null, safe, friend } }
  }
}

export const money = (n: number) =>
  n.toLocaleString('en-US', { style: 'currency', currency: 'USD' })

export const shortAddress = (a: string) => `${a.slice(0, 4)}…${a.slice(-4)}`

export function daysLeft(until: number, now = Date.now()) {
  return Math.max(1, Math.ceil((until - now) / DAY))
}

export const longDate = (t: number) =>
  new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })

export const isLocked = (w: Wallet, now = Date.now()) => w.lockedUntil !== null && w.lockedUntil > now

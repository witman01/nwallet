// Wallet data for the screens: read from Stellar testnet, or example data when `?state=` is set
// (open, locked, empty, loading, error), so every state can be checked without a wallet.

import { useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { loadWallet, names, NetworkError, toDollars, walletId } from './chain'

export type Payee = { name: string; address: string }

/** Someone on the always-allowed list, with their weekly limit and what they've had this week. */
export type SafePayee = Payee & { limit: number; spent: number }

export type Wallet = {
  id?: string
  balance: number // in dollars
  lockedUntil: number | null // ms since epoch, null when open
  lastLock: { from: number; until: number } | null // the latest lock, even once it has ended
  weekEnds: number | null // when this week's limits start again
  demo: boolean
  safe: SafePayee[]
  friend: Payee
}

export type Load =
  { kind: 'loading' } | { kind: 'error'; message: string } | { kind: 'ready'; wallet: Wallet } | { kind: 'none' }

const DAY = 86_400_000

const people: (Payee & { limit: number })[] = [
  { name: 'Landlord, Mr Adeyemi', address: 'GBX4RKQ7VZ3M2TLOJ5AW6HN8CDEP9FSU1YGI0QXL4MBNR7TCAKW2D7FQ', limit: 400 },
  { name: 'Chidi Grammar School', address: 'GCQ7M3XWPLV2HAZ8NK5ER4TJ6DYBSOUF9I0GQC1WMXEL3RNVPA6TK2HB', limit: 150 },
  { name: 'Mum', address: 'GA2NV8PKXQ5MJ3RL7WTE4ZHC6YDBO9SUF1IGA0KQNXM3PLR8VTEW5JCD', limit: 100 },
]
const spentThisWeek = [300, 0, 60]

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
      return { kind: 'ready', wallet: { ...base, balance: 0, safe: [] } }
    case 'locked': {
      const until = morningOf(now + 23 * DAY)
      return {
        kind: 'ready',
        wallet: {
          ...base,
          lockedUntil: until,
          lastLock: { from: until - 30 * DAY, until },
          weekEnds: now + 2 * DAY + 5 * 3_600_000,
          safe: people.map((p, i) => ({ ...p, spent: spentThisWeek[i] })),
        },
      }
    }
    case 'kept':
      // a 30-day lock that ended this morning
      return {
        kind: 'ready',
        wallet: { ...base, lastLock: { from: now - 30 * DAY - 3_600_000, until: now - 3_600_000 } },
      }
    default:
      return { kind: 'ready', wallet: base }
  }
}

const base: Wallet = {
  balance: 1240,
  lockedUntil: null,
  lastLock: null,
  weekEnds: null,
  demo: true,
  safe: people.map((p) => ({ ...p, spent: 0 })),
  friend,
}

// ---------- the lock's end: 9 in the morning, local time, on the last day ----------

export const DEMO_LOCK_MS = 3 * 60_000

/** 9:00 local time on the day of `t`. */
export function morningOf(t: number) {
  const d = new Date(t)
  d.setHours(9, 0, 0, 0)
  return d.getTime()
}

/** When a lock chosen now would open: 9 am local on the last day, or in 3 minutes for the demo. */
export function lockEnd(choice: 7 | 30 | 90 | 'demo', now = Date.now()) {
  return choice === 'demo' ? now + DEMO_LOCK_MS : morningOf(now + choice * DAY)
}

export const dateAndTime = (t: number) =>
  new Date(t).toLocaleString('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  })

export const timeOnly = (t: number) =>
  new Date(t).toLocaleTimeString('en-GB', { hour: 'numeric', minute: '2-digit', hour12: true })

/** "30 days", "1 day", "3 minutes": how long a lock lasted, for the "You kept it" screen. */
export function lockLength(from: number, until: number) {
  const ms = until - from
  if (ms < DAY / 2) {
    const m = Math.max(1, Math.round(ms / 60_000))
    return `${m} minute${m === 1 ? '' : 's'}`
  }
  const d = Math.round(ms / DAY)
  return `${d} day${d === 1 ? '' : 's'}`
}

export const money = (n: number) => n.toLocaleString('en-US', { style: 'currency', currency: 'USD' })

export const shortAddress = (a: string) => `${a.slice(0, 4)}…${a.slice(-4)}`

export function daysLeft(until: number, now = Date.now()) {
  return Math.max(1, Math.ceil((until - now) / DAY))
}

/** "23 days", or "2 minutes" near the end of a short demo lock. */
export function timeLeft(until: number, now = Date.now()) {
  const ms = until - now
  if (ms < DAY) {
    const h = Math.floor(ms / 3_600_000)
    if (h >= 1) return { n: h, unit: h === 1 ? 'hour' : 'hours' }
    const m = Math.max(1, Math.ceil(ms / 60_000))
    return { n: m, unit: m === 1 ? 'minute' : 'minutes' }
  }
  const d = daysLeft(until, now)
  return { n: d, unit: d === 1 ? 'day' : 'days' }
}

export const longDate = (t: number) =>
  new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })

export const isLocked = (w: Wallet, now = Date.now()) => w.lockedUntil !== null && w.lockedUntil > now

/** Lock state for the colours: null while loading, so the screen doesn't flash. */
export const lockOf = (load: Load): boolean | null =>
  load.kind === 'ready' ? isLocked(load.wallet) : load.kind === 'loading' ? null : false

const label = (address: string, fallback: string) => names()[address] ?? fallback

/** The wallet on this device, read from the chain, or example data when `?state=` is set. */
export function useWallet(): { load: Load; refresh: () => void; example: boolean } {
  const [params] = useSearchParams()
  const example = params.get('state')
  const [load, setLoad] = useState<Load>(() =>
    example ? exampleWallet(example) : walletId() ? { kind: 'loading' } : { kind: 'none' },
  )
  const [tick, setTick] = useState(0)
  const refresh = useCallback(() => setTick((t) => t + 1), [])

  useEffect(() => {
    if (example) {
      setLoad(exampleWallet(example))
      return
    }
    const id = walletId()
    if (!id) {
      setLoad({ kind: 'none' })
      return
    }
    let live = true
    loadWallet(id)
      .then((w) => {
        if (!live) return
        setLoad({
          kind: 'ready',
          wallet: {
            id,
            balance: toDollars(w.balance),
            lockedUntil: w.lockedUntil,
            lastLock: w.lastLock,
            weekEnds: w.weekEnds,
            demo: w.demo,
            safe: Object.entries(w.limits).map(([a, limit]) => ({
              address: a,
              name: label(a, 'Saved person'),
              limit: toDollars(limit),
              spent: toDollars(w.spent[a] ?? 0n),
            })),
            friend: { address: w.friend, name: label(w.friend, 'Your friend') },
          },
        })
      })
      .catch((e) => {
        if (live) {
          setLoad({
            kind: 'error',
            message: e instanceof NetworkError ? e.message : "We couldn't read your wallet. Your money is safe.",
          })
        }
      })
    return () => {
      live = false
    }
  }, [example, tick])

  return { load, refresh, example: Boolean(example) }
}

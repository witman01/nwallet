// Scheduled payments to people on the always-allowed list.
// They are kept on this phone and sent the next time the app is open on or after the day, signed by the
// same key as any other payment. Because they only go to people on the list, the contract allows them even
// while the wallet is locked, up to each person's weekly limit; the chain still checks every one.

import { useCallback, useEffect, useState } from 'react'
import { ContractError, pay, toUnits, walletId } from './chain'

export type Repeat = 'once' | 'weekly' | 'monthly'

export type Scheduled = {
  id: string
  to: string // address on the list
  name: string
  amount: number // dollars
  next: number // ms: when it is next due
  repeat: Repeat
  last?: { at: number; hash?: string; error?: string }
}

const KEY = 'nw2.schedules'
const DAY = 86_400_000

const read = (): Scheduled[] => {
  try {
    const all = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, Scheduled[]>
    return all[walletId() ?? ''] ?? []
  } catch {
    return []
  }
}

const write = (list: Scheduled[]) => {
  let all: Record<string, Scheduled[]> = {}
  try {
    all = JSON.parse(localStorage.getItem(KEY) ?? '{}')
  } catch {
    /* start again */
  }
  all[walletId() ?? ''] = list
  localStorage.setItem(KEY, JSON.stringify(all))
  window.dispatchEvent(new Event('nw-schedules'))
}

/** 9 in the morning on the given day. */
export const morningOn = (t: number) => {
  const d = new Date(t)
  d.setHours(9, 0, 0, 0)
  return d.getTime()
}

/** When a repeating payment falls due after `t`. */
export function following(t: number, repeat: Repeat) {
  if (repeat === 'weekly') return t + 7 * DAY
  const d = new Date(t)
  d.setMonth(d.getMonth() + 1)
  return d.getTime()
}

export function addScheduled(s: Omit<Scheduled, 'id'>) {
  write([...read(), { ...s, id: crypto.randomUUID() }].sort((a, b) => a.next - b.next))
}

export function removeScheduled(id: string) {
  write(read().filter((s) => s.id !== id))
}

const EXAMPLE: Scheduled[] = [
  {
    id: 'ex1',
    to: 'GBX4RKQ7VZ3M2TLOJ5AW6HN8CDEP9FSU1YGI0QXL4MBNR7TCAKW2D7FQ',
    name: 'Landlord, Mr Evans',
    amount: 300,
    next: morningOn(Date.now() + 5 * DAY),
    repeat: 'monthly',
  },
  {
    id: 'ex2',
    to: 'GA2NV8PKXQ5MJ3RL7WTE4ZHC6YDBO9SUF1IGA0KQNXM3PLR8VTEW5JCD',
    name: 'Mum',
    amount: 40,
    next: morningOn(Date.now() + 2 * DAY),
    repeat: 'weekly',
  },
]

/** The scheduled payments for this wallet, kept up to date across screens. */
export function useSchedules(example = false) {
  const [list, setList] = useState<Scheduled[]>(() => (example ? EXAMPLE : read()))
  useEffect(() => {
    if (example) return setList(EXAMPLE)
    const on = () => setList(read())
    on()
    window.addEventListener('nw-schedules', on)
    window.addEventListener('storage', on)
    return () => {
      window.removeEventListener('nw-schedules', on)
      window.removeEventListener('storage', on)
    }
  }, [example])
  return list
}

let running = false

/** Sends every payment that is due, one at a time. Returns how many went out. */
export async function runDue(wallet: string): Promise<number> {
  if (running) return 0
  running = true
  let sent = 0
  try {
    // A payment that failed waits an hour before it tries again.
    const due = read().filter((x) => x.next <= Date.now() && !(x.last?.error && Date.now() - x.last.at < 3_600_000))
    for (const s of due) {
      let last: Scheduled['last']
      try {
        const r = await pay(wallet, s.to, toUnits(s.amount))
        last = { at: Date.now(), hash: r.hash }
        sent++
      } catch (e) {
        const why =
          e instanceof ContractError && e.code === 11
            ? 'Over the weekly limit, so it waits for next week.'
            : e instanceof ContractError && e.code === 2
              ? 'This person is no longer on your list.'
              : 'It could not be sent. It will try again next time.'
        // Leave it due and try again later; the chain decides, not this phone.
        write(read().map((x) => (x.id === s.id ? { ...x, last: { at: Date.now(), error: why } } : x)))
        continue
      }
      const rest = read().filter((x) => x.id !== s.id)
      write(
        s.repeat === 'once'
          ? rest
          : [...rest, { ...s, next: catchUp(s.next, s.repeat), last }].sort((a, b) => a.next - b.next),
      )
    }
  } finally {
    running = false
  }
  return sent
}

/** The next due time in the future, so a phone left closed for a month doesn't pay four times at once. */
function catchUp(t: number, repeat: Repeat) {
  let n = following(t, repeat)
  while (n <= Date.now()) n = following(n, repeat)
  return n
}

/** Runs due payments whenever the wallet is ready, then tells the screen to read the balance again. */
export function useScheduleRunner(wallet: string | undefined, ready: boolean, onSent: () => void) {
  const run = useCallback(async () => {
    if (!wallet) return
    if ((await runDue(wallet)) > 0) onSent()
  }, [wallet, onSent])
  useEffect(() => {
    if (!ready || !wallet) return
    void run()
    const t = window.setInterval(run, 60_000)
    return () => window.clearInterval(t)
  }, [ready, wallet, run])
}

export const repeatLabel = (r: Repeat) => (r === 'once' ? 'Once' : r === 'weekly' ? 'Every week' : 'Every month')

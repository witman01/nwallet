import { useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Avatar } from '../components/Avatar'
import { Back } from '../components/Back'
import { BottomNav } from '../components/BottomNav'
import { Icon } from '../components/Icon'
import { LockTheme } from '../components/LockTheme'
import { Notice } from '../components/Notice'
import { TopBar } from '../components/TopBar'
import {
  addScheduled,
  morningOn,
  removeScheduled,
  repeatLabel,
  useSchedules,
  type Repeat,
  type Scheduled,
} from '../lib/schedule'
import { lockOf, money, useWallet } from '../lib/wallet'

const REPEATS: Repeat[] = ['once', 'weekly', 'monthly']
const DAY = 86_400_000

const isoDay = (t: number) => {
  const d = new Date(t)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** Rent, school fees, family: set them once and they go out on the day, even while you're locked. */
export default function Schedule() {
  const [params] = useSearchParams()
  const { load, example } = useWallet()
  const wallet = load.kind === 'ready' ? load.wallet : null
  const list = useSchedules(example)

  const [to, setTo] = useState(params.get('to') ?? '')
  const [amount, setAmount] = useState('')
  const [day, setDay] = useState(() => isoDay(Date.now() + DAY))
  const [repeat, setRepeat] = useState<Repeat>('monthly')
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState<string | null>(null)

  const person = wallet?.safe.find((p) => p.address === to)

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const n = Math.round(Number(amount) * 100) / 100
    if (!person) return setError('Choose someone from your list.')
    if (!(n > 0)) return setError('Enter an amount above zero.')
    if (n > person.limit) {
      return setError(`${person.name}'s weekly limit is ${money(person.limit)}. Raise it first, or send less.`)
    }
    const [y, m, d] = day.split('-').map(Number)
    const next = morningOn(new Date(y, m - 1, d).getTime())
    if (!y || next < morningOn(Date.now())) return setError('Choose today or a day after.')
    if (example) return setSaved(`${money(n)} to ${person.name}`)
    addScheduled({ to: person.address, name: person.name, amount: n, next, repeat })
    setSaved(`${money(n)} to ${person.name}`)
    setAmount('')
    setError(null)
  }

  return (
    <>
      <LockTheme locked={lockOf(load)} />
      <main className="screen has-tabbar schedule">
        <aside className="page-aside" aria-label="About scheduled payments">
          <p className="notice-title">How it works</p>
          <ul>
            <li>Only people on your list can be scheduled, so payments still go out while you're locked.</li>
            <li>Each one is a normal payment. The network checks the list and the weekly limit every time.</li>
            <li>They're kept on this phone and sent when the app is open on or after the day, from 9am.</li>
          </ul>
        </aside>

        <TopBar left={<Back />} />
        <h1 className="question">Schedule a payment</h1>
        <p className="sub lead-sub">
          Rent, school fees, family. Set it once and it goes out on the day, even while your wallet is locked.
        </p>

        {saved && (
          <Notice kind="success" title={`Scheduled: ${saved}`}>
            It goes out from 9am on the day, the next time this app is open.
          </Notice>
        )}

        {wallet && wallet.safe.length === 0 ? (
          <Notice kind="error" title="Add someone to your list first">
            Scheduled payments only go to people on your always-allowed list.
          </Notice>
        ) : (
          <form className="form" onSubmit={submit} noValidate>
            <fieldset className="payees">
              <legend className="label">Who</legend>
              {wallet?.safe.map((p) => (
                <button
                  type="button"
                  key={p.address}
                  className={`payee ${to === p.address ? 'on' : ''}`}
                  aria-pressed={to === p.address}
                  onClick={() => setTo(p.address)}
                >
                  <Avatar name={p.name} size={36} />
                  <span className="name">
                    {p.name}
                    <small>Up to {money(p.limit)} a week</small>
                  </span>
                </button>
              ))}
            </fieldset>

            <label>
              <span>Amount</span>
              <span className="money-input">
                <span aria-hidden="true">$</span>
                <input
                  value={amount}
                  onChange={(e) => setAmount(e.target.value.replace(/[^0-9.]/g, ''))}
                  inputMode="decimal"
                  placeholder="0.00"
                  aria-label="Amount in dollars"
                />
              </span>
            </label>

            <label>
              <span>First payment</span>
              <input type="date" value={day} min={isoDay(Date.now())} onChange={(e) => setDay(e.target.value)} />
            </label>

            <div className="chips repeat" role="group" aria-label="How often">
              {REPEATS.map((r) => (
                <button
                  key={r}
                  type="button"
                  className={repeat === r ? 'on' : ''}
                  aria-pressed={repeat === r}
                  onClick={() => setRepeat(r)}
                >
                  {repeatLabel(r)}
                </button>
              ))}
            </div>

            {error && (
              <p className="field-error" role="alert">
                <Icon name="alert" size={18} />
                {error}
              </p>
            )}

            <div className="bottom">
              <button type="submit" className="button primary" disabled={!wallet}>
                <Icon name="calendar" />
                Schedule {Number(amount) > 0 ? money(Number(amount)) : ''}
              </button>
            </div>
          </form>
        )}

        <ScheduledList list={list} example={example} />
      </main>
      <BottomNav />
    </>
  )
}

export function ScheduledList({ list, example, compact }: { list: Scheduled[]; example: boolean; compact?: boolean }) {
  if (list.length === 0) return null
  return (
    <section className="list card-list scheduled" aria-labelledby="scheduled-title">
      <div className="list-head">
        <h2 id="scheduled-title">Scheduled</h2>
        {compact && (
          <Link to="/schedule" className="text-link">
            <Icon name="plus" size={16} />
            New
          </Link>
        )}
      </div>
      <ul>
        {list.map((s) => (
          <li key={s.id}>
            <Avatar name={s.name} />
            <span className="name">
              {s.name}
              <small>
                {money(s.amount)} · {repeatLabel(s.repeat).toLowerCase()} · next {nextLabel(s.next)}
                {s.last?.error && <em className="sched-error">{s.last.error}</em>}
              </small>
            </span>
            {!compact && !example && (
              <button
                type="button"
                className="text-link small"
                onClick={() => removeScheduled(s.id)}
                aria-label={`Cancel the payment to ${s.name}`}
              >
                Cancel
              </button>
            )}
            {compact && <span className="tag">{shortDay(s.next)}</span>}
          </li>
        ))}
      </ul>
    </section>
  )
}

const shortDay = (t: number) => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })

function nextLabel(t: number) {
  const days = Math.round((morningOn(t) - morningOn(Date.now())) / DAY)
  if (days <= 0) return 'today'
  if (days === 1) return 'tomorrow'
  return shortDay(t)
}

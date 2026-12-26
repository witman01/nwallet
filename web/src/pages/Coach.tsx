import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Avatar } from '../components/Avatar'
import { BottomNav } from '../components/BottomNav'
import { Icon } from '../components/Icon'
import { LockTheme } from '../components/LockTheme'
import { TopBar } from '../components/TopBar'
import { Back } from '../components/Back'
import { useSchedules, type Scheduled } from '../lib/schedule'
import { dateAndTime, isLocked, lockOf, money, timeLeft, useWallet, type Wallet } from '../lib/wallet'

// Kai, the money coach. No AI: fixed rules over the person's own numbers (balance, list, weekly limits,
// lock, schedules), worked out on this phone. Kai explains and suggests; only the person can act, and the
// contract still decides what can move.

type Topic = 'plan' | 'week' | 'urge' | 'limits' | 'short' | 'tips'

const TOPICS: [Topic, string][] = [
  ['plan', 'Plan my payday'],
  ['week', 'How am I doing?'],
  ['urge', 'I want to bet'],
  ['limits', 'Explain my limits'],
  ['short', "I'm short this week"],
  ['tips', 'Give me a tip'],
]

const TIPS = [
  'Pay the must-pays on payday, before anything else. Rent that is already paid cannot be bet.',
  'Delete saved cards from betting sites and apps. Every extra step gives the urge time to pass.',
  'Install a free blocker like BetBlocker or Gamban on your phone. Let your friend keep the password.',
  'Losses are not "due" a win. Each bet starts from zero, so chasing only makes the hole deeper.',
  'Keep a small pot for the week, in cash or a separate card. When it is gone, the week is done.',
  'Write down what the locked money is for: "Mia\'s school shoes", not "savings". Names are harder to bet.',
  'Never borrow to win it back. If you are short, tell someone today, not after one more try.',
  'Late nights and payday are the risky times. Lock before them, not during them.',
]

type Msg = { id: number; from: 'kai' | 'me'; body: ReactNode }

export default function Coach() {
  const { load, example } = useWallet()
  const wallet = load.kind === 'ready' ? load.wallet : null
  const schedules = useSchedules(example)
  const [msgs, setMsgs] = useState<Msg[]>([])
  const [tip, setTip] = useState(0)
  const end = useRef<HTMLDivElement>(null)
  const nextId = useRef(1)

  useEffect(() => {
    if (msgs.length > 0) end.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [msgs])

  const say = (from: Msg['from'], body: ReactNode) => setMsgs((m) => [...m, { id: nextId.current++, from, body }])

  const ask = (t: Topic, label: string) => {
    if (!wallet) return
    say('me', label)
    window.setTimeout(() => {
      if (t === 'tips') {
        say('kai', <p>{TIPS[tip % TIPS.length]}</p>)
        setTip((n) => n + 1)
      } else {
        say('kai', answer(t, wallet, schedules))
      }
    }, 350)
  }

  const locked = wallet ? isLocked(wallet) : false

  return (
    <>
      <LockTheme locked={lockOf(load)} />
      <main className="screen has-tabbar coach wide">
        <TopBar left={<Back />} />

        <div className="coach-grid">
          <header className="coach-head">
            <Avatar kind="coach" size={72} />
            <div>
              <h1 className="question">Hi, I'm Kai.</h1>
              <p className="sub">
                Your money coach. I help you plan around the people who count on you, and I'm here when the urge hits.
              </p>
              <p className="coach-honest">
                <Icon name="lock" size={14} />
                No AI. Plain rules and your own numbers, worked out on this phone. I can't move your money.
              </p>
            </div>
          </header>

          {wallet && <Snapshot wallet={wallet} schedules={schedules} locked={locked} />}

          <div className="coach-thread" aria-live="polite">
            {msgs.length === 0 && (
              <div className="bubble kai">
                <p>What would help right now? Pick a question.</p>
              </div>
            )}
            {msgs.map((m) => (
              <div key={m.id} className={`bubble ${m.from}`}>
                {m.from === 'kai' && <Avatar kind="coach" size={28} className="bubble-face" />}
                <div className="bubble-body">{m.body}</div>
              </div>
            ))}
            <div ref={end} />
          </div>

          <div className="coach-topics" role="group" aria-label="Ask Kai">
            {TOPICS.map(([t, label]) => (
              <button key={t} type="button" onClick={() => ask(t, label)} disabled={!wallet}>
                {label}
              </button>
            ))}
          </div>
        </div>
      </main>
      <BottomNav />
    </>
  )
}

function Snapshot({ wallet, schedules, locked }: { wallet: Wallet; schedules: Scheduled[]; locked: boolean }) {
  const month = monthly(schedules)
  return (
    <section className="coach-snap" aria-label="Your money at a glance">
      <div>
        <span className="label">{locked ? 'Locked' : 'In your wallet'}</span>
        <b>{money(wallet.balance)}</b>
      </div>
      <div>
        <span className="label">On your list</span>
        <b>{wallet.safe.length}</b>
      </div>
      <div>
        <span className="label">Scheduled a month</span>
        <b>{money(month)}</b>
      </div>
    </section>
  )
}

/** Roughly what the schedules cost a month. */
const monthly = (list: Scheduled[]) =>
  list.reduce((t, s) => t + (s.repeat === 'weekly' ? s.amount * 4.33 : s.repeat === 'monthly' ? s.amount : 0), 0)

function answer(t: Topic, w: Wallet, schedules: Scheduled[]): ReactNode {
  const locked = isLocked(w)
  const friend = w.friend.name
  switch (t) {
    case 'plan':
      return <PaydayPlan wallet={w} schedules={schedules} />

    case 'week': {
      if (!locked) {
        return (
          <>
            <p>
              Your wallet is open, so right now nothing stands between {money(w.balance)} and a bet. That's fine on a
              good day, but the hard nights don't announce themselves.
            </p>
            <p>Lock it for 7 days to start. Your list still gets paid.</p>
            <Link to="/lock" className="button primary small">
              <Icon name="lock" /> Lock my wallet
            </Link>
          </>
        )
      }
      const left = timeLeft(w.lockedUntil!, Date.now())
      const from = w.lastLock?.from
      const kept = from ? Math.max(0, Math.floor((Date.now() - from) / 86_400_000)) : null
      return (
        <>
          <p>
            {kept !== null && kept > 0 ? `${kept} ${kept === 1 ? 'day' : 'days'} kept. ` : 'Your lock has started. '}
            {money(w.balance)} is locked until {dateAndTime(w.lockedUntil!)}, {left.n} {left.unit} from now.
          </p>
          {w.safe.length > 0 && (
            <ul className="bubble-list">
              {w.safe.map((p) => (
                <li key={p.address}>
                  <span>{p.name}</span>
                  <span>
                    {money(p.spent)} of {money(p.limit)}
                  </span>
                </li>
              ))}
            </ul>
          )}
          <p>That's the list doing its job. Keep going.</p>
        </>
      )
    }

    case 'urge':
      return locked ? (
        <>
          <p>
            That feeling is real, and it passes. Most urges peak and fade in about 20 minutes. You only have to get
            through this one.
          </p>
          <p>
            Your money is locked until {dateAndTime(w.lockedUntil!)}. Even if you tried, the network would say no, so
            there is nothing to decide tonight.
          </p>
          <div className="bubble-actions">
            <Link to="/support" className="button primary small">
              Start the 20-minute timer
            </Link>
            <Link to="/support" className="button secondary small">
              Tell {friend}
            </Link>
          </div>
        </>
      ) : (
        <>
          <p>Thank you for saying it out loud. That's the hardest part.</p>
          <p>
            Your wallet is open right now. Lock it before the urge decides for you. Even 7 days. Rent, fees and family
            on your list still get paid.
          </p>
          <div className="bubble-actions">
            <Link to="/lock" className="button primary small">
              <Icon name="lock" /> Lock now
            </Link>
            <Link to="/support" className="button secondary small">
              Ride it out first
            </Link>
          </div>
        </>
      )

    case 'limits':
      return w.safe.length === 0 ? (
        <p>
          Your list is empty. Add the people you always pay, like rent or school fees, and give each a weekly limit.
        </p>
      ) : (
        <>
          <p>While you're locked, only these people can be paid, each up to a weekly limit:</p>
          <ul className="bubble-list">
            {w.safe.map((p) => (
              <li key={p.address}>
                <span>{p.name}</span>
                <span>{money(p.limit)} a week</span>
              </li>
            ))}
          </ul>
          <p>
            The limit stops someone being used as a back door, say asking a "friend" on the list to pass money on. While
            locked you can lower a limit but never raise it, and you can't add anyone new. The contract checks this, not
            the app.
          </p>
        </>
      )

    case 'short':
      return (
        <>
          <p>It happens. Let's sort it calmly, without a bet.</p>
          <ol className="bubble-steps">
            <li>Must-pays first: rent, school fees, food. Everything else can wait a week.</li>
            <li>
              {locked
                ? `If someone off your list really needs paying, ask ${friend}. They can approve it, and the money goes straight to that person, never to ${friend}.`
                : 'Tell the person you owe today, before the date. A late plan beats a missed payment.'}
            </li>
            <li>Don't try to win it back. That's how short becomes broke.</li>
          </ol>
          {locked && (
            <Link to="/ask" className="button secondary small">
              Ask {friend}
            </Link>
          )}
        </>
      )

    default:
      return null
  }
}

/** Splits money that came in: the list first, a small pot to live on, the rest locked for 30 days. */
function PaydayPlan({ wallet, schedules }: { wallet: Wallet; schedules: Scheduled[] }) {
  const [income, setIncome] = useState('')
  const [plan, setPlan] = useState<number | null>(null)

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const n = Number(income)
    if (n > 0) setPlan(n)
  }

  if (plan === null) {
    return (
      <form className="bubble-form" onSubmit={submit}>
        <p>How much came in this payday?</p>
        <span className="money-input">
          <span aria-hidden="true">$</span>
          <input
            value={income}
            onChange={(e) => setIncome(e.target.value.replace(/[^0-9.]/g, ''))}
            inputMode="decimal"
            placeholder="0.00"
            aria-label="Money that came in, in dollars"
            autoFocus
          />
        </span>
        <button type="submit" className="button primary small" disabled={!(Number(income) > 0)}>
          Make my plan
        </button>
      </form>
    )
  }

  // Each person on the list: what's scheduled for them a month, or else their weekly limit.
  const needs = wallet.safe.map((p) => {
    const s = schedules.filter((x) => x.to === p.address)
    const amount = s.length > 0 ? monthly(s) : p.limit
    return { name: p.name, amount: Math.round(amount * 100) / 100 }
  })
  const bills = needs.reduce((t, n) => t + n.amount, 0)
  const rest = Math.max(0, plan - bills)
  const pot = Math.round(rest * 0.15 * 100) / 100
  const lock = Math.round((rest - pot) * 100) / 100

  return (
    <>
      <p>Here's a plan for {money(plan)}:</p>
      <ul className="bubble-list">
        {needs.map((n) => (
          <li key={n.name}>
            <span>{n.name}</span>
            <span>{money(n.amount)}</span>
          </li>
        ))}
        <li>
          <span>To live on this month</span>
          <span>{money(pot)}</span>
        </li>
        <li className="total">
          <span>Lock for 30 days</span>
          <span>{money(lock)}</span>
        </li>
      </ul>
      {bills > plan ? (
        <p>
          Your list needs {money(bills)}, more than came in. Pay rent first, then tell {wallet.friend.name} about the
          gap today. Please don't try to win the difference.
        </p>
      ) : (
        <p>
          How I worked it out: your list first (what's scheduled for each person, or their weekly limit), then 15% of
          what's left to live on, and the rest locked so it's still there next month.
        </p>
      )}
      <div className="bubble-actions">
        <Link to="/schedule" className="button secondary small">
          <Icon name="calendar" /> Schedule the list
        </Link>
        <Link to="/lock" className="button primary small">
          <Icon name="lock" /> Lock it
        </Link>
      </div>
    </>
  )
}

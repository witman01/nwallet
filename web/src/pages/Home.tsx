import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Activity } from '../components/Activity'
import { BottomNav } from '../components/BottomNav'
import { Avatar } from '../components/Avatar'
import { Icon } from '../components/Icon'
import { LockTheme } from '../components/LockTheme'
import { LogoMark } from '../components/Logo'
import { CONTRACT_URL, keptSeen } from '../lib/chain'
import {
  dateAndTime,
  isLocked,
  lockOf,
  money,
  shortAddress,
  timeLeft,
  useWallet,
  type SafePayee,
  type Wallet,
} from '../lib/wallet'
import { useScheduleRunner, useSchedules } from '../lib/schedule'
import Kept from './Kept'
import { ScheduledList } from './Schedule'
import Landing from './Landing'

export default function Home() {
  const { load, refresh, example } = useWallet()
  const now = useNow(load)
  const wallet = load.kind === 'ready' ? load.wallet : null

  // Read the wallet again just after the lock ends, so the screen changes on its own.
  const until = wallet?.lockedUntil
  useEffect(() => {
    if (!until || example) return
    const wait = until - Date.now() + 6_000
    if (wait > 2 ** 31 - 1) return
    const t = window.setTimeout(refresh, Math.max(wait, 1_000))
    return () => window.clearTimeout(t)
  }, [until, example, refresh])

  // Scheduled payments that are due go out while the app is open.
  useScheduleRunner(wallet?.id, load.kind === 'ready' && !example, refresh)

  if (load.kind === 'none') return <Landing />
  // The lock has ended since this person last looked: "You kept it."
  const last = wallet?.lastLock
  if (wallet && last && !isLocked(wallet, now) && last.until <= now && keptSeen() !== last.until) {
    return <Kept wallet={wallet} onDone={refresh} />
  }
  const locked = lockOf(load)

  return (
    <>
      <LockTheme locked={locked} />
      <main className="screen has-tabbar wide home">
        {load.kind === 'loading' && <Loading />}
        {load.kind === 'error' && <LoadError message={load.message} onRetry={refresh} />}
        {load.kind === 'ready' && <Ready wallet={load.wallet} example={example} now={now} />}
      </main>
      <BottomNav />
    </>
  )
}

/** The time now, ticking faster near the end of a short lock so the countdown stays right. */
function useNow(load: ReturnType<typeof useWallet>['load']) {
  const [now, setNow] = useState(() => Date.now())
  const until = load.kind === 'ready' ? load.wallet.lockedUntil : null
  useEffect(() => {
    if (!until) return
    const step = until - Date.now() < 3_600_000 ? 1_000 : 60_000
    const t = window.setInterval(() => setNow(Date.now()), step)
    return () => window.clearInterval(t)
  }, [until])
  return now
}

function Ready({ wallet, example, now }: { wallet: Wallet; example: boolean; now: number }) {
  const locked = isLocked(wallet, now)
  const left = locked ? timeLeft(wallet.lockedUntil!, now) : null
  const [whole, cents] = money(wallet.balance).split('.')
  const [copied, setCopied] = useState(false)
  const schedules = useSchedules(example)
  const [hidden, setHidden] = useState(() => localStorage.getItem('nw2.hideBalance') === '1')
  const toggleHidden = () => {
    setHidden((h) => {
      localStorage.setItem('nw2.hideBalance', h ? '0' : '1')
      return !h
    })
  }

  const copy = async () => {
    if (!wallet.id) return
    await navigator.clipboard?.writeText(wallet.id).catch(() => {})
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1600)
  }

  const actions = [
    { to: example && locked ? '/refused' : '/pay', label: 'Pay', icon: 'send' as const },
    { to: '/add', label: 'Add', icon: 'plus' as const },
    { to: '/lock', label: locked ? 'Extend' : 'Lock', icon: 'lock' as const },
    { to: '/support', label: 'Help', icon: 'support' as const },
  ]

  return (
    <div className="dash">
      <div className="dash-main">
        <div className="home-top">
          <Link to="/" className="home-me" aria-label="n.wallet website">
            <LogoMark size={30} />
          </Link>
          <p className={`home-chip${locked ? ' on' : ''}`} aria-live="polite">
            <Icon name={locked ? 'lock' : 'open'} size={18} />
            {locked ? (
              <span>
                <strong>Locked</strong> · {left!.n} {left!.unit} left
              </span>
            ) : (
              <span>
                <strong>Open</strong> · pay anyone
              </span>
            )}
          </p>
          <Link to="/support" className="home-icon" aria-label="Get help">
            <Icon name="support" size={20} />
            <span className="home-badge">Help</span>
          </Link>
        </div>

        <section className="hero-balance" aria-label="Balance">
          <p className="hero-acct">
            <span>Test dollars</span>
            {wallet.id && (
              <>
                <span aria-hidden="true">·</span>
                <span>{shortAddress(wallet.id)}</span>
                <button type="button" className="hero-copy" onClick={copy} aria-label="Copy your wallet address">
                  <Icon name={copied ? 'check' : 'copy'} size={16} />
                </button>
              </>
            )}
          </p>
          <div className="hero-row">
            <p className="hero-amount" aria-label={hidden ? 'Balance hidden' : undefined}>
              {hidden ? (
                <span className="hero-dots" aria-hidden="true">
                  ••••••
                </span>
              ) : (
                <>
                  {whole}
                  <span>.{cents}</span>
                </>
              )}
            </p>
            <button
              type="button"
              className="hero-hide"
              onClick={toggleHidden}
              aria-pressed={hidden}
              aria-label={hidden ? 'Show balance' : 'Hide balance'}
            >
              <Icon name={hidden ? 'eye' : 'eyeOff'} size={20} />
            </button>
          </div>
          <p className={`sub${locked ? ' locked-until' : ''}`}>
            {locked && <Icon name="lock" size={16} />}
            {locked
              ? `${hidden ? 'Your money is' : money(wallet.balance)} locked until ${untilShort(wallet.lockedUntil!)}.`
              : copied
                ? 'Address copied'
                : 'Ready to lock'}
          </p>
        </section>

        <section className="home-sheet" aria-labelledby="quick-title">
          <div className="sheet-head">
            <h2 id="quick-title">Quick actions</h2>
          </div>
          <nav className="quick" aria-label="Quick actions">
            {actions.map((a) => (
              <Link key={a.label} to={a.to} className="quick-tile">
                <Icon name={a.icon} size={26} />
                <span>{a.label}</span>
              </Link>
            ))}
          </nav>

          {locked && <LockCard wallet={wallet} now={now} />}
          <div className={`promo-row${locked ? ' one' : ''}`}>
            {!locked && (
              <Link to={wallet.balance > 0 ? '/lock' : '/add'} className="promo">
                <span className="promo-art" aria-hidden="true">
                  <Icon name={wallet.balance > 0 ? 'lock' : 'plus'} size={30} />
                </span>
                <span>
                  <b>{wallet.balance > 0 ? 'Lock your wallet' : 'Add money first'}</b>
                  <small>{wallet.balance > 0 ? '7, 30 or 90 days. Opens at 9am.' : 'Then lock it.'}</small>
                </span>
              </Link>
            )}
            <Link to="/schedule" className="promo schedule-promo">
              <span className="promo-art" aria-hidden="true">
                <Icon name="calendar" size={30} />
              </span>
              <span>
                <b>Schedule a payment</b>
                <small>
                  {schedules.length > 0
                    ? `${schedules.length} set · next ${money(schedules[0].amount)} to ${schedules[0].name.split(',')[0]}`
                    : 'Rent and fees on time, even when locked.'}
                </small>
              </span>
            </Link>
          </div>
        </section>
      </div>

      <div className="dash-side">
        <section className="list card-list" aria-labelledby="safe-title">
          <div className="list-head">
            <h2 id="safe-title">Always allowed</h2>
            {!locked && wallet.safe.length > 0 && (
              <Link to="/people/add" className="text-link">
                <Icon name="plus" size={16} />
                Add
              </Link>
            )}
          </div>
          <p className="hint">
            {locked
              ? `The only people you can pay until the lock ends, each up to their weekly limit.${
                  wallet.weekEnds && wallet.weekEnds !== wallet.lockedUntil
                    ? ` Limits start again ${dateAndTime(wallet.weekEnds)}.`
                    : ''
                }`
              : 'People you can always pay. While locked, each has a weekly limit.'}
          </p>

          {wallet.safe.length === 0 ? (
            <div className="empty">
              <p>No one yet.</p>
              <p className="sub">Add the people you always pay, like rent, school fees or family.</p>
              <Link to="/people/add" className="button secondary">
                <Icon name="plus" />
                Add someone
              </Link>
            </div>
          ) : (
            <ul className="limits">
              {wallet.safe.map((p) => (
                <LimitRow key={p.address} person={p} locked={locked} />
              ))}
            </ul>
          )}
        </section>

        <ScheduledList list={schedules} example={example} compact />

        <section className="list card-list" aria-labelledby="friend-title">
          <h2 id="friend-title">Your friend</h2>
          <ul>
            <li>
              <Avatar kind="friend" />
              <span className="name">
                {wallet.friend.name}
                <small>{shortAddress(wallet.friend.address)}</small>
              </span>
              <span className="tag">Friend</span>
            </li>
          </ul>
          <p className="hint">
            {locked
              ? `Anyone else needs ${wallet.friend.name} to say yes.`
              : `While locked, ${wallet.friend.name} can approve a payment to someone off your list.`}
          </p>
        </section>

        <nav className="footer-links" aria-label="More">
          <Link to="/add">Add money</Link>
          <Link to="/support">Get support</Link>
          {wallet.id && (
            <a href={CONTRACT_URL + wallet.id} target="_blank" rel="noreferrer">
              Your wallet on the network
            </a>
          )}
        </nav>
      </div>

      <div className="dash-wide">
        <Activity wallet={example ? undefined : wallet.id} />
      </div>
    </div>
  )
}

/** "25 January, 9am": the short form of when a lock opens. */
function untilShort(t: number) {
  const d = new Date(t)
  const day = d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
  const h = d.getHours()
  const m = d.getMinutes()
  const time = `${h % 12 || 12}${m ? ':' + String(m).padStart(2, '0') : ''}${h < 12 ? 'am' : 'pm'}`
  return `${day}, ${time}`
}

/** One person on the list: their weekly limit, and while locked, how much of it is used. */
function LimitRow({ person: p, locked }: { person: SafePayee; locked: boolean }) {
  const used = p.limit > 0 ? Math.min(1, p.spent / p.limit) : 0
  return (
    <li className="limit-row">
      <Avatar name={p.name} />
      <span className="name">
        {p.name}
        <small>
          {locked
            ? `${money(Math.max(0, p.limit - p.spent))} left of ${money(p.limit)} this week`
            : `Up to ${money(p.limit)} a week when locked`}
        </small>
      </span>
      <span className="addr" aria-label={`Address ${p.address}`}>
        {shortAddress(p.address)}
      </span>
      <Link
        to={`/limit?to=${encodeURIComponent(p.address)}`}
        className="text-link small"
        aria-label={`${locked ? 'Lower' : 'Change'} the weekly limit for ${p.name}`}
      >
        {locked ? 'Lower' : 'Change'}
      </Link>
      {locked && (
        <span
          className="meter"
          role="meter"
          aria-label={`${p.name}: ${money(p.spent)} of ${money(p.limit)} used this week`}
          aria-valuemin={0}
          aria-valuemax={p.limit}
          aria-valuenow={p.spent}
        >
          <span style={{ transform: `scaleX(${used})` }} />
        </span>
      )}
    </li>
  )
}

/** How far through the lock you are, or an invitation to lock. */
function LockCard({ wallet, now }: { wallet: Wallet; now: number }) {
  if (!isLocked(wallet, now)) {
    return (
      <section className="lock-card" aria-label="Lock">
        <p className="label">Lock</p>
        <p className="lock-big">Not locked</p>
        <p className="sub">Choose 7, 30 or 90 days. It opens at 9 in the morning on the last day.</p>
      </section>
    )
  }
  const until = wallet.lockedUntil!
  const left = timeLeft(until, now)
  const start = wallet.lastLock?.from ?? null
  const done = start ? Math.min(1, Math.max(0, (now - start) / (until - start))) : null
  return (
    <section className="lock-card" aria-label="Lock">
      <p className="label">Lock</p>
      <p className="lock-big">
        {left.n} <span>{left.unit} left</span>
      </p>
      {done !== null && (
        <div
          className="track"
          role="progressbar"
          aria-label="Lock progress"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(done * 100)}
        >
          <span style={{ transform: `scaleX(${Math.max(done, 0.02)})` }} />
        </div>
      )}
      <p className="sub">
        {done !== null ? `${Math.round(done * 100)}% of the way. ` : ''}Opens {dateAndTime(until)}.
      </p>
    </section>
  )
}

function Loading() {
  return (
    <div className="loading" role="status" aria-label="Loading your wallet">
      <div className="skeleton line short" />
      <div className="skeleton line big" />
      <div className="skeleton button-shape" />
      <div className="skeleton line" />
      <div className="skeleton line" />
      <div className="skeleton line" />
    </div>
  )
}

function LoadError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <section className="notice" role="alert">
      <Icon name="alert" size={24} />
      <div>
        <p className="notice-title">Something went wrong</p>
        <p className="sub">{message}</p>
      </div>
      <button type="button" className="button secondary" onClick={onRetry}>
        <Icon name="refresh" />
        Try again
      </button>
    </section>
  )
}

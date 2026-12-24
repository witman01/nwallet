import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Activity } from '../components/Activity'
import { BottomNav } from '../components/BottomNav'
import { Icon } from '../components/Icon'
import { LockTheme } from '../components/LockTheme'
import { TopBar } from '../components/TopBar'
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
import Kept from './Kept'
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
      <main className="screen has-tabbar wide">
        <TopBar />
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

  return (
    <div className="dash">
      <div className="dash-main">
        <section className="status" aria-live="polite">
          <Icon name={locked ? 'lock' : 'open'} />
          {locked ? (
            <p>
              <strong>Locked.</strong> Opens in {left!.n} {left!.unit}.
            </p>
          ) : (
            <p>
              <strong>Open.</strong> You can pay anyone.
            </p>
          )}
        </section>

        <section className="balance" aria-label="Balance">
          <p className="label">Balance</p>
          <p className="amount">{money(wallet.balance)}</p>
          {locked && <p className="sub">Opens {dateAndTime(wallet.lockedUntil!)}</p>}
        </section>

        {wallet.balance > 0 ? (
          <Link to={example && locked ? '/refused' : '/pay'} className="button primary">
            <Icon name="send" />
            Pay
          </Link>
        ) : (
          <Link to="/add" className="button primary">
            <Icon name="plus" />
            Add money
          </Link>
        )}

        {!locked && (
          <Link to="/lock" className="button quiet">
            <Icon name="lock" />
            Lock your wallet
          </Link>
        )}

        <LockCard wallet={wallet} now={now} />
      </div>

      <div className="dash-side">
        <section className="list" aria-labelledby="safe-title">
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

        <section className="list" aria-labelledby="friend-title">
          <h2 id="friend-title">Your friend</h2>
          <ul>
            <li>
              <Icon name="friend" />
              <span className="name">{wallet.friend.name}</span>
              <span className="addr">{shortAddress(wallet.friend.address)}</span>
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

/** One person on the list: their weekly limit, and while locked, how much of it is used. */
function LimitRow({ person: p, locked }: { person: SafePayee; locked: boolean }) {
  const used = p.limit > 0 ? Math.min(1, p.spent / p.limit) : 0
  return (
    <li className="limit-row">
      <Icon name="person" />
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

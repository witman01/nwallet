import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Activity } from '../components/Activity'
import { BottomNav } from '../components/BottomNav'
import { Icon } from '../components/Icon'
import { LockTheme } from '../components/LockTheme'
import { TopBar } from '../components/TopBar'
import { CONTRACT_URL, type Activity as Item } from '../lib/chain'
import { daysLeft, isLocked, lockOf, longDate, money, shortAddress, useWallet, type Wallet } from '../lib/wallet'
import Landing from './Landing'

export default function Home() {
  const { load, refresh, example } = useWallet()
  if (load.kind === 'none') return <Landing />
  const locked = lockOf(load)

  return (
    <>
      <LockTheme locked={locked} />
      <main className="screen has-tabbar wide">
        <TopBar />
        {load.kind === 'loading' && <Loading />}
        {load.kind === 'error' && <LoadError message={load.message} onRetry={refresh} />}
        {load.kind === 'ready' && <Ready wallet={load.wallet} example={example} />}
      </main>
      <BottomNav />
    </>
  )
}

function Ready({ wallet, example }: { wallet: Wallet; example: boolean }) {
  const locked = isLocked(wallet)
  const days = locked ? daysLeft(wallet.lockedUntil!) : 0
  const [lockEvent, setLockEvent] = useState<Item | null>(null)

  return (
    <div className="dash">
      <div className="dash-main">
        <section className="status" aria-live="polite">
          <Icon name={locked ? 'lock' : 'open'} />
          {locked ? (
            <p>
              <strong>Locked.</strong> Opens in {days} {days === 1 ? 'day' : 'days'}.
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
          {locked && <p className="sub">Opens on {longDate(wallet.lockedUntil!)}</p>}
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

        <LockCard wallet={wallet} lockEvent={lockEvent} />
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
              ? 'The only people you can pay until the lock ends.'
              : 'People you can always pay, even when locked.'}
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
            <ul>
              {wallet.safe.map((p) => (
                <li key={p.address}>
                  <Icon name="person" />
                  <span className="name">{p.name}</span>
                  <span className="addr" aria-label={`Address ${p.address}`}>
                    {shortAddress(p.address)}
                  </span>
                </li>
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
        <Activity wallet={example ? undefined : wallet.id} onLock={setLockEvent} />
      </div>
    </div>
  )
}

const DAY = 86_400_000

/** How far through the lock you are, or an invitation to lock. */
function LockCard({ wallet, lockEvent }: { wallet: Wallet; lockEvent: Item | null }) {
  if (!isLocked(wallet)) {
    return (
      <section className="lock-card" aria-label="Lock">
        <p className="label">Lock</p>
        <p className="lock-big">Not locked</p>
        <p className="sub">Choose 7, 30 or 90 days. While locked, only your list can be paid.</p>
      </section>
    )
  }
  const until = wallet.lockedUntil!
  const left = daysLeft(until)
  // The latest lock event matches this lock if it ends at (about) the same time.
  const start =
    lockEvent?.until && lockEvent.days && Math.abs(lockEvent.until - until) < 6 * 3_600_000
      ? lockEvent.until - lockEvent.days * DAY
      : null
  const done = start ? Math.min(1, Math.max(0, (Date.now() - start) / (until - start))) : null
  return (
    <section className="lock-card" aria-label="Lock">
      <p className="label">Lock</p>
      <p className="lock-big">
        {left} <span>{left === 1 ? 'day left' : 'days left'}</span>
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
        {done !== null ? `${Math.round(done * 100)}% of the way. ` : ''}Opens on {longDate(until)}.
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

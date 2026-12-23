import { Link } from 'react-router-dom'
import { BottomNav } from '../components/BottomNav'
import { Icon } from '../components/Icon'
import { LockTheme } from '../components/LockTheme'
import { TopBar } from '../components/TopBar'
import { CONTRACT_URL } from '../lib/chain'
import { daysLeft, isLocked, lockOf, longDate, money, shortAddress, useWallet, type Wallet } from '../lib/wallet'
import Landing from './Landing'

export default function Home() {
  const { load, refresh, example } = useWallet()
  if (load.kind === 'none') return <Landing />
  const locked = lockOf(load)

  return (
    <>
      <LockTheme locked={locked} />
      <main className="screen has-tabbar">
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

  return (
    <>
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
          {locked ? 'The only people you can pay until the lock ends.' : 'People you can always pay, even when locked.'}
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
    </>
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

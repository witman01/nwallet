import { Link, useSearchParams } from 'react-router-dom'
import { Icon } from '../components/Icon'
import { LockTheme } from '../components/LockTheme'
import { TopBar } from '../components/TopBar'
import { daysLeft, exampleWallet, isLocked, longDate, money, shortAddress, type Wallet } from '../lib/wallet'

export default function Home() {
  const [params] = useSearchParams()
  const load = exampleWallet(params.get('state'))
  const locked = load.kind === 'ready' && isLocked(load.wallet)

  return (
    <>
      <LockTheme locked={locked} />
      <main className="screen">
        <TopBar />
        {load.kind === 'loading' && <Loading />}
        {load.kind === 'error' && <LoadError message={load.message} />}
        {load.kind === 'ready' && <Ready wallet={load.wallet} />}
      </main>
    </>
  )
}

function Ready({ wallet }: { wallet: Wallet }) {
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
        <Link to={locked ? '/refused' : '/pay'} className="button primary">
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
            <Link to="/setup" className="text-link">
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
            <Link to="/setup" className="button secondary">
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

function LoadError({ message }: { message: string }) {
  return (
    <section className="notice" role="alert">
      <Icon name="alert" size={24} />
      <div>
        <p className="notice-title">Something went wrong</p>
        <p className="sub">{message}</p>
      </div>
      <a href="/" className="button secondary">
        <Icon name="refresh" />
        Try again
      </a>
    </section>
  )
}

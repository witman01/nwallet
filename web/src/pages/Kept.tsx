import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Icon } from '../components/Icon'
import { LockTheme } from '../components/LockTheme'
import { TopBar } from '../components/TopBar'
import { setKeptSeen } from '../lib/chain'
import { lockLength, longDate, money, type Wallet } from '../lib/wallet'

// Shown once when a lock has ended. The black drains away to white: the wallet is open again.
// Quiet on purpose: no sharing, no streaks, no score.

export default function Kept({ wallet, onDone }: { wallet: Wallet; onDone: () => void }) {
  const navigate = useNavigate()
  const last = wallet.lastLock!
  const example = !wallet.id
  // Start black, as the wallet was while locked, then let it drain to white.
  const [locked, setLocked] = useState(true)
  useEffect(() => {
    const t = window.setTimeout(() => setLocked(false), 700)
    return () => window.clearTimeout(t)
  }, [])

  const seen = () => {
    if (!example) setKeptSeen(last.until)
  }

  return (
    <>
      <LockTheme locked={locked} />
      <main className="screen kept">
        <TopBar />
        <div className="kept-body" aria-live="polite">
          <span className="kept-mark" aria-hidden="true">
            <Icon name="check" size={30} />
          </span>
          <h1>You kept it.</h1>
          <p className="kept-length">{lockLength(last.from, last.until)}.</p>
          <p className="sub">
            From {longDate(last.from)} to {longDate(last.until)}. Your wallet is open again, and {money(wallet.balance)}{' '}
            is still here.
          </p>
        </div>
        <div className="actions">
          <Link to={example ? '/lock?state=open' : '/lock'} className="button primary" onClick={seen}>
            <Icon name="lock" />
            Lock again
          </Link>
          <button
            type="button"
            className="button secondary"
            onClick={() => {
              seen()
              if (example) navigate('/app?state=open')
              else onDone()
            }}
          >
            Not now
          </button>
        </div>
      </main>
    </>
  )
}

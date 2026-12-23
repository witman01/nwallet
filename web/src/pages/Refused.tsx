import { useEffect, useRef } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Icon } from '../components/Icon'
import { LockTheme } from '../components/LockTheme'
import { TopBar } from '../components/TopBar'
import { daysLeft, exampleWallet, money, shortAddress, useWallet } from '../lib/wallet'

// Shown when a payment is refused because the wallet is locked and the person isn't on the list.
// Always black. Calm words, no blame.

export default function Refused() {
  const [params] = useSearchParams()
  const { load: real } = useWallet()
  const load = real.kind === 'none' ? exampleWallet('locked') : real
  const wallet = load.kind === 'ready' ? load.wallet : null
  const to = params.get('to') ?? 'GBETQ7XWKM3PNV2RZ8HJ4AEC6YDO9SUF1IGB0LQWXN3KMP8RVTE5Z9XK'
  const amount = Number(params.get('amount') ?? 50)
  const days = wallet?.lockedUntil ? daysLeft(wallet.lockedUntil) : null
  const heading = useRef<HTMLHeadingElement>(null)

  useEffect(() => heading.current?.focus(), [])

  return (
    <>
      <LockTheme locked />
      <main className="screen refused">
        <TopBar
          left={
            <Link to={real.kind === 'none' ? '/app?state=locked' : '/app'} className="icon-button" aria-label="Close and go back">
              <Icon name="close" size={22} />
            </Link>
          }
        />

        <div className="refused-body">
          <h1 ref={heading} tabIndex={-1}>
            Not tonight.
          </h1>
          <p className="lead">This person isn't on your list.</p>

          <dl className="attempt">
            <div>
              <dt>Amount</dt>
              <dd>{money(amount)}</dd>
            </div>
            <div>
              <dt>To</dt>
              <dd aria-label={`Address ${to}`}>{shortAddress(to)}</dd>
            </div>
          </dl>

          <p className="sub">
            Nothing was sent. Your money is still here.
            {days !== null && ` Your wallet opens in ${days} days.`} If this payment matters,{' '}
            {wallet?.friend.name ?? 'your friend'} can approve it once.
          </p>
        </div>

        <div className="actions">
          <Link to={`/ask?to=${encodeURIComponent(to)}&amount=${amount}`} className="button primary">
            <Icon name="friend" />
            Ask your friend
          </Link>
          <Link to="/support" className="button secondary">
            <Icon name="support" />
            Get support
          </Link>
        </div>
      </main>
    </>
  )
}

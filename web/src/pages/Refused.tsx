import { useEffect, useRef } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Icon } from '../components/Icon'
import { LockTheme } from '../components/LockTheme'
import { TopBar } from '../components/TopBar'
import { note as savedNote } from '../lib/chain'
import { dateAndTime, exampleWallet, longDate, money, shortAddress, timeLeft, useWallet } from '../lib/wallet'

// Shown when a payment is refused because the wallet is locked: the person isn't on the list,
// or the payment is over their weekly limit. Always black. Calm words, no blame.

export default function Refused() {
  const [params] = useSearchParams()
  const { load: real } = useWallet()
  const example = real.kind === 'none'
  const load = example ? exampleWallet('locked') : real
  const wallet = load.kind === 'ready' ? load.wallet : null
  const to = params.get('to') ?? 'GBETQ7XWKM3PNV2RZ8HJ4AEC6YDO9SUF1IGB0LQWXN3KMP8RVTE5Z9XK'
  const amount = Number(params.get('amount') ?? 50)
  const overLimit = params.get('reason') === 'limit'
  const person = wallet?.safe.find((p) => p.address === to)
  const left = person ? Math.max(0, person.limit - person.spent) : 0
  const opensIn = wallet?.lockedUntil ? timeLeft(wallet.lockedUntil) : null
  const note = example
    ? { text: 'Remember why: the rent, and the trip to see Mum in March.', at: Date.now() - 6 * 86_400_000 }
    : savedNote()
  const heading = useRef<HTMLHeadingElement>(null)

  useEffect(() => heading.current?.focus(), [])

  return (
    <>
      <LockTheme locked />
      <main className="screen refused">
        <TopBar
          left={
            <Link to={example ? '/app?state=locked' : '/app'} className="icon-button" aria-label="Close and go back">
              <Icon name="close" size={22} />
            </Link>
          }
        />

        <div className="refused-body">
          <h1 ref={heading} tabIndex={-1}>
            Not tonight.
          </h1>
          <p className="lead">
            {overLimit
              ? `That's more than ${person?.name ?? 'this person'}'s weekly limit.`
              : "This person isn't on your list."}
          </p>

          {note && (
            <figure className="self-note">
              <figcaption>You wrote this on {longDate(note.at)}</figcaption>
              <blockquote>{note.text}</blockquote>
            </figure>
          )}

          <dl className="attempt">
            <div>
              <dt>Amount</dt>
              <dd>{money(amount)}</dd>
            </div>
            <div>
              <dt>To</dt>
              <dd aria-label={`Address ${to}`}>{person?.name ?? shortAddress(to)}</dd>
            </div>
            {overLimit && person && (
              <div>
                <dt>Left this week</dt>
                <dd>{money(left)}</dd>
              </div>
            )}
          </dl>

          <p className="sub">
            Nothing was sent. Your money is still here.
            {overLimit &&
              wallet?.weekEnds &&
              wallet.weekEnds !== wallet.lockedUntil &&
              ` Their limit starts again on ${dateAndTime(wallet.weekEnds)}.`}
            {!overLimit && opensIn && ` Your wallet opens in ${opensIn.n} ${opensIn.unit}.`} If this payment matters,{' '}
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

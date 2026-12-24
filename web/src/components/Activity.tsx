import { useEffect, useState } from 'react'
import { loadActivity, names, toDollars, TX_URL, type Activity as Item } from '../lib/chain'
import { dateAndTime, money, shortAddress } from '../lib/wallet'
import { Icon, type IconName } from './Icon'

const DAY = 86_400_000

const who = (a?: string) => (!a ? 'someone' : a.length !== 56 ? a : (names()[a] ?? shortAddress(a)))
const usd = (n?: bigint) => money(n === undefined ? 0 : toDollars(n))

function describe(e: Item): { icon: IconName; title: string; sub?: string } {
  switch (e.kind) {
    case 'locked':
      return {
        icon: 'lock',
        title: e.days ? `Locked for ${e.days} ${e.days === 1 ? 'day' : 'days'}` : 'Locked for a few minutes',
        sub: e.until ? `Opens ${dateAndTime(e.until)}` : undefined,
      }
    case 'paid':
      return { icon: 'send', title: `Paid ${usd(e.amount)}`, sub: `to ${who(e.to)}` }
    case 'added':
      return { icon: 'plus', title: `Added ${usd(e.amount)}`, sub: 'Test dollars' }
    case 'safe_added':
      return {
        icon: 'person',
        title: `${who(e.to)} added to your list`,
        sub: e.limit !== undefined ? `Up to ${usd(e.limit)} a week while locked` : undefined,
      }
    case 'limit_set':
      return { icon: 'person', title: `${who(e.to)}'s weekly limit is now ${usd(e.limit)}` }
    case 'safe_removed':
      return { icon: 'person', title: `${who(e.to)} removed from your list` }
    case 'requested':
      return { icon: 'friend', title: `Asked your friend about ${usd(e.amount)}`, sub: `to ${who(e.to)}` }
    case 'answered':
      return {
        icon: e.status === 'approved' ? 'check' : 'close',
        title:
          e.status === 'approved'
            ? 'Your friend approved'
            : e.status === 'declined'
              ? 'Your friend said not now'
              : 'You cancelled a request',
      }
    case 'friend_changed':
      return { icon: 'friend', title: `${who(e.to)} is now your friend` }
  }
}

export function ago(t: number, now = Date.now()) {
  const s = Math.max(0, Math.round((now - t) / 1000))
  if (s < 60) return 'Just now'
  if (s < 3600) return `${Math.round(s / 60)} min ago`
  if (s < DAY / 1000) return `${Math.round(s / 3600)} h ago`
  if (s < (2 * DAY) / 1000) return 'Yesterday'
  return new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
}

type State = { kind: 'loading' } | { kind: 'error' } | { kind: 'ready'; items: Item[] }

const EXAMPLE: Item[] = [
  {
    id: '4',
    kind: 'paid',
    at: Date.now() - 4 * 60_000,
    hash: '',
    to: 'Landlord, Mr Adeyemi',
    amount: 300n * 10_000_000n,
  },
  { id: '3', kind: 'answered', at: Date.now() - 2 * 3_600_000, hash: '', status: 'declined' },
  {
    id: '2',
    kind: 'requested',
    at: Date.now() - 2.2 * 3_600_000,
    hash: '',
    to: 'GBETQ7XWKM3PNV2RZ8HJ4AEC6YDO9SUF1IGB0LQWXN3KMP8RVTE5Z9XK',
    amount: 50n * 10_000_000n,
  },
  { id: '1', kind: 'locked', at: Date.now() - 7 * DAY, hash: '', days: 30, until: Date.now() + 23 * DAY - 3_600_000 },
  { id: '0', kind: 'added', at: Date.now() - 7.1 * DAY, hash: '', amount: 1540n * 10_000_000n },
]

/** What the wallet did, read from the network's event log. */
export function Activity({ wallet, onLock }: { wallet?: string; onLock?: (e: Item | null) => void }) {
  const [state, setState] = useState<State>({ kind: 'loading' })

  useEffect(() => {
    if (!wallet) {
      setState({ kind: 'ready', items: EXAMPLE })
      onLock?.(EXAMPLE.find((e) => e.kind === 'locked') ?? null)
      return
    }
    let live = true
    loadActivity(wallet)
      .then((items) => {
        if (!live) return
        setState({ kind: 'ready', items })
        onLock?.(items.find((e) => e.kind === 'locked') ?? null)
      })
      .catch(() => live && setState({ kind: 'error' }))
    return () => {
      live = false
    }
  }, [wallet, onLock])

  return (
    <section className="list activity" aria-labelledby="activity-title">
      <h2 id="activity-title">Activity</h2>
      {state.kind === 'loading' && (
        <div className="loading" role="status" aria-label="Loading activity">
          <div className="skeleton line" />
          <div className="skeleton line" />
          <div className="skeleton line short" />
        </div>
      )}
      {state.kind === 'error' && (
        <p className="field-error" role="alert">
          <Icon name="alert" size={18} />
          We couldn't load your activity. Your money is safe.
        </p>
      )}
      {state.kind === 'ready' && state.items.length === 0 && (
        <p className="hint">Nothing yet. Payments, locks and requests show up here.</p>
      )}
      {state.kind === 'ready' && state.items.length > 0 && (
        <ul>
          {state.items.slice(0, 12).map((e) => {
            const d = describe(e)
            return (
              <li key={e.id} className="act">
                <span className="act-icon">
                  <Icon name={d.icon} size={16} />
                </span>
                <span className="act-text">
                  <span className="name">{d.title}</span>
                  {d.sub && <span className="addr">{d.sub}</span>}
                </span>
                <span className="act-when">
                  {e.hash ? (
                    <a
                      href={TX_URL + e.hash}
                      target="_blank"
                      rel="noreferrer"
                      aria-label={`${d.title}, ${ago(e.at)}, view on the network`}
                    >
                      {ago(e.at)}
                    </a>
                  ) : (
                    ago(e.at)
                  )}
                </span>
              </li>
            )
          })}
        </ul>
      )}
      {state.kind === 'ready' && wallet && (
        <p className="hint">Tap a time to see it on the network. Testnet keeps about a week.</p>
      )}
    </section>
  )
}

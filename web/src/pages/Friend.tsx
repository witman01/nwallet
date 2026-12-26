import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Back } from '../components/Back'
import { Icon } from '../components/Icon'
import { LockTheme } from '../components/LockTheme'
import { Notice, Working } from '../components/Notice'
import { TopBar } from '../components/TopBar'
import {
  answer,
  friendKey,
  loadRequest,
  loadWallet,
  names,
  newFriendKey,
  toDollars,
  type ChainRequest,
  type ChainWallet,
} from '../lib/chain'
import { money, shortAddress } from '../lib/wallet'

const DAY = 86_400_000

export default function Friend() {
  const [params] = useSearchParams()
  const w = params.get('w')
  const id = params.get('id')
  return (
    <>
      <LockTheme locked={false} />
      <main className="screen">
        <TopBar left={<Back />} />
        {w && id !== null ? <Request wallet={w} id={Number(id)} /> : <BecomeFriend />}
      </main>
    </>
  )
}

/** Gives this device a friend key, so its address can be shared with the person locking their wallet. */
function BecomeFriend() {
  const [address, setAddress] = useState(() => friendKey()?.publicKey() ?? null)
  const [copied, setCopied] = useState(false)

  return (
    <>
      <h1 className="question">Be someone's friend</h1>
      <p className="sub">
        When their wallet is locked and they need to pay someone off their list, you'll get a link. You can approve that
        one payment or say not now. You never hold their money.
      </p>
      {address ? (
        <>
          <dl className="attempt">
            <div>
              <dt>Your friend address</dt>
              <dd>{shortAddress(address)}</dd>
            </div>
          </dl>
          <p className="hint">Send this address to them. They paste it when they set up their wallet.</p>
          <div className="bottom">
            <button
              type="button"
              className="button primary"
              onClick={() => navigator.clipboard.writeText(address).then(() => setCopied(true))}
            >
              <Icon name={copied ? 'check' : 'copy'} />
              {copied ? 'Address copied' : 'Copy my address'}
            </button>
          </div>
        </>
      ) : (
        <div className="bottom">
          <button type="button" className="button primary" onClick={() => setAddress(newFriendKey().publicKey())}>
            <Icon name="friend" />
            Get my friend address
          </button>
        </div>
      )}
    </>
  )
}

type View =
  | { kind: 'loading' }
  | { kind: 'error'; message: string }
  | { kind: 'ready'; wallet: ChainWallet; request: ChainRequest }

function Request({ wallet, id }: { wallet: string; id: number }) {
  const [view, setView] = useState<View>({ kind: 'loading' })
  const [busy, setBusy] = useState<'yes' | 'no' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<{ yes: boolean; hash: string } | null>(null)

  useEffect(() => {
    Promise.all([loadWallet(wallet), loadRequest(wallet, id)])
      .then(([w, r]) => setView({ kind: 'ready', wallet: w, request: r }))
      .catch((e) =>
        setView({ kind: 'error', message: e instanceof Error ? e.message : "We couldn't find this request." }),
      )
  }, [wallet, id])

  if (view.kind === 'loading') return <Working label="Loading the request…" />
  if (view.kind === 'error')
    return (
      <Notice kind="error" title="We couldn't load this request">
        {view.message}
      </Notice>
    )

  const { wallet: w, request: r } = view
  const who = names()[w.owner] ?? `Wallet ${shortAddress(w.owner)}`
  const isFriend = friendKey()?.publicKey() === w.friend
  const expired = Date.now() > r.created + DAY

  const respond = async (yes: boolean) => {
    setBusy(yes ? 'yes' : 'no')
    setError(null)
    try {
      const out = await answer(wallet, id, yes)
      setResult({ yes, hash: out.hash })
    } catch (e) {
      setError(e instanceof Error ? e.message : 'That didn’t work. Nothing was sent.')
    } finally {
      setBusy(null)
    }
  }

  return (
    <>
      <h1 className="question">{result ? (result.yes ? 'Approved.' : 'Not now.') : 'A friend is asking'}</h1>
      {!result && (
        <p className="sub">They're locked, and this person isn't on their list. Only you can let it through.</p>
      )}

      <dl className="attempt">
        <div>
          <dt>Amount</dt>
          <dd>{money(toDollars(r.amount))}</dd>
        </div>
        <div>
          <dt>To</dt>
          <dd aria-label={`Address ${r.to}`}>{shortAddress(r.to)}</dd>
        </div>
        <div>
          <dt>From</dt>
          <dd>{who}</dd>
        </div>
      </dl>

      {result ? (
        <>
          <Notice
            kind={result.yes ? 'success' : 'info'}
            title={result.yes ? 'The money is on its way' : 'Nothing was sent'}
            hash={result.hash}
          >
            {result.yes ? 'It went straight to the person they wanted to pay.' : 'They can ask again if it matters.'}
          </Notice>
          <div className="bottom">
            {result.yes && (
              <Link to={`/receipt?tx=${result.hash}`} className="button primary">
                See the receipt
              </Link>
            )}
            <Link to="/app" className="button secondary">
              Done
            </Link>
          </div>
        </>
      ) : r.status !== 'pending' ? (
        <Notice kind="info" title="Already answered">
          This request was {r.status}.
        </Notice>
      ) : expired ? (
        <Notice kind="info" title="This request has expired">
          Requests last a day. They can ask again.
        </Notice>
      ) : !isFriend ? (
        <Notice kind="error" title="This device isn't their friend">
          Open this link on the phone that holds the friend address {shortAddress(w.friend)}.
        </Notice>
      ) : (
        <>
          {error && (
            <Notice kind="error" title="Not sent">
              {error}
            </Notice>
          )}
          <div className="bottom">
            {busy ? (
              <Working label={busy === 'yes' ? 'Approving…' : 'Saying no…'} />
            ) : (
              <>
                <button type="button" className="button primary" onClick={() => respond(true)}>
                  <Icon name="check" />
                  Approve {money(toDollars(r.amount))}
                </button>
                <button type="button" className="button secondary" onClick={() => respond(false)}>
                  Not now
                </button>
              </>
            )}
          </div>
        </>
      )}
    </>
  )
}

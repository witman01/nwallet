import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Back } from '../components/Back'
import { Icon } from '../components/Icon'
import { LockTheme } from '../components/LockTheme'
import { Notice, Working } from '../components/Notice'
import { TopBar } from '../components/TopBar'
import { ask, friendKey, toUnits } from '../lib/chain'
import { money, shortAddress, useWallet } from '../lib/wallet'

/** Sends one payment to the friend for approval, then gives a link to share with them. */
export default function Ask() {
  const [params] = useSearchParams()
  const to = params.get('to') ?? ''
  const amount = Number(params.get('amount') ?? 0)
  const { load } = useWallet()
  const wallet = load.kind === 'ready' ? load.wallet : null

  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [sent, setSent] = useState<{ id: number; hash: string } | null>(null)
  const [copied, setCopied] = useState(false)

  const link = sent && wallet?.id ? `${location.origin}/friend?w=${wallet.id}&id=${sent.id}` : ''
  const sameDevice = wallet && friendKey()?.publicKey() === wallet.friend.address

  const send = async () => {
    if (!wallet?.id) return
    setBusy(true)
    setError(null)
    try {
      const r = await ask(wallet.id, to, toUnits(amount))
      setSent({ id: r.id, hash: r.hash })
    } catch (e) {
      setError(e instanceof Error ? e.message : 'That didn’t work. Nothing was sent.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <LockTheme locked />
      <main className="screen">
        <TopBar left={<Back to="/app" label="Back home" />} />
        <h1 className="question">{sent ? 'Asked.' : `Ask ${wallet?.friend.name ?? 'your friend'}`}</h1>

        <dl className="attempt">
          <div>
            <dt>Amount</dt>
            <dd>{money(amount)}</dd>
          </div>
          <div>
            <dt>To</dt>
            <dd>{to ? shortAddress(to) : '—'}</dd>
          </div>
        </dl>

        {load.kind === 'error' && (
          <Notice kind="error" title="We couldn't read your wallet">
            {load.message}
          </Notice>
        )}
        {error && (
          <Notice kind="error" title="Not sent">
            {error}
          </Notice>
        )}

        {sent ? (
          <>
            <Notice kind="success" title="Your friend can now say yes or no" hash={sent.hash}>
              Send them this link. The request expires in a day. Nothing moves unless they approve.
            </Notice>
            <div className="bottom">
              <button
                type="button"
                className="button primary"
                onClick={() => navigator.clipboard.writeText(link).then(() => setCopied(true))}
              >
                <Icon name={copied ? 'check' : 'copy'} />
                {copied ? 'Link copied' : 'Copy link for your friend'}
              </button>
              {sameDevice && (
                <Link to={`/friend?w=${wallet!.id}&id=${sent.id}`} className="button secondary">
                  <Icon name="friend" />
                  Open as your test friend
                </Link>
              )}
            </div>
          </>
        ) : (
          <>
            <p className="sub">
              {wallet?.friend.name ?? 'Your friend'} will see who you want to pay and how much. If they approve, the
              money goes straight to that person, never to your friend.
            </p>
            <div className="bottom">
              {busy ? (
                <Working label="Sending your request…" />
              ) : (
                <button
                  type="button"
                  className="button primary"
                  onClick={send}
                  disabled={!wallet?.id || !to || !(amount > 0)}
                >
                  <Icon name="friend" />
                  Send request
                </button>
              )}
            </div>
          </>
        )}
      </main>
    </>
  )
}

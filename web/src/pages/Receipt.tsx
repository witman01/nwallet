import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Avatar } from '../components/Avatar'
import { Icon } from '../components/Icon'
import { LockTheme } from '../components/LockTheme'
import { LogoMark } from '../components/Logo'
import { Notice } from '../components/Notice'
import { loadReceipt, names, toDollars, TX_URL, type Receipt as R } from '../lib/chain'
import { money, shortAddress } from '../lib/wallet'

type State = { kind: 'loading' } | { kind: 'error'; message: string } | { kind: 'ready'; r: R }

const when = (t: number) =>
  new Date(t).toLocaleString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  })

/** A receipt anyone can open: it's read from Stellar every time, so nobody can fake or edit it. */
export default function Receipt() {
  const [params] = useSearchParams()
  const hash = params.get('tx') ?? ''
  // The payer's own label for the person, carried in the link (for example "Landlord").
  const label = params.get('to')
  const [state, setState] = useState<State>({ kind: 'loading' })
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    let live = true
    loadReceipt(hash)
      .then((r) => live && setState({ kind: 'ready', r }))
      .catch((e) => live && setState({ kind: 'error', message: e instanceof Error ? e.message : String(e) }))
    return () => {
      live = false
    }
  }, [hash])

  const share = async (r: R) => {
    const url = location.href
    const text = `n.wallet receipt ${r.uid}: ${money(toDollars(r.amount))} paid on Stellar.`
    if (navigator.share) {
      await navigator.share({ title: `Receipt ${r.uid}`, text, url }).catch(() => {})
      return
    }
    await navigator.clipboard?.writeText(url).catch(() => {})
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1800)
  }

  return (
    <>
      <LockTheme locked={false} />
      <main className="screen receipt-screen">
        <header className="topbar">
          <Link to="/app" className="icon-button" aria-label="Back to n.wallet">
            <Icon name="back" size={22} />
          </Link>
          <span className="tag">Stellar testnet</span>
        </header>

        {state.kind === 'loading' && (
          <div className="receipt loading-receipt" role="status" aria-label="Reading the payment from Stellar">
            <div className="skeleton line short" />
            <div className="skeleton line big" />
            <div className="skeleton line" />
            <div className="skeleton line" />
            <div className="skeleton line" />
          </div>
        )}

        {state.kind === 'error' && (
          <Notice kind="error" title="No receipt">
            {state.message}
          </Notice>
        )}

        {state.kind === 'ready' && <Paper r={state.r} label={label} />}

        {state.kind === 'ready' && (
          <div className="receipt-actions">
            <button type="button" className="button primary" onClick={() => share(state.r)}>
              <Icon name={copied ? 'check' : 'send'} />
              {copied ? 'Link copied' : 'Send receipt'}
            </button>
            <button type="button" className="button quiet" onClick={() => saveImage(state.r, label)}>
              <Icon name="plus" />
              Save as image
            </button>
            <a href={TX_URL + state.r.hash} target="_blank" rel="noreferrer" className="text-link center">
              Check it on Stellar Expert
            </a>
          </div>
        )}
      </main>
    </>
  )
}

function Paper({ r, label }: { r: R; label: string | null }) {
  const toName = label || names()[r.to] || null
  return (
    <article className="receipt" aria-labelledby="receipt-title">
      <div className="receipt-head">
        <span className="receipt-brand">
          <LogoMark size={22} christmas={false} />
          n.wallet
        </span>
        <span className="receipt-stamp">
          <Icon name="check" size={14} />
          Verified on Stellar
        </span>
      </div>

      <p className="receipt-kicker" id="receipt-title">
        Payment receipt
      </p>
      <p className="receipt-amount">{money(toDollars(r.amount))}</p>
      <p className="receipt-to">
        <Avatar name={toName ?? r.to} size={28} />
        <span>
          Paid to <b>{toName ?? shortAddress(r.to)}</b>
        </span>
      </p>

      <dl className="receipt-rows">
        <div>
          <dt>Receipt ID</dt>
          <dd className="mono">{r.uid}</dd>
        </div>
        <div>
          <dt>Date</dt>
          <dd>{when(r.at)}</dd>
        </div>
        <div>
          <dt>To</dt>
          <dd className="mono">{shortAddress(r.to)}</dd>
        </div>
        <div>
          <dt>From</dt>
          <dd className="mono">n.wallet {shortAddress(r.from)}</dd>
        </div>
        <div>
          <dt>How</dt>
          <dd>{r.approved ? 'Approved by a friend' : 'From the always-allowed list'}</dd>
        </div>
        <div>
          <dt>Network</dt>
          <dd>Stellar testnet · ledger {r.ledger.toLocaleString('en-US')}</dd>
        </div>
      </dl>

      <Barcode hash={r.hash} />
      <p className="receipt-hash mono">{r.hash}</p>
      <p className="receipt-foot">
        Read live from the Stellar network. Anyone with this link can check it, and nobody can change it.
      </p>
    </article>
  )
}

/** Bars drawn from the transaction hash: every receipt's pattern is its own. */
function Barcode({ hash }: { hash: string }) {
  let x = 0
  const bars = Array.from(hash.slice(0, 48)).map((c, i) => {
    const v = parseInt(c, 16)
    const w = 1 + (v % 3)
    const bar = { x, w, tall: i % 8 === 0 }
    x += w + 1 + (v >> 3)
    return bar
  })
  return (
    <svg className="receipt-barcode" viewBox={`0 0 ${x} 40`} preserveAspectRatio="none" aria-hidden="true">
      {bars.map((b, i) => (
        <rect key={i} x={b.x} y={b.tall ? 0 : 4} width={b.w} height={b.tall ? 40 : 32} fill="currentColor" />
      ))}
    </svg>
  )
}

/** Draws the receipt onto a canvas and downloads it as a PNG. */
function saveImage(r: R, label: string | null) {
  const W = 720
  const H = 980
  const c = document.createElement('canvas')
  c.width = W * 2
  c.height = H * 2
  const g = c.getContext('2d')!
  g.scale(2, 2)
  const font = (w: number, s: number) => `${w} ${s}px 'Geist Variable', system-ui, sans-serif`

  g.fillStyle = '#f3ede5'
  g.fillRect(0, 0, W, H)
  g.fillStyle = '#fffdfa'
  g.beginPath()
  g.roundRect(40, 40, W - 80, H - 80, 28)
  g.fill()

  g.fillStyle = '#111'
  g.font = font(800, 26)
  g.fillText('n.wallet', 80, 100)
  g.font = font(600, 16)
  g.textAlign = 'right'
  g.fillText('✓ Verified on Stellar', W - 80, 98)
  g.textAlign = 'left'

  g.fillStyle = '#645d55'
  g.font = font(500, 18)
  g.fillText('Payment receipt', 80, 170)
  g.fillStyle = '#111'
  g.font = font(800, 72)
  g.fillText(money(toDollars(r.amount)), 80, 250)
  g.font = font(500, 22)
  g.fillText(`Paid to ${label || names()[r.to] || shortAddress(r.to)}`, 80, 295)

  const rows: [string, string][] = [
    ['Receipt ID', r.uid],
    ['Date', when(r.at)],
    ['To', shortAddress(r.to)],
    ['From', `n.wallet ${shortAddress(r.from)}`],
    ['How', r.approved ? 'Approved by a friend' : 'From the always-allowed list'],
    ['Network', `Stellar testnet · ledger ${r.ledger.toLocaleString('en-US')}`],
  ]
  let y = 360
  for (const [k, v] of rows) {
    g.strokeStyle = '#e9e2d8'
    g.beginPath()
    g.moveTo(80, y - 30)
    g.lineTo(W - 80, y - 30)
    g.stroke()
    g.fillStyle = '#645d55'
    g.font = font(500, 17)
    g.fillText(k, 80, y)
    g.fillStyle = '#111'
    g.font = font(600, 17)
    g.textAlign = 'right'
    g.fillText(v, W - 80, y)
    g.textAlign = 'left'
    y += 56
  }

  // barcode from the hash
  let x = 80
  g.fillStyle = '#111'
  for (const [i, ch] of Array.from(r.hash.slice(0, 48)).entries()) {
    const v = parseInt(ch, 16)
    const w = 2 + (v % 3) * 2
    g.fillRect(x, y + (i % 8 === 0 ? 0 : 8), w, i % 8 === 0 ? 72 : 64)
    x += w + 3 + (v >> 2)
    if (x > W - 80) break
  }
  g.fillStyle = '#645d55'
  g.font = font(500, 12)
  g.fillText(r.hash.slice(0, 32), 80, y + 104)
  g.fillText(r.hash.slice(32), 80, y + 122)
  g.font = font(500, 14)
  g.fillText('Check it: ' + location.origin + '/receipt', 80, H - 80)

  const a = document.createElement('a')
  a.download = `n.wallet-receipt-${r.uid}.png`
  a.href = c.toDataURL('image/png')
  a.click()
}

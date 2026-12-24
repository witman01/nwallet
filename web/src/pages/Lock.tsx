import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Back } from '../components/Back'
import { BottomNav } from '../components/BottomNav'
import { HoldButton } from '../components/HoldButton'
import { LockTheme } from '../components/LockTheme'
import { Notice, Working } from '../components/Notice'
import { TopBar } from '../components/TopBar'
import { lock } from '../lib/chain'
import { isLocked, longDate, useWallet } from '../lib/wallet'

const CHOICES = [7, 30, 90] as const
const DAY = 86_400_000

export default function Lock() {
  const navigate = useNavigate()
  const { load } = useWallet()
  const [days, setDays] = useState<(typeof CHOICES)[number]>(30)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const wallet = load.kind === 'ready' ? load.wallet : null
  const already = wallet && isLocked(wallet) ? wallet.lockedUntil! : null
  const opens = Math.max(Date.now() + days * DAY, already ?? 0)

  const confirm = async () => {
    if (!wallet?.id) return
    setBusy(true)
    setError(null)
    try {
      await lock(wallet.id, days)
      navigate('/app')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'That didn’t work. Your wallet is unchanged.')
      setBusy(false)
    }
  }

  return (
    <>
      <LockTheme locked={load.kind === 'loading' ? null : Boolean(already)} />
      <main className="screen has-tabbar">
        <aside className="page-aside" aria-label="About locking">
          <p className="notice-title">What happens when you lock</p>
          <ul>
            <li>Only the people on your list can be paid.</li>
            <li>Anyone else needs your friend to approve that one payment.</li>
            <li>You can still add money. Taking it out is what the lock controls.</li>
            <li>Nobody can end it early, not even you. Stellar keeps the date.</li>
          </ul>
        </aside>

        <TopBar left={<Back />} />
        <h1 className="question">How long?</h1>
        <p className="sub">
          {already
            ? `You're locked until ${longDate(already)}. You can make it longer, never shorter.`
            : 'While locked, you can only pay the people on your list.'}
        </p>

        <fieldset className="choices" disabled={busy}>
          <legend className="visually-hidden">Lock length</legend>
          {CHOICES.map((d) => (
            <label key={d} className={`choice ${days === d ? 'on' : ''}`}>
              <input type="radio" name="days" value={d} checked={days === d} onChange={() => setDays(d)} />
              <span className="choice-n">{d}</span>
              <span className="choice-unit">days</span>
            </label>
          ))}
        </fieldset>

        <div className="warning" role="note">
          <p className="notice-title">You can't undo this.</p>
          <p className="sub">It opens on {longDate(opens)}.</p>
        </div>

        {load.kind === 'error' && (
          <Notice kind="error" title="We couldn't read your wallet">
            {load.message}
          </Notice>
        )}
        {error && (
          <Notice kind="error" title="Not locked">
            {error}
          </Notice>
        )}

        <div className="bottom">
          {busy ? (
            <Working label="Locking your wallet…" />
          ) : (
            <>
              <HoldButton onConfirm={confirm} disabled={!wallet?.id}>
                Hold to lock for {days} days
              </HoldButton>
              <p id="hold-help" className="hint center">
                Press and hold until the bar fills.
              </p>
            </>
          )}
        </div>
      </main>
      <BottomNav />
    </>
  )
}

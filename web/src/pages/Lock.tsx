import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Back } from '../components/Back'
import { BottomNav } from '../components/BottomNav'
import { HoldButton } from '../components/HoldButton'
import { Icon } from '../components/Icon'
import { LockTheme } from '../components/LockTheme'
import { Notice, Working } from '../components/Notice'
import { TopBar } from '../components/TopBar'
import { lock, note as savedNote, setNote } from '../lib/chain'
import { dateAndTime, isLocked, lockEnd, useWallet } from '../lib/wallet'

type Choice = 7 | 30 | 90 | 'demo'
const NOTE_MAX = 120

export default function Lock() {
  const navigate = useNavigate()
  const { load } = useWallet()
  const [choice, setChoice] = useState<Choice>(30)
  const [note, setNoteText] = useState(() => savedNote()?.text ?? '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const wallet = load.kind === 'ready' ? load.wallet : null
  const already = wallet && isLocked(wallet) ? wallet.lockedUntil! : null
  const opens = lockEnd(choice)
  const tooShort = already !== null && opens < already
  const choices: Choice[] = wallet?.demo ? [7, 30, 90, 'demo'] : [7, 30, 90]

  const confirm = async () => {
    if (!wallet?.id || tooShort) return
    setBusy(true)
    setError(null)
    try {
      await lock(wallet.id, lockEnd(choice))
      // The note stays on this device. It is never put on-chain or sent anywhere.
      setNote(note)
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
            <li>Only the people on your list can be paid, each up to their weekly limit.</li>
            <li>Anyone else, or anything over a limit, needs your friend to approve that one payment.</li>
            <li>You can still add money. Taking it out is what the lock controls.</li>
            <li>It opens at 9 in the morning on the last day, never in the middle of the night.</li>
            <li>Nobody can end it early, not even you. Stellar keeps the date.</li>
          </ul>
        </aside>

        <TopBar left={<Back />} />
        <h1 className="question">How long?</h1>
        <p className="sub">
          {already
            ? `You're locked until ${dateAndTime(already)}. You can make it longer, never shorter.`
            : 'While locked, you can only pay the people on your list, up to their weekly limits.'}
        </p>

        <fieldset className={`choices${choices.length === 4 ? ' four' : ''}`} disabled={busy}>
          <legend className="visually-hidden">Lock length</legend>
          {choices.map((c) => (
            <label key={c} className={`choice ${choice === c ? 'on' : ''}`}>
              <input type="radio" name="length" value={c} checked={choice === c} onChange={() => setChoice(c)} />
              <span className="choice-n">{c === 'demo' ? 3 : c}</span>
              <span className="choice-unit">{c === 'demo' ? 'min demo' : 'days'}</span>
            </label>
          ))}
        </fieldset>

        <label className="note-field">
          <span className="note-label">
            A note to yourself <span className="hint">(optional)</span>
          </span>
          <textarea
            value={note}
            maxLength={NOTE_MAX}
            rows={2}
            onChange={(e) => setNoteText(e.target.value.replace(/\n/g, ' '))}
            placeholder="Why you're doing this. You'll see it if a payment is refused."
            aria-describedby="note-hint"
            disabled={busy}
          />
          <span id="note-hint" className="note-hint">
            <span>
              <Icon name="lock" size={14} /> Kept on this phone only. Never sent anywhere.
            </span>
            <span aria-live="polite">
              {note.length}/{NOTE_MAX}
            </span>
          </span>
        </label>

        <div className="warning" role="note">
          <p className="notice-title">You can't undo this.</p>
          <p className="sub">
            It opens on <strong>{dateAndTime(opens)}</strong>.
          </p>
        </div>

        {tooShort && (
          <Notice kind="info" title="Your lock already runs longer">
            Pick a longer one, or keep the lock you have.
          </Notice>
        )}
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
              <HoldButton onConfirm={confirm} disabled={!wallet?.id || tooShort}>
                Hold to lock for {choice === 'demo' ? '3 minutes' : `${choice} days`}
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

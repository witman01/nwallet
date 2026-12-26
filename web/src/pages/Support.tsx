import { useEffect, useState } from 'react'
import { Back } from '../components/Back'
import { BottomNav } from '../components/BottomNav'
import { Icon } from '../components/Icon'
import { LockTheme } from '../components/LockTheme'
import { NightScene, Spot, type SpotName } from '../components/Spots'
import { TopBar } from '../components/TopBar'
import { walletId } from '../lib/chain'
import { lockOf, useWallet } from '../lib/wallet'

const HELP = [
  {
    name: 'Gamblers Anonymous',
    text: 'Free meetings with people who understand, in person and online.',
    href: 'https://gamblersanonymous.org',
  },
  {
    name: 'GamCare',
    text: 'Free chat and advice about gambling, day and night.',
    href: 'https://www.gamcare.org.uk',
  },
  {
    name: 'BeGambleAware',
    text: 'Ways to cut down, block betting sites, and talk to someone.',
    href: 'https://www.begambleaware.org',
  },
]

const NOW: [SpotName, string, string][] = [
  ['call', 'Tell your friend', "Just say it's a hard night. You don't have to explain."],
  ['walk', 'Go for a walk', 'Ten minutes outside. Leave your phone behind if you can.'],
  ['water', 'Drink some water', 'Something small and kind for your body, right now.'],
  ['phone-down', 'Put the phone down', 'Face down, across the room. The urge is louder on a screen.'],
]

const URGE_MS = 20 * 60_000
const KEY = 'nw2.urgeStart'

export default function Support() {
  const { load } = useWallet()
  const locked = lockOf(load)
  const friend = load.kind === 'ready' ? load.wallet.friend.name : null

  return (
    <>
      <LockTheme locked={locked} />
      <main className={`screen support wide${walletId() ? ' has-tabbar' : ''}`}>
        <TopBar left={<Back />} />

        <div className="support-hero">
          <NightScene />
          <div className="support-intro">
            <h1 className="question">You're not alone in this.</h1>
            <p className="sub lead-sub">
              Wanting to bet doesn't make you weak. An urge rises, peaks and fades, often within about 20 minutes. You
              only have to get through this one.
            </p>
            <UrgeTimer />
          </div>
        </div>

        <h2 className="support-h">Things that help right now</h2>
        <ul className="support-now">
          {NOW.map(([spot, title, text]) => (
            <li key={title}>
              <Spot name={spot} />
              <p className="step-title">{spot === 'call' && friend ? `Tell ${friend}` : title}</p>
              <p className="sub">{text}</p>
            </li>
          ))}
        </ul>

        <h2 className="support-h">Talk to people who get it</h2>
        <ul className="support-orgs">
          {HELP.map((h) => (
            <li key={h.name}>
              <a href={h.href} target="_blank" rel="noreferrer">
                <span>
                  <span className="name">{h.name}</span>
                  <span className="sub">{h.text}</span>
                </span>
                <Icon name="send" size={18} />
              </a>
            </li>
          ))}
        </ul>

        <p className="support-danger">
          <Icon name="alert" size={20} />
          If you're in danger or thinking about hurting yourself, call your local emergency number now.
        </p>
      </main>
      {walletId() && <BottomNav />}
    </>
  )
}

/** A 20-minute timer with a slow breathing circle: wait the urge out instead of fighting it. */
function UrgeTimer() {
  const [start, setStart] = useState<number | null>(() => {
    const s = Number(sessionStorage.getItem(KEY))
    return s && Date.now() - s < URGE_MS ? s : null
  })
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    if (!start) return
    const t = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(t)
  }, [start])

  const begin = () => {
    const s = Date.now()
    sessionStorage.setItem(KEY, String(s))
    setStart(s)
    setNow(s)
  }
  const stop = () => {
    sessionStorage.removeItem(KEY)
    setStart(null)
  }

  const left = start ? Math.max(0, URGE_MS - (now - start)) : URGE_MS
  const done = start !== null && left === 0
  const mm = String(Math.floor(left / 60_000)).padStart(2, '0')
  const ss = String(Math.floor((left % 60_000) / 1000)).padStart(2, '0')
  const r = 54
  const c = 2 * Math.PI * r

  return (
    <section className={`urge${start ? ' on' : ''}`} aria-labelledby="urge-title">
      <div className="urge-ring" aria-hidden="true">
        <svg viewBox="0 0 128 128" width="148" height="148">
          <circle cx="64" cy="64" r={r} className="urge-track" />
          <circle
            cx="64"
            cy="64"
            r={r}
            className="urge-fill"
            strokeDasharray={c}
            strokeDashoffset={c * (left / URGE_MS)}
          />
        </svg>
        <span className="urge-breath" />
        <span className="urge-time">
          {mm}:{ss}
        </span>
      </div>
      <div className="urge-text">
        <h2 id="urge-title">{done ? 'You rode it out.' : start ? 'Breathe with the circle.' : 'Ride out the urge.'}</h2>
        <p className="sub" aria-live="polite">
          {done
            ? 'Twenty minutes. Notice how it feels now.'
            : start
              ? 'In as it grows, out as it shrinks. Stay with it until the timer ends.'
              : 'Start a 20-minute timer and breathe slowly. You only have to wait, not win.'}
        </p>
        {start ? (
          <button type="button" className="button quiet" onClick={stop}>
            {done ? 'Close' : 'Stop the timer'}
          </button>
        ) : (
          <button type="button" className="button primary" onClick={begin}>
            Start 20 minutes
          </button>
        )}
      </div>
    </section>
  )
}

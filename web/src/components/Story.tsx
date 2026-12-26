import { useEffect, useState } from 'react'
import { Avatar } from './Avatar'
import { Icon } from './Icon'
import { LogoMark } from './Logo'

// The product story as a looping animation, in black and white only:
// set up the list, pick a friend, lock it, a late-night bet is refused, rent still goes through.

const SCENES = [
  { ms: 3200, title: 'Choose who you always pay.', text: 'Rent, school fees, family. Each with a weekly limit.' },
  { ms: 2600, title: 'Pick a friend.', text: 'Someone who can say yes when it matters.' },
  { ms: 3200, title: 'Lock it.', text: 'For 7, 30 or 90 days. No undo. It opens at 9 a.m.' },
  { ms: 3600, title: '1:47 a.m. A bet?', text: 'Not tonight. Nothing leaves the wallet.' },
  { ms: 3400, title: 'Rent still goes through.', text: 'The people on your list get paid, up to their weekly limit.' },
] as const

const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

export function Story() {
  const [scene, setScene] = useState(0)
  const [playing, setPlaying] = useState(() => !reduced())

  useEffect(() => {
    if (!playing) return
    const t = window.setTimeout(() => setScene((s) => (s + 1) % SCENES.length), SCENES[scene].ms)
    return () => window.clearTimeout(t)
  }, [scene, playing])

  // In the last scene, rent lands about 1.9s in: then the balance drops and Landlord shows "Paid".
  const [paid, setPaid] = useState(false)
  useEffect(() => {
    setPaid(false)
    if (scene !== 4) return
    const t = window.setTimeout(() => setPaid(true), playing ? 1900 : 0)
    return () => window.clearTimeout(t)
  }, [scene, playing])

  // The lock lands about 1.5s into scene 3, after the hold bar fills and the black rises.
  const [landed, setLanded] = useState(false)
  useEffect(() => {
    setLanded(scene > 2)
    if (scene !== 2) return
    const t = window.setTimeout(() => setLanded(true), playing ? 1500 : 0)
    return () => window.clearTimeout(t)
  }, [scene, playing])

  const locked = scene >= 2
  const balance = paid ? '$200.00' : '$500.00'

  return (
    <figure className="story" aria-roledescription="animation" aria-label="How n.wallet works">
      <div className="story-stage" data-scene={scene} aria-hidden="true">
        {/* the payment that comes in from the side */}
        <div className={`incoming ${scene === 3 ? 'show bet' : scene === 4 ? 'show rent' : ''}`}>
          <span className="incoming-icon">
            <Icon name="send" size={16} />
          </span>
          <span>
            <b>
              {scene === 4 ? 'Rent · $300' : 'Bet slip · $50'}
              <span className="incoming-tag">{scene === 4 ? 'Allowed' : 'Refused'}</span>
            </b>
            <small>{scene === 4 ? 'to Landlord' : 'to an unknown account'}</small>
          </span>
        </div>

        <div className={`phone ${locked ? 'locked' : ''}`}>
          <div className="phone-fill" />
          <div className="phone-notch" />

          <div className={`phone-home ${scene === 3 ? 'away' : ''}`}>
            <div className="p-top">
              <span className="p-me">
                <LogoMark size={16} christmas={false} />
              </span>
              <span className="p-chip">
                <Icon name={landed ? 'lock' : 'open'} size={12} />
                <b>{landed ? 'Locked' : 'Open'}</b>
                <span>{landed ? '· 30 days left' : '· pay anyone'}</span>
              </span>
              <span className="p-help">
                <Icon name="support" size={13} />
              </span>
            </div>

            <div className="p-hero">
              <p className="p-label">Test dollars</p>
              <p className="p-amount" key={balance}>
                {balance.split('.')[0]}
                <span>.{balance.split('.')[1]}</span>
              </p>
              <p className="p-sub">{landed ? 'Opens on day 30 at 9:00 am' : 'Ready to lock'}</p>
            </div>

            <div className="p-sheet">
              <div className="p-tiles">
                {(['send', 'plus', 'lock', 'support'] as const).map((icon, i) => (
                  <span key={icon} className="p-tile">
                    <Icon name={icon} size={14} />
                    {['Pay', 'Add', landed ? 'Extend' : 'Lock', 'Help'][i]}
                  </span>
                ))}
              </div>

              <div className={`p-promo ${scene === 2 ? 'holding' : ''} ${landed ? 'done' : ''}`}>
                <span className="p-bar" />
                <span className="p-promo-art">
                  <Icon name={landed ? 'lock' : 'open'} size={14} />
                </span>
                <span className="p-promo-text">
                  <b>{landed ? '30 days left' : scene === 2 ? 'Hold to lock…' : 'Lock your wallet'}</b>
                  <small>{landed ? 'Opens at 9 in the morning' : '7, 30 or 90 days'}</small>
                </span>
                {landed && (
                  <span className="p-track">
                    <span />
                  </span>
                )}
              </div>

              <div className="p-head">
                Always allowed
                <span className={`p-friend ${scene >= 1 ? 'show' : ''}`}>
                  <Avatar kind="friend" size={20} />
                  Tolu, your friend
                </span>
              </div>
              <ul className="p-list">
                {[
                  ['Landlord', '$400 a week'],
                  ['School fees', '$150 a week'],
                  ['Mum', '$100 a week'],
                ].map(([n, lim], i) => (
                  <li key={n} style={{ '--i': i } as React.CSSProperties} className={paid && i === 0 ? 'paid' : ''}>
                    <Avatar name={n} size={26} />
                    <span className="p-name">
                      {n}
                      <small>{paid && i === 0 ? '$100 left this week' : lim}</small>
                    </span>
                    {paid && i === 0 && (
                      <span className="p-tick">
                        <Icon name="check" size={12} /> Paid
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </div>

            <div className="p-tabs">
              {(['home', 'send', 'lock', 'plus', 'support'] as const).map((icon, i) => (
                <span key={icon} className={i === 0 ? 'on' : ''}>
                  <Icon name={icon} size={13} />
                </span>
              ))}
            </div>
          </div>

          <div className={`phone-refused ${scene === 3 ? 'show' : ''}`}>
            <p className="p-no">
              Not
              <br />
              tonight.
            </p>
            <p className="p-why">This person isn't on your list.</p>
            <figure className="p-note">
              <blockquote>“Rent first. You promised Mum.”</blockquote>
              <figcaption>You wrote this on 24 Dec</figcaption>
            </figure>
            <span className="p-ask">Ask your friend</span>
          </div>
        </div>
      </div>

      <figcaption className="story-caption">
        <span className="story-step">
          {scene + 1} / {SCENES.length}
        </span>
        <p className="story-title" key={`t${scene}`}>
          {SCENES[scene].title}
        </p>
        <p className="story-text" key={`x${scene}`}>
          {SCENES[scene].text}
        </p>
      </figcaption>

      <div className="story-controls">
        <div className="story-dots" role="group" aria-label="Choose a step">
          {SCENES.map((s, i) => (
            <button
              key={s.title}
              type="button"
              className={i === scene ? 'on' : ''}
              aria-label={`Step ${i + 1}: ${s.title}`}
              aria-current={i === scene ? 'step' : undefined}
              onClick={() => setScene(i)}
            >
              <span
                className="dot-bar"
                style={i === scene && playing ? ({ animationDuration: `${s.ms}ms` } as React.CSSProperties) : undefined}
                data-playing={i === scene && playing ? 'true' : undefined}
              />
            </button>
          ))}
        </div>
        <button
          type="button"
          className="story-play"
          onClick={() => setPlaying((p) => !p)}
          aria-label={playing ? 'Pause animation' : 'Play animation'}
        >
          {playing ? (
            <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
              <rect x="3" y="2" width="3.5" height="12" rx="1" fill="currentColor" />
              <rect x="9.5" y="2" width="3.5" height="12" rx="1" fill="currentColor" />
            </svg>
          ) : (
            <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
              <path d="M4 2.5v11l9-5.5z" fill="currentColor" />
            </svg>
          )}
        </button>
      </div>

      {/* The same story as text, for screen readers. */}
      <ol className="visually-hidden">
        {SCENES.map((s) => (
          <li key={s.title}>
            {s.title} {s.text}
          </li>
        ))}
      </ol>
    </figure>
  )
}

import { Link } from 'react-router-dom'
import { AvatarStack } from '../components/Avatar'
import { Icon, type IconName } from '../components/Icon'
import { LockTheme } from '../components/LockTheme'
import { LogoLockup } from '../components/Logo'
import { Headline } from '../components/Headline'
import { Splash } from '../components/Splash'
import { Story } from '../components/Story'

const steps = [
  [
    'Choose who you always pay.',
    'Rent, school fees, family, each with a weekly limit. While locked, they can be paid up to that limit.',
  ],
  ['Pick a friend.', 'Someone you trust. While you are locked, they can approve one payment at a time.'],
  [
    'Lock it.',
    'For 7, 30 or 90 days, with a note to yourself. Press and hold to confirm. Then it is out of your hands.',
  ],
]

const moments: [IconName, string, string][] = [
  [
    'person',
    'A weekly limit for each person.',
    'Rent can go to the landlord. Not three rents in one night. Each person gets what you set, and no more.',
  ],
  [
    'alert',
    'A note from you, when you need it.',
    "Write one line when you lock. If a payment is refused, it's there, in your words. It never leaves your phone.",
  ],
  ['open', 'It opens at 9 in the morning.', 'Never at 2 a.m. You see the exact day and time before you confirm.'],
  [
    'check',
    'You kept it.',
    'When the lock ends, the black drains away. Lock again, or not now. No streaks, no sharing.',
  ],
]

const promises = [
  ['Nobody can undo it early.', 'Not you at 2 a.m., not us, not your friend. The network keeps the date.'],
  [
    'Limits go down, never up.',
    'While locked, you can lower a limit but not raise it. Payments sent together still count in full.',
  ],
  ['Your friend never holds your money.', 'If they approve, the money goes straight to the person you wanted to pay.'],
  ['The list cannot become a way out.', 'Adding someone during a lock needs your friend too.'],
]

function LaunchButton({ inverse = false, label = 'Launch app' }: { inverse?: boolean; label?: string }) {
  return (
    <Link to="/app" viewTransition className={`button ${inverse ? 'inverse' : 'primary'} launch`}>
      {label}
      <Icon name="send" />
    </Link>
  )
}

export default function Intro() {
  return (
    <>
      <LockTheme locked={false} />
      <Splash />
      <div className="site">
        <header className="site-header">
          <Link to="/" className="wordmark" aria-label="n.wallet, start">
            <LogoLockup />
          </Link>
          <nav aria-label="Main">
            <a href="#how" className="hide-xs">
              How it works
            </a>
            <Link to="/app" viewTransition className="button primary small">
              Launch app
            </Link>
          </nav>
        </header>

        <main>
          <section className="site-hero">
            <div className="site-hero-text">
              <Headline />
              <p className="lead">
                For the nights when one more bet feels like a good idea. Lock your money so it can only go to the people
                you planned to pay.
              </p>
              <div className="site-ctas">
                <LaunchButton />
                <a href="#how" className="button quiet">
                  How it works
                </a>
              </div>
              <p className="site-people">
                <AvatarStack kinds={['landlord', 'school', 'mum', 'friend']} />
                <span>
                  <b>Rent, school fees and Mum</b> still get paid. Your friend can say yes to the rest.
                </span>
              </p>
              <p className="site-note">
                <span className="tag">Testnet</span> Free to try with test dollars. No sign-up.
              </p>
            </div>
            <Story />
          </section>

          <section id="how" className="site-section" aria-labelledby="how-title">
            <h2 id="how-title">Three steps, then it holds.</h2>
            <ol className="site-steps">
              {steps.map(([title, text], i) => (
                <li key={title}>
                  <span className="site-step-n" aria-hidden="true">
                    {i + 1}
                  </span>
                  <p className="step-title">{title}</p>
                  <p className="sub">{text}</p>
                </li>
              ))}
            </ol>
          </section>

          <section className="site-section" aria-labelledby="moments-title">
            <h2 id="moments-title">Built for the hard moments.</h2>
            <ul className="site-moments">
              {moments.map(([icon, title, text]) => (
                <li key={title}>
                  <span className="site-moment-icon" aria-hidden="true">
                    <Icon name={icon} />
                  </span>
                  <p className="step-title">{title}</p>
                  <p className="sub">{text}</p>
                </li>
              ))}
            </ul>
          </section>

          <section className="site-section" aria-labelledby="holds-title">
            <h2 id="holds-title">Why it holds when you don't.</h2>
            <ul className="site-promises">
              {promises.map(([title, text]) => (
                <li key={title}>
                  <Icon name="lock" />
                  <div>
                    <p className="step-title">{title}</p>
                    <p className="sub">{text}</p>
                  </div>
                </li>
              ))}
            </ul>
            <p className="site-proof">
              <Icon name="check" size={18} />
              <span>
                14 attacks run on Stellar testnet: new addresses, going over a limit, payments sent together, shortening
                the lock, swapping the friend, bad signatures and more. Every one was refused, and every dollar ended up
                where it should.{' '}
                <a
                  href="https://github.com/witman01/nwallet/blob/main/docs/proof-2026-12-24.md"
                  target="_blank"
                  rel="noreferrer"
                >
                  See the proof
                </a>
              </span>
            </p>
          </section>

          <section className="site-band" aria-labelledby="band-title">
            <h2 id="band-title">Decide now, while you're calm.</h2>
            <p>It takes about a minute to set up.</p>
            <LaunchButton inverse />
          </section>
        </main>

        <footer className="site-footer">
          <span>n.wallet runs on Stellar testnet. Test dollars have no value.</span>
          <span>
            <Link to="/support">Get support</Link>
            <a href="https://github.com/witman01/nwallet" target="_blank" rel="noreferrer">
              Code
            </a>
          </span>
        </footer>
      </div>
    </>
  )
}

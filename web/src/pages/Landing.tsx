import { Link } from 'react-router-dom'
import { Icon } from '../components/Icon'
import { LockTheme } from '../components/LockTheme'
import { TopBar } from '../components/TopBar'

const steps = [
  ['Choose who you always pay.', 'Rent, school fees, family. They stay allowed.'],
  ['Pick a friend.', 'Someone you trust. They can say yes to one payment when it matters.'],
  ['Lock it.', 'For 7, 30 or 90 days. Nobody can undo it early, not even you.'],
]

export default function Landing() {
  return (
    <>
      <LockTheme locked={false} />
      <main className="screen">
        <TopBar />
        <section className="hero">
          <h1>Let's set up your wallet.</h1>
          <p className="lead">It takes about a minute. You'll use test dollars, so nothing here is real money.</p>
          <Link to="/setup" className="button primary">
            Create your wallet
          </Link>
          <Link to="/friend" className="button quiet">
            <Icon name="friend" />
            I'm someone's friend
          </Link>
        </section>

        <h2 className="section-label" id="how">
          How it works
        </h2>
        <ol className="steps" aria-labelledby="how">
          {steps.map(([title, text], i) => (
            <li key={title}>
              <span className="step-n" aria-hidden="true">
                {i + 1}
              </span>
              <div>
                <p className="step-title">{title}</p>
                <p className="sub">{text}</p>
              </div>
            </li>
          ))}
        </ol>

        <p className="footnote">
          Runs on Stellar testnet with test dollars. The lock is kept by the network, not by us.
        </p>
      </main>
    </>
  )
}

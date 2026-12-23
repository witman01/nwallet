import { Back } from '../components/Back'
import { BottomNav } from '../components/BottomNav'
import { LockTheme } from '../components/LockTheme'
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

export default function Support() {
  const { load } = useWallet()
  const locked = lockOf(load)
  return (
    <>
      <LockTheme locked={locked} />
      <main className={walletId() ? 'screen has-tabbar' : 'screen'}>
        <TopBar left={<Back />} />
        <h1 className="question">You're not alone in this.</h1>
        <p className="sub">
          Wanting to bet doesn't make you weak. The urge often passes in 20 minutes or so. Talk to your friend, go for a
          walk, or reach out to people who do this every day.
        </p>
        <ul className="plain-list help">
          {HELP.map((h) => (
            <li key={h.name}>
              <a href={h.href} target="_blank" rel="noreferrer">
                <span className="name">{h.name}</span>
                <span className="sub">{h.text}</span>
              </a>
            </li>
          ))}
        </ul>
        <p className="hint">
          If you're in danger or thinking about hurting yourself, call your local emergency number now.
        </p>
      </main>
      {walletId() && <BottomNav />}
    </>
  )
}

import { NavLink } from 'react-router-dom'
import { Icon, type IconName } from './Icon'
import { LogoLockup } from './Logo'

const TABS: { to: string; label: string; icon: IconName; desktop?: boolean }[] = [
  { to: '/app', label: 'Home', icon: 'home' },
  { to: '/pay', label: 'Pay', icon: 'send' },
  { to: '/lock', label: 'Lock', icon: 'lock' },
  { to: '/add', label: 'Add money', icon: 'plus', desktop: true },
  { to: '/support', label: 'Help', icon: 'support' },
]

/** Always-there navigation for the main app screens: a bottom bar on phones, a sidebar on computers.
 * Not shown on set-up, refusal or friend screens. */
export function BottomNav() {
  return (
    <nav className="tabbar" aria-label="Main">
      <NavLink to="/" className="side-brand desk-only" aria-label="nWallet website">
        <LogoLockup />
      </NavLink>
      {TABS.map((t) => (
        <NavLink
          key={t.to}
          to={t.to}
          end
          className={({ isActive }) => `tab${isActive ? ' on' : ''}${t.desktop ? ' desk-only' : ''}`}
        >
          <Icon name={t.icon} size={22} />
          <span>{t.label}</span>
        </NavLink>
      ))}
      <div className="side-foot desk-only">
        <span className="tag">Testnet</span>
        <p>Test dollars only. Nothing here is real money.</p>
      </div>
    </nav>
  )
}

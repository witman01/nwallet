import { NavLink } from 'react-router-dom'
import { Icon, type IconName } from './Icon'

const TABS: { to: string; label: string; icon: IconName }[] = [
  { to: '/app', label: 'Home', icon: 'home' },
  { to: '/pay', label: 'Pay', icon: 'send' },
  { to: '/lock', label: 'Lock', icon: 'lock' },
  { to: '/support', label: 'Help', icon: 'support' },
]

/** Always-there navigation for the main app screens. Not shown on set-up, refusal or friend screens. */
export function BottomNav() {
  return (
    <nav className="tabbar" aria-label="Main">
      {TABS.map((t) => (
        <NavLink key={t.to} to={t.to} end className={({ isActive }) => (isActive ? 'tab on' : 'tab')}>
          <Icon name={t.icon} size={22} />
          <span>{t.label}</span>
        </NavLink>
      ))}
    </nav>
  )
}

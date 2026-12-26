import { useEffect, useState, type CSSProperties } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import { Icon, type IconName } from './Icon'
import { LogoLockup } from './Logo'

const TABS: { to: string; label: string; icon: IconName; desktop?: boolean }[] = [
  { to: '/app', label: 'Home', icon: 'home' },
  { to: '/pay', label: 'Pay', icon: 'send' },
  { to: '/lock', label: 'Lock', icon: 'lock' },
  { to: '/history', label: 'History', icon: 'clock' },
  { to: '/coach', label: 'Coach', icon: 'coach' },
  { to: '/support', label: 'Help', icon: 'support' },
]

const PHONE_TABS = TABS.filter((t) => !t.desktop)

// Each screen renders its own bar, so remember where the pill was to slide it from there.
let lastIndex = -1

/** Always-there navigation for the main app screens: a floating bar on phones, a sidebar on computers.
 * Not shown on set-up, refusal or friend screens. */
export function BottomNav() {
  const { pathname } = useLocation()
  const index = PHONE_TABS.findIndex((t) => t.to === pathname)
  const [pill, setPill] = useState(lastIndex >= 0 ? lastIndex : index)
  const away = useHideOnScroll()

  useEffect(() => {
    const frame = requestAnimationFrame(() => setPill(index))
    lastIndex = index
    return () => cancelAnimationFrame(frame)
  }, [index])

  return (
    <nav className={`tabbar${away ? ' away' : ''}`} aria-label="Main">
      <NavLink to="/" className="side-brand desk-only" aria-label="n.wallet website">
        <LogoLockup />
      </NavLink>
      {pill >= 0 && <span className="tab-pill" aria-hidden="true" style={{ '--i': pill } as CSSProperties} />}
      {TABS.map((t) => (
        <NavLink
          key={t.to}
          to={t.to}
          end
          className={({ isActive }) => `tab${isActive ? ' on' : ''}${t.desktop ? ' desk-only' : ''}`}
        >
          <span className="tab-icon">
            <Icon name={t.icon} size={22} />
          </span>
          <span className="tab-label">{t.label}</span>
        </NavLink>
      ))}
      <div className="side-foot desk-only">
        <span className="tag">Testnet</span>
        <p>Test dollars only. Nothing here is real money.</p>
      </div>
    </nav>
  )
}

/** On phones, tuck the bar away while scrolling down to read, and bring it back on the way up. */
function useHideOnScroll() {
  const [away, setAway] = useState(false)
  useEffect(() => {
    let last = window.scrollY
    const onScroll = () => {
      const y = window.scrollY
      const atBottom = window.innerHeight + y >= document.documentElement.scrollHeight - 4
      if (y < 40 || atBottom || y < last - 6) setAway(false)
      else if (y > last + 6) setAway(true)
      last = y
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])
  return away
}

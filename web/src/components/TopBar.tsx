import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { LogoLockup } from './Logo'

export function Wordmark() {
  return (
    <Link to="/app" className="wordmark" aria-label="n.wallet, home">
      <LogoLockup />
    </Link>
  )
}

export function TopBar({ left }: { left?: ReactNode }) {
  return (
    <header className="topbar">
      {left ?? <Wordmark />}
      <span className="tag" title="Test money only. Nothing here is real money.">
        Testnet
      </span>
    </header>
  )
}

import { Link } from 'react-router-dom'
import { Icon } from '../components/Icon'
import { LockTheme } from '../components/LockTheme'
import { TopBar } from '../components/TopBar'

// Shown for any address that isn't a screen.
export default function NotYet() {
  return (
    <>
      <LockTheme locked={false} />
      <main className="screen">
        <TopBar />
        <section className="notice" role="status">
          <Icon name="alert" size={24} />
          <div>
            <p className="notice-title">There's nothing here</p>
            <p className="sub">This page doesn't exist.</p>
          </div>
          <Link to="/app" className="button secondary">
            Back home
          </Link>
        </section>
      </main>
    </>
  )
}

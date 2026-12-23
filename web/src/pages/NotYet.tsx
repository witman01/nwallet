import { Link } from 'react-router-dom'
import { Icon } from '../components/Icon'
import { LockTheme } from '../components/LockTheme'
import { TopBar } from '../components/TopBar'

// Placeholder for screens that come after Home and Refused are approved.
export default function NotYet() {
  return (
    <>
      <LockTheme locked={false} />
      <main className="screen">
        <TopBar />
        <section className="notice" role="status">
          <Icon name="alert" size={24} />
          <div>
            <p className="notice-title">This screen isn't built yet</p>
            <p className="sub">It comes after the home and refusal screens are approved.</p>
          </div>
          <Link to="/" className="button secondary">
            Back home
          </Link>
        </section>
      </main>
    </>
  )
}

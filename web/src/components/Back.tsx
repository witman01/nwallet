import { Link } from 'react-router-dom'
import { Icon } from './Icon'

export function Back({ to = '/app', label = 'Back' }: { to?: string; label?: string }) {
  return (
    <Link to={to} className="icon-button" aria-label={label}>
      <Icon name="back" size={22} />
    </Link>
  )
}

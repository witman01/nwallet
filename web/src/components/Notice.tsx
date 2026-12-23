import type { ReactNode } from 'react'
import { TX_URL } from '../lib/chain'
import { Icon } from './Icon'

/** Errors and successes carry an icon and words, never a colour. */
export function Notice({
  kind,
  title,
  children,
  hash,
}: {
  kind: 'error' | 'success' | 'info'
  title: string
  children?: ReactNode
  hash?: string
}) {
  return (
    <section className="notice" role={kind === 'error' ? 'alert' : 'status'}>
      <Icon name={kind === 'success' ? 'check' : 'alert'} size={24} />
      <div>
        <p className="notice-title">{title}</p>
        {children && <div className="sub">{children}</div>}
        {hash && (
          <a className="proof" href={TX_URL + hash} target="_blank" rel="noreferrer">
            See it on the network
          </a>
        )}
      </div>
    </section>
  )
}

export function Working({ label }: { label: string }) {
  return (
    <p className="working" role="status">
      <span className="spinner" aria-hidden="true" />
      {label}
    </p>
  )
}

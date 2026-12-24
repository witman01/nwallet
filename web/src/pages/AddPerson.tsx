import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Back } from '../components/Back'
import { BottomNav } from '../components/BottomNav'
import { LockTheme } from '../components/LockTheme'
import { Notice, Working } from '../components/Notice'
import { TopBar } from '../components/TopBar'
import { addSafe, randomAddress, setName } from '../lib/chain'
import { isLocked, lockOf, money, useWallet, type Payee } from '../lib/wallet'
import { PersonForm } from './Setup'

export default function AddPerson() {
  const { load } = useWallet()
  const wallet = load.kind === 'ready' ? load.wallet : null
  const locked = wallet ? isLocked(wallet) : false
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [added, setAdded] = useState<{ p: Payee & { limit?: number }; hash: string } | null>(null)

  const add = async (p: Payee & { limit?: number }) => {
    if (!wallet?.id || !p.limit) return
    setBusy(true)
    setError(null)
    try {
      const r = await addSafe(wallet.id, p.address, p.limit)
      setName(p.address, p.name)
      setAdded({ p, hash: r.hash })
    } catch (e) {
      setError(e instanceof Error ? e.message : 'That didn’t work.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <LockTheme locked={lockOf(load)} />
      <main className="screen has-tabbar">
        <TopBar left={<Back />} />
        <h1 className="question">Add someone you always pay</h1>
        {locked ? (
          <Notice kind="info" title="Your wallet is locked">
            While locked, adding someone needs your friend too, so the list can't become a way out. It opens up again
            when the lock ends.
          </Notice>
        ) : added ? (
          <>
            <Notice kind="success" title={`${added.p.name} is on your list`} hash={added.hash}>
              While locked, they can get up to {money(added.p.limit ?? 0)} a week.
            </Notice>
            <div className="bottom">
              <Link to="/app" className="button primary">
                Done
              </Link>
            </div>
          </>
        ) : busy ? (
          <Working label="Saving…" />
        ) : (
          <>
            {error && (
              <Notice kind="error" title="Not added">
                {error}
              </Notice>
            )}
            <PersonForm
              withLimit
              submitLabel="Add to list"
              onAdd={add}
              example={() => ({ name: 'Landlord', address: randomAddress(), limit: 300 })}
            />
          </>
        )}
      </main>
      <BottomNav />
    </>
  )
}

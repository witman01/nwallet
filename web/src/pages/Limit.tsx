import { useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Back } from '../components/Back'
import { BottomNav } from '../components/BottomNav'
import { Icon } from '../components/Icon'
import { LockTheme } from '../components/LockTheme'
import { Notice, Working } from '../components/Notice'
import { TopBar } from '../components/TopBar'
import { setLimit } from '../lib/chain'
import { isLocked, lockOf, money, useWallet } from '../lib/wallet'

// Change one person's weekly limit. While locked it can only go down; the contract enforces that too.

export default function Limit() {
  const [params] = useSearchParams()
  const { load } = useWallet()
  const wallet = load.kind === 'ready' ? load.wallet : null
  const person = wallet?.safe.find((p) => p.address === params.get('to'))
  const locked = wallet ? isLocked(wallet) : false
  const [value, setValue] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState<{ hash: string; limit: number } | null>(null)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!wallet?.id || !person) return
    const n = Math.round(Number(value) * 100) / 100
    if (!(n > 0)) return setError('Enter a weekly limit above zero.')
    if (locked && n > person.limit) {
      return setError(`While locked, the limit can go down but never up. It's ${money(person.limit)} now.`)
    }
    setBusy(true)
    setError(null)
    try {
      const r = await setLimit(wallet.id, person.address, n)
      setDone({ hash: r.hash, limit: n })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'That didn’t work. The limit is unchanged.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <LockTheme locked={lockOf(load)} />
      <main className="screen has-tabbar">
        <TopBar left={<Back />} />
        {load.kind === 'loading' && <Working label="Loading…" />}
        {load.kind === 'ready' && !person && (
          <Notice kind="error" title="We couldn't find that person">
            They may have been taken off your list.
          </Notice>
        )}
        {person && done && (
          <>
            <h1 className="question">Saved.</h1>
            <Notice kind="success" title={`${person.name}: up to ${money(done.limit)} a week`} hash={done.hash} />
            <div className="bottom">
              <Link to="/app" className="button primary">
                Done
              </Link>
            </div>
          </>
        )}
        {person && !done && (
          <form className="form" onSubmit={submit} noValidate>
            <h1 className="question">{locked ? 'Lower' : 'Change'} the weekly limit</h1>
            <p className="sub">
              {person.name} can get up to <strong>{money(person.limit)}</strong> a week while you're locked.
              {locked && ' While locked, you can lower this but never raise it.'}
            </p>
            <label>
              <span>New weekly limit</span>
              <span className="money-input">
                <span aria-hidden="true">$</span>
                <input
                  value={value}
                  onChange={(e) => setValue(e.target.value.replace(/[^0-9.]/g, ''))}
                  inputMode="decimal"
                  placeholder={String(person.limit)}
                  autoComplete="off"
                  aria-invalid={Boolean(error)}
                />
              </span>
            </label>
            {error && (
              <p className="field-error" role="alert">
                <Icon name="alert" size={18} />
                {error}
              </p>
            )}
            <div className="bottom">
              {busy ? (
                <Working label="Saving…" />
              ) : (
                <button type="submit" className="button primary" disabled={!wallet?.id}>
                  Save limit
                </button>
              )}
            </div>
          </form>
        )}
      </main>
      <BottomNav />
    </>
  )
}

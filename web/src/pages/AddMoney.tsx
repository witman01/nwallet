import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Back } from '../components/Back'
import { BottomNav } from '../components/BottomNav'
import { Icon } from '../components/Icon'
import { LockTheme } from '../components/LockTheme'
import { Notice, Working } from '../components/Notice'
import { TopBar } from '../components/TopBar'
import { addMoney } from '../lib/chain'
import { lockOf, useWallet } from '../lib/wallet'

export default function AddMoney() {
  const { load } = useWallet()
  const wallet = load.kind === 'ready' ? load.wallet : null
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [hash, setHash] = useState<string | null>(null)

  const add = async () => {
    if (!wallet?.id) return
    setBusy(true)
    setError(null)
    try {
      setHash((await addMoney(wallet.id)).hash)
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
        <h1 className="question">Add money</h1>
        <p className="sub">
          This is a test. Each tap adds 500 test dollars, which have no value. Anyone can add money, even while the
          wallet is locked. Taking it out is what the lock controls.
        </p>
        {load.kind === 'error' && (
          <Notice kind="error" title="We couldn't read your wallet">
            {load.message}
          </Notice>
        )}
        {error && (
          <Notice kind="error" title="Nothing added">
            {error}
          </Notice>
        )}
        {hash && (
          <Notice kind="success" title="500 test dollars added" hash={hash}>
            Your balance updates on the home screen.
          </Notice>
        )}
        <div className="bottom">
          {busy ? (
            <Working label="Adding…" />
          ) : hash ? (
            <Link to="/app" className="button primary">
              Done
            </Link>
          ) : (
            <button type="button" className="button primary" onClick={add} disabled={!wallet?.id}>
              <Icon name="plus" />
              Add 500 test dollars
            </button>
          )}
        </div>
      </main>
      <BottomNav />
    </>
  )
}

import { Activity } from '../components/Activity'
import { BottomNav } from '../components/BottomNav'
import { LockTheme } from '../components/LockTheme'
import { TopBar } from '../components/TopBar'
import { lockOf, useWallet } from '../lib/wallet'

/** Everything the wallet did, newest first: payments, locks, requests, changes to the list. */
export default function History() {
  const { load, example } = useWallet()
  const wallet = load.kind === 'ready' ? load.wallet : null
  return (
    <>
      <LockTheme locked={lockOf(load)} />
      <main className="screen has-tabbar home history">
        <TopBar />
        <h1 className="question">History</h1>
        <p className="sub">Read from the Stellar network, so nobody can edit it. Not even us.</p>
        {wallet && <Activity wallet={example ? undefined : wallet.id} full />}
      </main>
      <BottomNav />
    </>
  )
}

import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Back } from '../components/Back'
import { BottomNav } from '../components/BottomNav'
import { Avatar } from '../components/Avatar'
import { Icon } from '../components/Icon'
import { LockTheme } from '../components/LockTheme'
import { Notice, Working } from '../components/Notice'
import { TopBar } from '../components/TopBar'
import { ContractError, isAddress, pay, toUnits } from '../lib/chain'
import { isLocked, lockOf, money, shortAddress, useWallet } from '../lib/wallet'

export default function Pay() {
  const navigate = useNavigate()
  const { load } = useWallet()
  const wallet = load.kind === 'ready' ? load.wallet : null

  const [to, setTo] = useState('')
  const [amount, setAmount] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState<{ hash: string; to: string; amount: number } | null>(null)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const n = Number(amount)
    if (!isAddress(to)) return setError("That address doesn't look right. It starts with G and has 56 characters.")
    if (!(n > 0)) return setError('Enter an amount above zero.')
    if (wallet && n > wallet.balance) return setError(`You have ${money(wallet.balance)}.`)
    if (!wallet?.id) return
    setBusy(true)
    setError(null)
    try {
      const r = await pay(wallet.id, to.trim(), toUnits(n))
      setDone({ hash: r.hash, to: to.trim(), amount: n })
    } catch (err) {
      // Not on the list (2) or over the weekly limit (11): the calm refusal screen, not an error.
      if (err instanceof ContractError && (err.code === 2 || err.code === 11)) {
        const reason = err.code === 11 ? '&reason=limit' : ''
        navigate(`/refused?to=${encodeURIComponent(to.trim())}&amount=${n}${reason}`)
        return
      }
      setError(err instanceof Error ? err.message : 'That didn’t work. Nothing was sent.')
    } finally {
      setBusy(false)
    }
  }

  const nameOf = (a: string) => wallet?.safe.find((p) => p.address === a)?.name
  const locked = wallet ? isLocked(wallet) : false

  return (
    <>
      <LockTheme locked={lockOf(load)} />
      <main className="screen has-tabbar">
        <aside className="page-aside" aria-label="About paying">
          <p className="notice-title">How paying works</p>
          <ul>
            <li>When your wallet is open, you can pay any Stellar address.</li>
            <li>When it is locked, the network checks your list before anything moves.</li>
            <li>Each person on your list can get up to their weekly limit while you're locked.</li>
            <li>If the person isn't on your list, nothing is sent. You can ask your friend instead.</li>
          </ul>
        </aside>

        <TopBar left={<Back />} />

        {done ? (
          <>
            <h1 className="question">Sent.</h1>
            <Notice
              kind="success"
              title={`${money(done.amount)} to ${nameOf(done.to) ?? shortAddress(done.to)}`}
              hash={done.hash}
            >
              It arrives in a few seconds.
            </Notice>
            <div className="bottom">
              <Link
                to={`/receipt?tx=${done.hash}${nameOf(done.to) ? `&to=${encodeURIComponent(nameOf(done.to)!)}` : ''}`}
                className="button secondary"
              >
                <Icon name="send" />
                Send a receipt
              </Link>
              <Link to="/app" className="button primary">
                Done
              </Link>
            </div>
          </>
        ) : (
          <form className="form" onSubmit={submit} noValidate>
            <h1 className="question">Pay</h1>
            {load.kind === 'error' && (
              <Notice kind="error" title="We couldn't read your wallet">
                {load.message}
              </Notice>
            )}

            {wallet && wallet.safe.length > 0 && (
              <fieldset className="payees">
                <legend className="label">From your list</legend>
                {wallet.safe.map((p) => (
                  <button
                    type="button"
                    key={p.address}
                    className={`payee ${to === p.address ? 'on' : ''}`}
                    aria-pressed={to === p.address}
                    onClick={() => setTo(p.address)}
                  >
                    <Avatar name={p.name} size={36} />
                    <span className="name">
                      {p.name}
                      <small>
                        {locked
                          ? `${money(Math.max(0, p.limit - p.spent))} left this week`
                          : `Up to ${money(p.limit)} a week when locked`}
                      </small>
                    </span>
                    <span className="addr">{shortAddress(p.address)}</span>
                  </button>
                ))}
              </fieldset>
            )}

            <label>
              <span>{wallet?.safe.length ? 'Or someone else' : 'To'}</span>
              <input
                value={to}
                onChange={(e) => setTo(e.target.value)}
                placeholder="Stellar address, G…"
                spellCheck={false}
                autoComplete="off"
              />
            </label>
            <label>
              <span>Amount in dollars</span>
              <input
                value={amount}
                onChange={(e) => setAmount(e.target.value.replace(/[^0-9.]/g, ''))}
                inputMode="decimal"
                placeholder="0.00"
                className="amount-input"
              />
            </label>
            {wallet && <p className="hint">You have {money(wallet.balance)}.</p>}

            {error && (
              <p className="field-error" role="alert">
                <Icon name="alert" size={18} />
                {error}
              </p>
            )}

            <div className="bottom">
              {busy ? (
                <Working label="Sending…" />
              ) : (
                <button type="submit" className="button primary" disabled={!wallet?.id}>
                  <Icon name="send" />
                  Pay {Number(amount) > 0 ? money(Number(amount)) : ''}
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

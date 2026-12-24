import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { Back } from '../components/Back'
import { Icon } from '../components/Icon'
import { LockTheme } from '../components/LockTheme'
import { Notice, Working } from '../components/Notice'
import { TopBar } from '../components/TopBar'
import { createWallet, isAddress, newFriendKey, randomAddress, walletId } from '../lib/chain'
import { money, shortAddress, type Payee } from '../lib/wallet'

export type ListedPayee = Payee & { limit: number }

type Step = 'list' | 'friend' | 'create'

const PROGRESS = ['Making your test account', 'Creating your wallet', 'Saving your list', 'Adding 500 test dollars']

export default function Setup() {
  const navigate = useNavigate()
  const [step, setStep] = useState<Step>('list')
  const [safe, setSafe] = useState<ListedPayee[]>([])
  const [friend, setFriend] = useState<Payee | null>(null)
  const [progress, setProgress] = useState(0)
  const [error, setError] = useState<string | null>(null)

  const create = async (f: Payee) => {
    setStep('create')
    setError(null)
    try {
      await createWallet(f.address, safe, f.name, setProgress)
      navigate('/app')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong. Nothing was lost.')
    }
  }

  if (walletId() && step !== 'create') {
    return (
      <Shell back="/app">
        <Notice kind="info" title="You already have a wallet on this device">
          Open it from the home screen.
        </Notice>
      </Shell>
    )
  }

  return (
    <Shell back={step === 'friend' ? undefined : '/app'} onBack={step === 'friend' ? () => setStep('list') : undefined}>
      <p className="eyebrow">Step {step === 'list' ? 1 : step === 'friend' ? 2 : 3} of 3</p>

      {step === 'list' && (
        <>
          <h1 className="question">Who do you always pay?</h1>
          <p className="sub">
            These people stay allowed while your wallet is locked, each up to a weekly limit you choose now. You can add
            more later.
          </p>
          <PersonForm
            withLimit
            submitLabel="Add to list"
            onAdd={(p) =>
              setSafe((s) => (s.some((x) => x.address === p.address) ? s : [...s, { ...p, limit: p.limit ?? 0 }]))
            }
            example={() => ({
              name: ['Landlord', 'School fees', 'Mum'][safe.length % 3],
              address: randomAddress(),
              limit: [300, 150, 100][safe.length % 3],
            })}
          />
          {safe.length > 0 && (
            <ul className="plain-list" aria-label="Your list">
              {safe.map((p) => (
                <li key={p.address}>
                  <Icon name="person" />
                  <span className="name">
                    {p.name}
                    <small>Up to {money(p.limit)} a week</small>
                  </span>
                  <span className="addr">{shortAddress(p.address)}</span>
                  <button
                    type="button"
                    className="icon-button small"
                    aria-label={`Remove ${p.name}`}
                    onClick={() => setSafe((s) => s.filter((x) => x.address !== p.address))}
                  >
                    <Icon name="close" size={18} />
                  </button>
                </li>
              ))}
            </ul>
          )}
          <div className="bottom">
            <button type="button" className="button primary" onClick={() => setStep('friend')}>
              {safe.length ? 'Next' : 'Skip for now'}
            </button>
          </div>
        </>
      )}

      {step === 'friend' && (
        <>
          <h1 className="question">Who's your friend?</h1>
          <p className="sub">
            Someone you trust. While you're locked, they can approve one payment at a time. They never hold your money.
          </p>
          {friend ? (
            <ul className="plain-list">
              <li>
                <Icon name="friend" />
                <span className="name">{friend.name}</span>
                <span className="addr">{shortAddress(friend.address)}</span>
                <button
                  type="button"
                  className="icon-button small"
                  aria-label="Change friend"
                  onClick={() => setFriend(null)}
                >
                  <Icon name="close" size={18} />
                </button>
              </li>
            </ul>
          ) : (
            <>
              <PersonForm submitLabel="Choose this friend" onAdd={setFriend} />
              <button
                type="button"
                className="button quiet"
                onClick={() => setFriend({ name: 'Test friend', address: newFriendKey().publicKey() })}
              >
                <Icon name="friend" />
                Use a test friend on this device
              </button>
              <p className="hint center">
                Your friend gets their address from “I'm someone's friend” on the first screen.
              </p>
            </>
          )}
          <div className="bottom">
            <button
              type="button"
              className="button primary"
              disabled={!friend}
              onClick={() => friend && create(friend)}
            >
              Create my wallet
            </button>
          </div>
        </>
      )}

      {step === 'create' && (
        <>
          <h1 className="question">Setting up your wallet</h1>
          <ol className="progress" aria-label="Progress">
            {PROGRESS.map((label, i) => (
              <li key={label} className={i < progress ? 'done' : i === progress ? 'now' : ''}>
                {i < progress ? (
                  <Icon name="check" />
                ) : i === progress && !error ? (
                  <span className="spinner" aria-hidden="true" />
                ) : (
                  <span className="dot" aria-hidden="true" />
                )}
                {label}
              </li>
            ))}
          </ol>
          {!error && <Working label="This takes about half a minute." />}
          {error && (
            <>
              <Notice kind="error" title="That didn't work">
                {error}
              </Notice>
              <div className="bottom">
                <button type="button" className="button primary" onClick={() => friend && create(friend)}>
                  <Icon name="refresh" />
                  Try again
                </button>
              </div>
            </>
          )}
        </>
      )}
    </Shell>
  )
}

function Shell({ children, back, onBack }: { children: React.ReactNode; back?: string; onBack?: () => void }) {
  return (
    <>
      <LockTheme locked={false} />
      <main className="screen">
        <TopBar
          left={
            onBack ? (
              <button type="button" className="icon-button" aria-label="Back" onClick={onBack}>
                <Icon name="back" size={22} />
              </button>
            ) : (
              <Back to={back} />
            )
          }
        />
        {children}
      </main>
    </>
  )
}

export function PersonForm({
  submitLabel,
  onAdd,
  example,
  withLimit = false,
}: {
  submitLabel: string
  onAdd: (p: Payee & { limit?: number }) => void
  example?: () => Payee & { limit?: number }
  /** Ask for a weekly limit too (for the always-allowed list). */
  withLimit?: boolean
}) {
  const [name, setName] = useState('')
  const [address, setAddress] = useState('')
  const [limit, setLimit] = useState('')
  const [error, setError] = useState<string | null>(null)

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return setError('Add a name so you know who this is.')
    if (!isAddress(address)) return setError("That address doesn't look right. It starts with G and has 56 characters.")
    const weekly = Number(limit)
    if (withLimit && !(weekly > 0))
      return setError('Set a weekly limit above zero, like what you pay them in a normal week.')
    onAdd({
      name: name.trim(),
      address: address.trim(),
      ...(withLimit ? { limit: Math.round(weekly * 100) / 100 } : {}),
    })
    setName('')
    setAddress('')
    setLimit('')
    setError(null)
  }

  return (
    <form className="form" onSubmit={submit} noValidate>
      <label>
        <span>Name</span>
        <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" placeholder="Landlord" />
      </label>
      <label>
        <span>Stellar address</span>
        <input
          value={address}
          onChange={(e) => setAddress(e.target.value)}
          autoComplete="off"
          spellCheck={false}
          placeholder="G…"
          aria-invalid={Boolean(error)}
          aria-describedby={error ? 'person-error' : undefined}
        />
      </label>
      {withLimit && (
        <label>
          <span>Weekly limit while locked</span>
          <span className="money-input">
            <span aria-hidden="true">$</span>
            <input
              value={limit}
              onChange={(e) => setLimit(e.target.value.replace(/[^0-9.]/g, ''))}
              inputMode="decimal"
              autoComplete="off"
              placeholder="300"
              aria-describedby="limit-hint"
            />
          </span>
          <small id="limit-hint" className="hint">
            The most they can get in one week while you're locked. You can lower it during a lock, never raise it.
          </small>
        </label>
      )}
      {error && (
        <p className="field-error" id="person-error" role="alert">
          <Icon name="alert" size={18} />
          {error}
        </p>
      )}
      <button type="submit" className="button secondary">
        <Icon name="plus" />
        {submitLabel}
      </button>
      {example && (
        <button
          type="button"
          className="text-link center"
          onClick={() => {
            const p = example()
            setName(p.name)
            setAddress(p.address)
            if (p.limit) setLimit(String(p.limit))
            setError(null)
          }}
        >
          Fill in an example person
        </button>
      )}
    </form>
  )
}

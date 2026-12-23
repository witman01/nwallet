import { useEffect, useRef, useState, type ReactNode } from 'react'

const HOLD_MS = 1500

/** A button that only fires after being held down. Works with touch, mouse, Space and Enter. */
export function HoldButton({
  onConfirm,
  children,
  disabled,
}: {
  onConfirm: () => void
  children: ReactNode
  disabled?: boolean
}) {
  const [holding, setHolding] = useState(false)
  const timer = useRef<number | undefined>(undefined)

  const start = () => {
    if (disabled || timer.current) return
    setHolding(true)
    timer.current = window.setTimeout(() => {
      timer.current = undefined
      setHolding(false)
      onConfirm()
    }, HOLD_MS)
  }
  const stop = () => {
    window.clearTimeout(timer.current)
    timer.current = undefined
    setHolding(false)
  }
  useEffect(() => () => window.clearTimeout(timer.current), [])

  return (
    <button
      type="button"
      className={`button primary hold ${holding ? 'holding' : ''}`}
      disabled={disabled}
      onPointerDown={start}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
      onKeyDown={(e) => {
        if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
          e.preventDefault()
          start()
        }
      }}
      onKeyUp={(e) => {
        if (e.key === ' ' || e.key === 'Enter') stop()
      }}
      onContextMenu={(e) => e.preventDefault()}
      aria-describedby="hold-help"
    >
      <span className="hold-bar" aria-hidden="true" style={{ animationDuration: `${HOLD_MS}ms` }} />
      <span className="hold-label">{holding ? 'Keep holding…' : children}</span>
    </button>
  )
}

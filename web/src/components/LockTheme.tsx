import { useEffect, useRef, useState } from 'react'

// The colours show the lock: white when open, black when locked.
// When the lock starts, black rises from the bottom (600ms); when it ends, it drains away.

function apply(locked: boolean) {
  document.documentElement.dataset.theme = locked ? 'locked' : 'open'
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', locked ? '#000000' : '#FFFFFF')
}

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** `locked` is null while the wallet is still loading: the colours stay as they are. */
export function LockTheme({ locked }: { locked: boolean | null }) {
  const shown = useRef<boolean | null>(null)
  const [fill, setFill] = useState<'rise' | 'drain' | null>(null)

  useEffect(() => {
    if (locked === null) return
    const current = document.documentElement.dataset.theme
    const before = shown.current ?? (current === undefined ? null : current === 'locked')
    shown.current = locked
    // First paint, no change, or reduced motion: switch colours with no animation.
    if (before === null || before === locked || reducedMotion()) {
      apply(locked)
      setFill(null)
      return
    }
    if (locked) {
      setFill('rise')
    } else {
      apply(false)
      setFill('drain')
    }
  }, [locked])

  if (!fill) return null
  return (
    <div
      className={`lock-fill ${fill}`}
      aria-hidden="true"
      onAnimationEnd={() => {
        if (fill === 'rise') apply(true)
        setFill(null)
      }}
    />
  )
}

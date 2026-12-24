import { useEffect, useState } from 'react'

// "The wallet that says no when you can't." A hand-drawn line draws itself under "says no",
// and the last line slides through the moments people slip: when you can't, at 2 a.m., ...

const MOMENTS = ["when you can't.", 'at 2 a.m.', 'after a loss.', 'on payday.']
const HOLD_MS = 2600

const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

export function Headline() {
  const [i, setI] = useState(0)
  const [prev, setPrev] = useState<number | null>(null)

  useEffect(() => {
    if (reduced()) return
    const t = window.setTimeout(
      () => {
        setPrev(i)
        setI((i + 1) % MOMENTS.length)
      },
      i === 0 ? HOLD_MS + 1400 : HOLD_MS,
    )
    return () => window.clearTimeout(t)
  }, [i])

  return (
    <h1 className="headline" aria-label="The wallet that says no when you can't.">
      <span aria-hidden="true">
        The wallet that{' '}
        <span className="scribble">
          says no
          <svg viewBox="0 0 300 24" preserveAspectRatio="none" focusable="false">
            <path d="M4 15 C 40 5, 70 22, 108 12 S 170 4, 204 14 S 262 21, 296 8" pathLength="1" />
          </svg>
        </span>
        <span className="moments">
          {prev !== null && (
            <span key={`out${prev}-${i}`} className="moment out">
              {MOMENTS[prev]}
            </span>
          )}
          <span key={`in${i}`} className={`moment ${prev !== null ? 'in' : ''}`}>
            {MOMENTS[i]}
          </span>
        </span>
      </span>
    </h1>
  )
}

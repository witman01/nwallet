import { useEffect, useState } from 'react'
import { LogoMark } from './Logo'

// Opening screen for the website: the logo and name on black, then the black lifts away.
// Shown once per page load, not again when moving around inside the site.

let shown = false
const themeColor = (c: string) => document.querySelector('meta[name="theme-color"]')?.setAttribute('content', c)
const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

export function Splash() {
  const [stage, setStage] = useState<'in' | 'out' | 'gone'>(() => (shown ? 'gone' : 'in'))

  useEffect(() => {
    if (stage === 'gone') return
    shown = true
    const html = document.documentElement
    html.style.overflow = 'hidden'
    html.classList.remove('booting')
    themeColor('#000000')
    const fast = reduced()
    const out = window.setTimeout(() => setStage('out'), fast ? 600 : 1500)
    const gone = window.setTimeout(() => setStage('gone'), fast ? 800 : 2200)
    return () => {
      window.clearTimeout(out)
      window.clearTimeout(gone)
    }
    // run once, on the first load
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (stage === 'out') themeColor('#FFFFFF')
    if (stage === 'gone') document.documentElement.style.overflow = ''
  }, [stage])

  if (stage === 'gone') return null
  return (
    <div className={`splash ${stage}`} aria-hidden="true">
      <div className="splash-brand">
        <span className="splash-mark">
          <LogoMark size={56} />
        </span>
        <span className="splash-name">n.wallet</span>
      </div>
      <p className="splash-tag">The wallet that says no when you can't.</p>
    </div>
  )
}

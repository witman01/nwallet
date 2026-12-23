import { useId } from 'react'

// The nWallet mark: half white, half black, like the app when it locks.
// From 1 December to 6 January it wears a red and white Christmas cap, as a seasonal greeting.

export const isChristmas = (d = new Date()) => d.getMonth() === 11 || (d.getMonth() === 0 && d.getDate() <= 6)

export function LogoMark({ size = 28, christmas = isChristmas() }: { size?: number; christmas?: boolean }) {
  const id = useId().replace(/:/g, '')
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 512 512"
      overflow="visible"
      aria-hidden="true"
      focusable="false"
      className="logo-mark"
    >
      <defs>
        <clipPath id={`${id}sq`}>
          <rect x="6" y="6" width="500" height="500" rx="112" />
        </clipPath>
        <clipPath id={`${id}top`}>
          <rect width="512" height="286" />
        </clipPath>
        <clipPath id={`${id}bot`}>
          <rect y="286" width="512" height="226" />
        </clipPath>
      </defs>
      <g clipPath={`url(#${id}sq)`}>
        <rect width="512" height="512" fill="#fff" />
        <rect y="286" width="512" height="226" fill="#000" />
      </g>
      <Letter fill="#000" clip={`url(#${id}top)`} />
      <Letter fill="#fff" clip={`url(#${id}bot)`} />
      <rect x="6" y="6" width="500" height="500" rx="112" fill="none" stroke="currentColor" strokeWidth="28" />
      {christmas && <ChristmasCap />}
    </svg>
  )
}

function Letter({ fill, clip }: { fill: string; clip: string }) {
  return (
    <text
      x="256"
      y="372"
      textAnchor="middle"
      fontFamily="'Inter Variable', Inter, Helvetica, Arial, sans-serif"
      fontWeight="800"
      fontSize="360"
      letterSpacing="-12"
      fill={fill}
      clipPath={clip}
    >
      n
    </text>
  )
}

/** A Santa cap in red and white, perched on the top-right corner. */
export function ChristmasCap() {
  return (
    <g transform="translate(250 -196) rotate(16)">
      {/* body */}
      <path d="M18 196 C40 110 92 46 214 22 C178 84 176 140 202 196 Z" fill="#D7263D" />
      {/* shadow fold */}
      <path d="M128 196 C140 120 170 70 214 22 C178 84 176 140 202 196 Z" fill="#A8182B" />
      {/* fur band */}
      <rect x="-6" y="170" width="236" height="64" rx="32" fill="#fff" stroke="#D9D9D9" strokeWidth="6" />
      {[16, 52, 88, 124, 160, 196].map((x) => (
        <circle key={x} cx={x} cy="176" r="15" fill="#fff" />
      ))}
      {/* pom-pom */}
      <circle cx="218" cy="22" r="36" fill="#fff" stroke="#D9D9D9" strokeWidth="6" />
      <circle cx="206" cy="12" r="12" fill="#F2F2F2" />
    </g>
  )
}

/** The mark and the name together, for headers. */
export function LogoLockup() {
  return (
    <>
      <LogoMark />
      <span>nWallet</span>
    </>
  )
}

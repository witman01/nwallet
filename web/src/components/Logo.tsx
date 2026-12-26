import { useId } from 'react'

// The n.wallet mark: half white, half black, like the app when it locks.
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
      fontFamily="'Geist Variable', Helvetica, Arial, sans-serif"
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

/** A classic Santa cap in red and white, sitting big on top of the mark. */
export function ChristmasCap() {
  return (
    <g transform="translate(40 -400) rotate(10) scale(2.05)">
      {/* the hat, flopping to the right */}
      <path
        d="M26 152 C30 92 70 30 150 18 C214 8 262 40 270 112 C254 88 230 82 214 98 C200 112 206 136 216 152 Z"
        fill="#D42027"
      />
      <path
        d="M150 18 C214 8 262 40 270 112 C254 88 230 82 214 98 C200 112 206 136 216 152 L176 152 C170 110 176 60 150 18 Z"
        fill="#A3151B"
      />
      <path d="M58 132 C66 92 92 58 132 42" fill="none" stroke="#E8505A" strokeWidth="9" strokeLinecap="round" />
      {/* fluffy band */}
      <rect x="4" y="140" width="232" height="58" rx="29" fill="#fff" stroke="#DADADA" strokeWidth="5" />
      {[18, 42, 66, 90, 114, 138, 162, 186, 210, 234].map((x) => (
        <circle key={x} cx={x} cy="196" r="13" fill="#fff" />
      ))}
      <path d="M14 186 C60 196 180 196 226 186" fill="none" stroke="#EDEDED" strokeWidth="6" strokeLinecap="round" />
      {/* pom-pom */}
      <circle cx="272" cy="118" r="30" fill="#fff" stroke="#DADADA" strokeWidth="5" />
      <circle cx="264" cy="110" r="10" fill="#F3F3F3" />
    </g>
  )
}

/** The mark and the name together, for headers. */
export function LogoLockup({ size = 32 }: { size?: number }) {
  return (
    <>
      <LogoMark size={size} />
      <span>n.wallet</span>
    </>
  )
}

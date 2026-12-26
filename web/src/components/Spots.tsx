// Small line drawings for the support page, in the same ink-and-pastel style as the avatars.

const ink = {
  stroke: '#111',
  strokeWidth: 2,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  fill: 'none',
} as const

export type SpotName = 'call' | 'walk' | 'water' | 'phone-down'

const BG: Record<SpotName, string> = {
  call: '#dedcf5',
  walk: '#d9ecdf',
  water: '#d6e6f2',
  'phone-down': '#f3dccd',
}

const spots: Record<SpotName, React.ReactNode> = {
  // a phone with a speech bubble and a heart
  call: (
    <>
      <rect x="18" y="20" width="22" height="38" rx="5" {...ink} fill="#fff" fillOpacity={1} />
      <path d="M26 52h6" {...ink} />
      <path
        d="M36 10h22a5 5 0 0 1 5 5v10a5 5 0 0 1-5 5h-12l-7 6v-6h-3a5 5 0 0 1-5-5V15a5 5 0 0 1 5-5z"
        {...ink}
        fill="#fff"
      />
      <path
        d="M47 24c-3.6-2.4-6-4.4-6-6.6a2.9 2.9 0 0 1 6-1.1 2.9 2.9 0 0 1 6 1.1c0 2.2-2.4 4.2-6 6.6z"
        fill="#e07a3f"
        stroke="#111"
        strokeWidth={1.6}
        strokeLinejoin="round"
      />
    </>
  ),
  // a sneaker on a winding path, with a little tree
  walk: (
    <>
      <path d="M8 62c10-8 22-6 30-12s12-12 26-12" {...ink} strokeDasharray="1 6" />
      <path d="M14 44l3-10 7 2c1 4 4 5 8 5h10c4 0 6 2 6 5v2H16a2 2 0 0 1-2-2z" {...ink} fill="#fff" />
      <path d="M14 49h34M22 38l2 3M26 37l2 3" {...ink} />
      <path d="M54 28V16" {...ink} />
      <circle cx="54" cy="12" r="7" fill="#9ccfa8" stroke="#111" strokeWidth={2} />
    </>
  ),
  // a glass of water and a drop
  water: (
    <>
      <path d="M20 16h26l-3.5 40a4 4 0 0 1-4 3.6H27.5a4 4 0 0 1-4-3.6z" {...ink} fill="#fff" />
      <path d="M22.6 32c4-2 7-2 10.4 0s6.4 2 10.4 0l-2 23.4a3 3 0 0 1-3 2.6H27.6a3 3 0 0 1-3-2.6z" fill="#8fc0e6" />
      <path d="M20 16h26l-3.5 40a4 4 0 0 1-4 3.6H27.5a4 4 0 0 1-4-3.6z" {...ink} />
      <path d="M54 12c3 4.4 4.6 7.4 4.6 9.6a4.6 4.6 0 0 1-9.2 0c0-2.2 1.6-5.2 4.6-9.6z" {...ink} fill="#8fc0e6" />
    </>
  ),
  // a phone lying face down, asleep
  'phone-down': (
    <>
      <path d="M8 52h48" {...ink} />
      <rect x="12" y="42" width="40" height="10" rx="4" {...ink} fill="#fff" />
      <circle cx="44" cy="47" r="1.6" fill="#111" />
      <path d="M40 14h8l-8 9h8M52 26h5l-5 6h5" {...ink} strokeWidth={1.8} />
    </>
  ),
}

export function Spot({ name, size = 64 }: { name: SpotName; size?: number }) {
  return (
    <svg
      className="spot"
      width={size}
      height={size}
      viewBox="0 0 64 64"
      aria-hidden="true"
      style={{ background: BG[name] }}
    >
      {spots[name]}
    </svg>
  )
}

/** The support page's opening picture: someone sitting out the night on a bench, under the moon. */
export function NightScene() {
  return (
    <svg
      className="night-scene"
      viewBox="0 0 360 200"
      role="img"
      aria-label="A person sitting calmly on a bench at night, under the moon"
    >
      <rect width="360" height="200" rx="28" fill="#111" />
      <circle cx="286" cy="58" r="24" fill="#f5e6b8" />
      <circle cx="298" cy="50" r="22" fill="#111" />
      <g fill="#f5e6b8">
        <circle cx="60" cy="40" r="1.8" />
        <circle cx="120" cy="26" r="1.4" />
        <circle cx="200" cy="44" r="1.8" />
        <circle cx="236" cy="20" r="1.2" />
        <circle cx="90" cy="70" r="1.2" />
        <circle cx="330" cy="104" r="1.4" />
      </g>
      <path d="M0 160c60-22 120-26 180-14s120 10 180-6v60H0z" fill="#1f1f1f" />
      {/* bench */}
      <path d="M118 150h112M128 150v22M220 150v22M122 136h104" stroke="#f5e6b8" strokeWidth={3} strokeLinecap="round" />
      {/* person */}
      <g stroke="#111" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round">
        <path d="M150 148c0-16 8-26 22-26s22 10 22 26z" fill="#dedcf5" />
        <path d="M156 148v20h12M188 148v20h-10" fill="none" stroke="#f5e6b8" />
        <ellipse cx="172" cy="104" rx="13" ry="14.5" fill="#fff" />
        <path d="M159 101c0-10 6-14 13-14s13 4 13 13c-4-3-8-5-13-5s-9 2-13 6z" fill="#111" />
        <path d="M166 106h3M175 106h3" />
        <path d="M168 112c2.4 1.4 5.6 1.4 8 0" fill="none" />
      </g>
      <text x="40" y="118" fill="#f5e6b8" fontSize="14" fontFamily="inherit" opacity="0.8">
        this too will pass
      </text>
    </svg>
  )
}

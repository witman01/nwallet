// Little line-drawn people in soft circles, for the people on your list.
// Original drawings: black ink, white faces, one pastel behind each.

export type AvatarKind = 'landlord' | 'school' | 'mum' | 'friend' | 'woman' | 'man' | 'coach'

const BG: Record<AvatarKind, string> = {
  landlord: '#e8e1d4',
  school: '#d9ecdf',
  mum: '#f3dccd',
  friend: '#dedcf5',
  woman: '#f5e6b8',
  man: '#d6e6f2',
  coach: '#cdebdc',
}

/** Picks a drawing from the person's name, so the same person always looks the same. */
export function avatarFor(name: string): AvatarKind {
  const n = name.toLowerCase()
  if (/landlord|rent|house|agent/.test(n)) return 'landlord'
  if (/school|fees|college|academy|tuition|kid|son|daughter/.test(n)) return 'school'
  if (/mum|mom|mother|mama|mummy|aunt/.test(n)) return 'mum'
  if (/friend/.test(n)) return 'friend'
  let h = 0
  for (const c of n) h = (h * 31 + c.charCodeAt(0)) | 0
  return (['woman', 'man', 'friend', 'school'] as const)[Math.abs(h) % 4]
}

const ink = { stroke: '#111', strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round' } as const

const Body = ({ shirt = '#fff' }: { shirt?: string }) => (
  <>
    <path d="M6 50c1-9.5 8-14 18-14s17 4.5 18 14" fill={shirt} {...ink} />
    <path d="M20.5 31.5v5c1.2 1.6 5.8 1.6 7 0v-5" fill="#fff" {...ink} />
  </>
)

const Face = ({ smile = true }: { smile?: boolean }) => (
  <>
    <ellipse cx="24" cy="23" rx="8.2" ry="9.4" fill="#fff" {...ink} />
    <circle cx="20.9" cy="23" r="0.95" fill="#111" />
    <circle cx="27.1" cy="23" r="0.95" fill="#111" />
    {smile && <path d="M21.8 27.6c1.3 1 3.1 1 4.4 0" fill="none" {...ink} strokeWidth={1.3} />}
  </>
)

const drawings: Record<AvatarKind, React.ReactNode> = {
  // an older man with a flat cap and a moustache
  landlord: (
    <>
      <Body />
      <path d="M17 40.5 24 46l7-5.5" fill="none" {...ink} />
      <Face smile={false} />
      <path d="M21 27.3c1.6-1 4.4-1 6 0" fill="none" {...ink} strokeWidth={2} />
      <path d="M15 19.5c0-5.5 4-8.5 9-8.5s9.5 2.5 9.5 7c-3-1.5-6-2-9.5-2s-6.5 1.2-9 3.5z" fill="#111" />
      <path d="M14.5 19.5c3-1.4 9-2 19.5-1" fill="none" {...ink} />
    </>
  ),
  // a schoolchild with a tuft of hair and backpack straps
  school: (
    <>
      <Body shirt="#fff" />
      <path d="M15.5 39v11M32.5 39v11" {...ink} />
      <Face />
      <path
        d="M16 21.5c-.6-6 3.4-9.5 8.2-9.5 4.6 0 8.6 3 8 9-1.6-2.3-4-3.6-7.3-3.8l1.3-2.5-3.4 2.4c-2.6.3-5 1.8-6.8 4.4z"
        fill="#111"
      />
    </>
  ),
  // a woman in a head-tie
  mum: (
    <>
      <Body shirt="#fff" />
      <path d="M19 38.5c2.4 2.6 7.6 2.6 10 0" fill="none" {...ink} />
      <Face />
      <path
        d="M14.3 21c-2.6-5.8 1.8-11.6 9.7-11.6 7.6 0 12.6 4.6 10.4 11.2-2.4-2.4-6.3-3.6-10.4-3.6-4 0-7.4 1.4-9.7 4z"
        fill="#e07a3f"
        {...ink}
      />
      <path d="M29 11.5c3-2.6 6.4-1.6 6.6 1.4-1.8.4-3.6 0-6.6-1.4z" fill="#e07a3f" {...ink} />
      <circle cx="15.9" cy="26.4" r="1.1" fill="#111" />
      <circle cx="32.1" cy="26.4" r="1.1" fill="#111" />
    </>
  ),
  // a friend in sunglasses and a tie
  friend: (
    <>
      <Body />
      <path d="M24 37.5 22.3 46 24 48l1.7-2z" fill="#111" />
      <Face />
      <rect x="18.2" y="21" width="5" height="3.4" rx="1.4" fill="#111" />
      <rect x="24.8" y="21" width="5" height="3.4" rx="1.4" fill="#111" />
      <path d="M23.2 22.3h1.6" {...ink} strokeWidth={1.2} />
      <path d="M15.8 20.5c0-6 3.6-9 8.2-9s8.4 3 8.2 9c-1.6-2-2.6-4-8.2-4.4-5.6.4-6.6 2.4-8.2 4.4z" fill="#111" />
    </>
  ),
  // a woman with long hair
  woman: (
    <>
      <path
        d="M14.5 34c-2-5-2.4-11 .2-16.5 2.2-4.6 6-6.5 9.3-6.5s7.2 1.9 9.3 6.5c2.6 5.5 2.2 11.5.2 16.5z"
        fill="#111"
      />
      <Body />
      <Face />
      <path d="M16 22c2.6-.6 6.8-3 8.8-6.8 1.4 3 4 5.6 7.2 6.8-.6-5.6-3.8-8.8-8-8.8s-7.4 3.2-8 8.8z" fill="#111" />
    </>
  ),
  // Kai, the coach: curly hair, a calm smile and a headset
  coach: (
    <>
      <Body shirt="#3f9a62" />
      <path d="M19.5 37.5 24 41l4.5-3.5" fill="none" {...ink} stroke="#fff" />
      <Face />
      <path
        d="M14.6 23c-2.4-2-2.2-6 .4-7.4-.4-3.4 3-5.6 5.6-4.2 1.6-2.6 5.4-2.6 7 0 2.6-1.4 6 .8 5.6 4.2 2.6 1.4 2.8 5.4.4 7.4-.6-3-2.2-5.2-4.6-6.2-2.6 1.4-6.8 1.6-9.6 0-2.4 1-4 3.2-4.8 6.2z"
        fill="#111"
      />
      <path d="M15.2 23.5c0-6 4-9.4 8.8-9.4s8.8 3.4 8.8 9.4" fill="none" {...ink} strokeWidth={1.8} />
      <rect x="13.4" y="21.5" width="3.4" height="6" rx="1.6" fill="#111" />
      <rect x="31.2" y="21.5" width="3.4" height="6" rx="1.6" fill="#111" />
      <path d="M15.6 27.4c.4 3 2.6 4.6 5.4 4.6" fill="none" {...ink} strokeWidth={1.3} />
      <circle cx="21.4" cy="32" r="1.2" fill="#111" />
    </>
  ),
  // a man with glasses
  man: (
    <>
      <Body />
      <path d="M19.5 37.5 24 41l4.5-3.5" fill="none" {...ink} />
      <Face />
      <circle cx="20.9" cy="23" r="2.8" fill="none" {...ink} strokeWidth={1.3} />
      <circle cx="27.1" cy="23" r="2.8" fill="none" {...ink} strokeWidth={1.3} />
      <path d="M23.7 23h.6" {...ink} strokeWidth={1.3} />
      <path
        d="M15.8 21c-.4-6.2 3.6-9.4 8.2-9.4 4.8 0 8.6 3 8.2 9.4-2.2-1.6-4-4.6-6-5.2-3 2.2-6.6 3.8-10.4 5.2z"
        fill="#111"
      />
    </>
  ),
}

export function Avatar({
  name,
  kind,
  size = 44,
  className = '',
}: {
  name?: string
  kind?: AvatarKind
  size?: number
  className?: string
}) {
  const k = kind ?? avatarFor(name ?? '')
  return (
    <svg
      className={`avatar ${className}`}
      width={size}
      height={size}
      viewBox="0 0 48 48"
      aria-hidden="true"
      style={{ background: BG[k] }}
    >
      <defs>
        <clipPath id={`av-${k}`}>
          <circle cx="24" cy="24" r="24" />
        </clipPath>
      </defs>
      <g clipPath={`url(#av-${k})`}>
        <g transform="translate(24 26.5) scale(1.22) translate(-24 -24)">{drawings[k]}</g>
      </g>
    </svg>
  )
}

/** Overlapping avatars, like a little crowd. */
export function AvatarStack({ kinds, size = 40 }: { kinds: AvatarKind[]; size?: number }) {
  return (
    <span className="avatar-stack" aria-hidden="true">
      {kinds.map((k, i) => (
        <Avatar key={k + i} kind={k} size={size} />
      ))}
    </span>
  )
}

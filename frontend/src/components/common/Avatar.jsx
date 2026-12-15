import { useId, useState } from 'react'

/*
  Profile picture.
  - If `src` is given (an uploaded photo), it is shown, falling back on error.
  - Otherwise a soft gradient image is generated from `seed` (use the email).
    The same seed always produces the same picture, and nothing leaves the
    browser: no third-party avatar service is called.
*/

const PALETTES = [
  ['#0C2A4D', '#38BDF8', '#A5B4FC'],
  ['#2E1065', '#A78BFA', '#F0ABFC'],
  ['#052E2B', '#2DD4BF', '#BEF264'],
  ['#431407', '#FB923C', '#FDE68A'],
  ['#4A0D2B', '#F472B6', '#FDA4AF'],
  ['#0F2A3D', '#22D3EE', '#86EFAC'],
  ['#1E1B4B', '#818CF8', '#7DD3FC'],
  ['#3B1D0A', '#F59E0B', '#FB7185'],
  ['#0B2E1F', '#4ADE80', '#67E8F9'],
  ['#2A1033', '#E879F9', '#93C5FD'],
]

/* FNV-1a: small, fast, well-distributed string hash */
function hash(str) {
  let h = 0x811c9dc5
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return h >>> 0
}

/* Deterministic pseudo-random stream seeded from the hash (mulberry32) */
function rng(seed) {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function GeneratedAvatar({ seed }) {
  const filterId = `av${useId().replace(/[^a-zA-Z0-9]/g, '')}`
  const h = hash(seed || '?')
  const rand = rng(h)
  const [base, c1, c2] = PALETTES[h % PALETTES.length]
  const between = (min, max) => min + rand() * (max - min)

  const blobs = [
    { fill: c1, cx: between(8, 40), cy: between(8, 40), rx: between(26, 38), ry: between(18, 30), r: between(0, 180), o: 0.95 },
    { fill: c2, cx: between(40, 72), cy: between(40, 72), rx: between(24, 36), ry: between(16, 28), r: between(0, 180), o: 0.85 },
    { fill: c1, cx: between(45, 75), cy: between(5, 30), rx: between(12, 20), ry: between(10, 16), r: between(0, 180), o: 0.5 },
  ]

  return (
    <svg viewBox="0 0 80 80" aria-hidden="true" focusable="false">
      <defs>
        <filter id={filterId} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="9" />
        </filter>
      </defs>
      <rect width="80" height="80" fill={base} />
      <g filter={`url(#${filterId})`}>
        {blobs.map((b, i) => (
          <ellipse
            key={i}
            cx={b.cx}
            cy={b.cy}
            rx={b.rx}
            ry={b.ry}
            fill={b.fill}
            opacity={b.o}
            transform={`rotate(${b.r} ${b.cx} ${b.cy})`}
          />
        ))}
      </g>
    </svg>
  )
}

export default function Avatar({ seed, src, name, size = 32, className = '', dimmed = false }) {
  const [broken, setBroken] = useState(false)
  const showPhoto = src && !broken

  return (
    <span
      className={`ui-avatar ${className}`}
      style={{ width: size, height: size, opacity: dimmed ? 0.5 : undefined }}
      role={name ? 'img' : undefined}
      aria-label={name ? `${name}'s profile picture` : undefined}
      aria-hidden={name ? undefined : true}
    >
      {showPhoto
        ? <img src={src} alt="" onError={() => setBroken(true)} />
        : <GeneratedAvatar seed={seed} />}
    </span>
  )
}

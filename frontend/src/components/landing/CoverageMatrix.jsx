import { useEffect, useRef, useState } from 'react'
import { COVERAGE, TOOLS } from './coverageData'

/* Tool × category matrix on wide screens, a stacked list on small ones.
   Both are generated from coverageData.

   Content is visible by default. The entrance animation is opt-in: only once
   this component's own observer is running does it set data-animate="ready"
   (rows hidden), then "in" when the table scrolls into view. If JS or the
   observer fails, or reduced motion is on, the table simply shows. */

function useEntrance(ref) {
  const [state, setState] = useState(null) // null | 'ready' | 'in'
  useEffect(() => {
    const el = ref.current
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    if (!el || reduce || !('IntersectionObserver' in window)) return undefined
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return
        setState('in')
        io.disconnect()
      },
      { threshold: 0.1, rootMargin: '0px 0px -10% 0px' },
    )
    io.observe(el)
    setState((s) => s ?? 'ready')
    return () => io.disconnect()
  }, [ref])
  return state
}

function Mark({ level, delay }) {
  if (!level) return null
  return (
    <span
      className={level === 'full' ? 'lp-dot' : 'lp-dot lp-dot--partial'}
      style={{ '--dd': `${delay}ms` }}
      role="img"
      aria-label={level === 'full' ? 'Covered' : 'Partly covered'}
    />
  )
}

export default function CoverageMatrix() {
  const tableRef = useRef(null)
  const animate = useEntrance(tableRef)
  const [hover, setHover] = useState({ row: null, col: null })
  const clear = () => setHover({ row: null, col: null })
  const tint = (row, col) =>
    (col !== null && hover.col === col) || (row !== null && hover.row === row) ? 'bg-white/[0.02]' : ''
  const hasPartial = COVERAGE.some((r) => Object.values(r.tools).includes('partial'))

  return (
    <div className="mt-16">
      {/* md and up: matrix */}
      <table
        ref={tableRef}
        data-animate={animate ?? undefined}
        className="lp-matrix hidden w-full border-collapse md:table"
        onMouseLeave={clear}
      >
        <caption className="sr-only">Which tool covers each test category</caption>
        <colgroup>
          <col className="w-[38%]" />
          {TOOLS.map((t) => (
            <col key={t.id} />
          ))}
        </colgroup>
        <thead>
          <tr className="border-b border-white/[0.14]">
            <td />
            {TOOLS.map((t, c) => (
              <th
                key={t.id}
                scope="col"
                onMouseEnter={() => setHover({ row: null, col: c })}
                className={`px-2 pb-4 align-bottom font-geist-mono text-sm font-normal transition-colors duration-150 ${
                  hover.col === c ? 'text-lp-text' : 'text-lp-muted'
                } ${tint(null, c)}`}
              >
                {t.name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {COVERAGE.map((row, r) => (
            <tr key={row.category} className="border-b border-white/[0.08]" style={{ '--r': r }}>
              <th
                scope="row"
                onMouseEnter={() => setHover({ row: r, col: null })}
                className={`py-5 pr-6 text-left align-middle font-normal transition-colors duration-150 ${tint(r, null)}`}
              >
                <span className="block text-base font-medium text-lp-text">{row.category}</span>
                <span className="mt-1 block text-sm text-lp-muted">{row.checks}</span>
              </th>
              {TOOLS.map((t, c) => (
                <td
                  key={t.id}
                  onMouseEnter={() => setHover({ row: r, col: c })}
                  className={`py-5 text-center align-middle transition-colors duration-150 ${tint(r, c)}`}
                >
                  <Mark level={row.tools[t.id]} delay={r * 40 + c * 40 + 150} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>

      {/* below md: stacked list */}
      <ul className="divide-y divide-white/[0.08] border-y border-white/[0.08] md:hidden">
        {COVERAGE.map((row) => (
          <li key={row.category} className="py-5">
            <p className="text-base font-medium text-lp-text">{row.category}</p>
            <p className="mt-1 text-sm text-lp-muted">{row.checks}</p>
            <p className="mt-2 font-geist-mono text-sm text-lp-accent">
              {TOOLS.filter((t) => row.tools[t.id])
                .map((t) => (row.tools[t.id] === 'partial' ? `${t.name} (partial)` : t.name))
                .join(' · ')}
            </p>
          </li>
        ))}
      </ul>

      {hasPartial && (
        <p className="mt-4 hidden items-center gap-5 text-sm text-lp-muted md:flex">
          <span className="flex items-center gap-2">
            <span className="lp-dot" aria-hidden="true" /> primary
          </span>
          <span className="flex items-center gap-2">
            <span className="lp-dot lp-dot--partial" aria-hidden="true" /> partial
          </span>
        </p>
      )}
      <p className="mt-6 font-geist-mono text-xs text-lp-faint">
        All tools run inside the approved scope at low intensity. Raw output is stored as evidence.
      </p>
    </div>
  )
}

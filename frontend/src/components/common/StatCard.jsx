import { Link } from 'react-router-dom'

const tint = (color, pct = 14) => `color-mix(in srgb, ${color} ${pct}%, transparent)`
const focusRing = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--color-primary)'
const RADIUS = { borderRadius: 14 }

/** Rounded square holding a Lucide icon on a soft tint of `color`. */
export function IconTile({ icon: Icon, color, size = 32, spin = false }) {
  return (
    <span
      className="grid shrink-0 place-items-center"
      style={{ width: size, height: size, background: tint(color), color, borderRadius: size * 0.3 }}
    >
      <Icon size={size * 0.5} strokeWidth={2} aria-hidden="true" className={spin ? 'animate-spin motion-reduce:animate-none' : ''} />
    </span>
  )
}

/**
 * Coloured metric card: icon + label + big number, with an optional share bar.
 * Renders as a link when `to` is given.
 */
export default function StatCard({ label, value, share, color = 'var(--color-primary)', icon, to, ariaLabel, minimal = false }) {
  // minimal: colour only in the icon (or a dot); number and bar stay neutral.
  const Icon = icon
  const body = minimal ? (
    <>
      <div className="flex items-center justify-between gap-3">
        <span className="flex min-w-0 items-center gap-2 text-[13px] text-text-secondary">
          {Icon ? (
            <span className="shrink-0" style={{ color: color ?? 'var(--color-text-muted)' }}>
              <Icon size={16} strokeWidth={2} aria-hidden="true" />
            </span>
          ) : color && (
            <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: color }} aria-hidden="true" />
          )}
          <span className="truncate">{label}</span>
        </span>
        <div className="shrink-0 font-semibold tabular-nums text-text-primary" style={{ fontSize: 26, lineHeight: 1 }}>{value}</div>
      </div>
      {share != null && (
        <div className="mt-3 h-0.75 overflow-hidden rounded-full" style={{ background: 'var(--color-border)' }}>
          <div className="h-full rounded-full" style={{ width: `${share}%`, background: 'var(--color-text-muted)' }} />
        </div>
      )}
    </>
  ) : (
    <>
      <div className="flex items-center justify-between gap-3">
        <span className="flex min-w-0 items-center gap-2.5">
          {icon && <IconTile icon={icon} color={color} />}
          <span className="truncate text-[13px] font-medium text-text-secondary">{label}</span>
        </span>
        <span className="text-[28px] font-semibold leading-none tabular-nums" style={{ color }}>{value}</span>
      </div>
      {share != null && (
        <div className="mt-3.5 h-0.75 overflow-hidden rounded-full" style={{ background: 'var(--color-border)' }}>
          <div className="h-full rounded-full" style={{ width: `${share}%`, background: color }} />
        </div>
      )}
    </>
  )
  const style = { ...RADIUS, '--accent': color }
  return to ? (
    <Link to={to} aria-label={ariaLabel ?? `${label}: ${value}`} style={style}
      className={`ui-panel block transition-colors hover:border-(--accent) ${focusRing}`}>
      {body}
    </Link>
  ) : (
    <div className="ui-panel" style={style}>{body}</div>
  )
}

/** Labelled horizontal bar: label, proportional fill, value. Link when `to` is given. */
export function BarRow({ to, label, value, max, color }) {
  const pct = max > 0 ? (value / max) * 100 : 0
  const cls = `group -mx-2.5 flex items-center gap-3 rounded-lg px-2.5 py-2 ${to ? `hover:bg-[color-mix(in_srgb,var(--color-text-primary)_6%,transparent)] ${focusRing}` : ''}`
  const inner = (
    <>
      <span className="w-24 shrink-0 text-[13px] text-text-secondary group-hover:text-text-primary">{label}</span>
      <div className="h-1.5 flex-1 overflow-hidden rounded-full" style={{ background: 'var(--color-border)' }}>
        <div className="h-full rounded-full" style={{ width: `${pct}%`, background: color }}
          role="progressbar" aria-valuenow={value} aria-valuemin={0} aria-valuemax={max} />
      </div>
      <span className="w-7 shrink-0 text-right text-[13px] font-semibold tabular-nums text-text-primary">{value}</span>
    </>
  )
  return to ? <Link to={to} className={cls}>{inner}</Link> : <div className={cls}>{inner}</div>
}

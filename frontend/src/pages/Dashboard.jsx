import { Link } from 'react-router-dom'
import {
  OctagonAlert, TriangleAlert, CircleAlert, ArrowDownCircle, Info,
  ArrowUpRight, Check, X, LoaderCircle, Radar, ListChecks, Clock,
  ClipboardCheck, RotateCcw, Sparkles, FileText, Layers,
} from 'lucide-react'
import Spinner from '../components/common/Spinner'
import PageHeader from '../components/common/PageHeader'
import { Panel } from '../components/common/Card'
import StatCard, { BarRow } from '../components/common/StatCard'
import EmptyState, { NoAssessment } from '../components/common/EmptyState'
import { SeverityLabel } from '../components/findings/FindingLabels'
import { labelize, sourceLabel } from '../utils/findings'
import { useAssessments } from '../context/assessments'
import { penpalApi } from '../services/penpalApi'
import useRequest from '../hooks/useRequest'

const SEV = {
  critical: { label: 'Critical', color: 'var(--color-severity-critical)', icon: OctagonAlert },
  high: { label: 'High', color: 'var(--color-severity-high)', icon: TriangleAlert },
  medium: { label: 'Medium', color: 'var(--color-severity-medium)', icon: CircleAlert },
  low: { label: 'Low', color: 'var(--color-severity-low)', icon: ArrowDownCircle },
  info: { label: 'Info', color: 'var(--color-severity-info)', icon: Info },
}
const SEV_ORDER = ['critical', 'high', 'medium', 'low', 'info']

const VERIF = [
  { key: 'pending', label: 'Pending', color: 'var(--color-info)' },
  { key: 'confirmed', label: 'Confirmed', color: 'var(--color-success)' },
  { key: 'false_positive', label: 'False positive', color: 'var(--color-text-muted)' },
  { key: 'needs_retest', label: 'Needs retest', color: 'var(--color-severity-low)' },
]

const SCAN_STATUS = {
  completed: { color: 'var(--color-success)', icon: Check },
  running: { color: 'var(--color-info)', icon: LoaderCircle, spin: true },
  queued: { color: 'var(--color-text-secondary)', icon: Clock },
  failed: { color: 'var(--color-danger)', icon: X },
  cancelled: { color: 'var(--color-text-muted)', icon: X },
}

const rowHover = 'hover:bg-[color-mix(in_srgb,var(--color-text-primary)_6%,transparent)]'
const focusRing = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--color-primary)'
const RADIUS = { borderRadius: 14 }

/* Dashboard tiles: the shared Panel with the dashboard's rounder corners. */
function Card({ className = '', ...props }) {
  return <Panel className={`flex flex-col ${className}`} style={RADIUS} {...props} />
}

/* Progress ring drawn with CSS, so it needs no chart library. */
function Ring({ pct }) {
  const value = Math.max(0, Math.min(100, Math.round(pct)))
  return (
    <div
      className="relative grid h-26 w-26 shrink-0 place-items-center rounded-full"
      style={{ background: `conic-gradient(var(--color-primary) ${value * 3.6}deg, var(--color-border) 0deg)` }}
      role="img"
      aria-label={`${value}% of findings analyzed by AI`}
    >
      <div className="grid h-21 w-21 place-items-center rounded-full bg-surface-elevated">
        <span className="text-[18px] font-semibold tabular-nums text-text-primary">{value}%</span>
      </div>
    </div>
  )
}

/* One "needs attention" row: icon, label, count, link. Quiet when the count is 0. */
function TodoRow({ icon: Icon, label, count, to, action }) {
  const done = count === 0
  return (
    <li>
      <Link
        to={to}
        className={`group -mx-2.5 flex items-center gap-3 rounded-lg px-2.5 py-2 ${rowHover} ${focusRing}`}
      >
        <Icon size={16} aria-hidden="true" className="shrink-0 text-text-muted" />
        <span className={`min-w-0 flex-1 truncate text-[13px] ${done ? 'text-text-muted' : 'text-text-primary'}`}>{label}</span>
        <span className={`text-section-title font-semibold tabular-nums ${done ? 'text-text-muted' : 'text-text-primary'}`}>
          {done ? 'None' : count}
        </span>
        {!done && (
          <span className="hidden items-center gap-0.5 text-[12px] text-text-muted group-hover:text-text-primary sm:flex">
            {action} <ArrowUpRight size={13} aria-hidden="true" />
          </span>
        )}
      </Link>
    </li>
  )
}

export default function Dashboard() {
  const { assessmentId, selectedAssessment, loading: assessmentsLoading } = useAssessments()
  const { data = null, loading, error } = useRequest(
    assessmentId ? `dashboard:${assessmentId}` : null,
    () => penpalApi.dashboard(assessmentId).then((r) => r.data),
  )

  if (assessmentsLoading) return <Spinner className="mt-16" />
  if (!assessmentId) return <NoAssessment />
  if (loading) return <Spinner className="mt-16" />
  if (error) {
    return (
      <div className="ui-page">
        <div className="ui-card"><EmptyState title="Couldn’t load the dashboard">{error}</EmptyState></div>
      </div>
    )
  }
  if (!data) return null

  const counts = data.severity_confirmed || {}
  const total = data.total_findings ?? 0
  const verif = data.status_counts || {}
  const scans = data.scan_history || []
  const topFindings = data.top_confirmed_findings || []
  const analyzed = data.ai_coverage?.analyzed ?? 0
  const aiPct = data.ai_coverage?.coverage_percent ?? 0
  const assessment = selectedAssessment ?? { id: assessmentId }
  const maxVerif = Math.max(...Object.values(verif), 1)
  const share = (n) => (total > 0 ? (n / total) * 100 : 0)
  const failedScans = scans.filter((s) => String(s.status).toLowerCase() === 'failed').length
  const target = assessment.target_base_url ?? assessment.target_name

  return (
    <div className="ui-page space-y-4">
      <PageHeader
        title={assessment.name ?? 'Dashboard'}
        description={[target, assessment.status && labelize(assessment.status)].filter(Boolean).join(' · ') || undefined}
        actions={(
          <>
            <Link to="/findings" className="ui-button" data-variant="outline">View findings</Link>
            <Link to="/reports" className="ui-button" data-variant="primary"><FileText aria-hidden="true" /> Reports</Link>
          </>
        )}
      />

      {/* Headline numbers */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
        <StatCard minimal label="Total" value={total} color={null} icon={Layers} share={total > 0 ? 100 : 0}
          to="/findings" ariaLabel={`Total: ${total}. View findings`} />
        {SEV_ORDER.map((s) => (
          <StatCard minimal key={s} label={SEV[s].label} value={counts[s] ?? 0} share={share(counts[s] ?? 0)}
            color={SEV[s].color} icon={SEV[s].icon} to={`/findings?severity=${s}`}
            ariaLabel={`${SEV[s].label}: ${counts[s] ?? 0}. View findings`} />
        ))}
      </div>

      {/* What to do next */}
      <div className="grid gap-3 lg:grid-cols-3">
        <Card title="Needs attention" hint="Work left before the report is final.">
          <ul>
            <TodoRow icon={ClipboardCheck} label="Waiting for review"
              count={verif.pending ?? 0} to="/findings?status=pending" action="Review" />
            <TodoRow icon={RotateCcw} label="Need a retest"
              count={verif.needs_retest ?? 0} to="/findings?status=needs_retest" action="Retest" />
            <TodoRow icon={Sparkles} label="Not analyzed by AI"
              count={Math.max(total - analyzed, 0)} to="/ai" action="Analyze" />
            <TodoRow icon={X} label="Failed scans"
              count={failedScans} to={`/assessments/${assessmentId}`} action="Open" />
          </ul>
        </Card>

        <Card title="Verification status" hint="Every finding, by review outcome.">
          {VERIF.map((v) => (
            <BarRow key={v.key} to={`/findings?status=${v.key}`} label={v.label}
              value={verif[v.key] ?? 0} max={maxVerif} color="var(--color-text-muted)" />
          ))}
        </Card>

        <Card title="AI coverage" hint="Findings with at least one AI analysis.">
          <div className="flex flex-1 items-center justify-center gap-5 py-2">
            <Ring pct={aiPct} />
            <div>
              <div className="font-semibold tabular-nums text-text-primary" style={{ fontSize: 22, lineHeight: 1 }}>
                {analyzed}
                <span className="text-text-muted"> / {total}</span>
              </div>
              <p className="mt-1.5 text-[12px] text-text-secondary">findings analyzed</p>
            </div>
          </div>
        </Card>
      </div>

      {/* Detail lists */}
      <div className="grid gap-3 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Card className="min-h-42.5" title="Top confirmed findings" hint="Highest severity first.">
          {topFindings.length === 0 ? (
            <EmptyState icon={ListChecks}>No confirmed findings yet. Confirm one from the findings list.</EmptyState>
          ) : (
            <ul className="-mx-2.5">
              {topFindings.map((f, i) => (
                <li key={f.id ?? i}>
                  <Link to={`/findings/${f.id}`}
                    className={`group flex items-center justify-between gap-3 rounded-lg px-2.5 py-2 ${rowHover} ${focusRing}`}>
                    <span className="flex min-w-0 items-center gap-2.5">
                      <SeverityLabel severity={f.final_severity} className="w-21 shrink-0 text-[12px]" />
                      <span className="truncate text-[13px] text-text-primary">{f.title}</span>
                    </span>
                    <span className="flex shrink-0 items-center gap-1.5 text-[12px] text-text-muted">
                      {labelize(f.category)}
                      <ArrowUpRight size={14} className="opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100" aria-hidden="true" />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="min-h-42.5" title="Recent scans">
          {scans.length === 0 ? (
            <EmptyState icon={Radar}>No scans yet. Run one from the assessment page.</EmptyState>
          ) : (
            <ul>
              {scans.map((scan, i) => {
                const key = String(scan.status).toLowerCase()
                const st = SCAN_STATUS[key] ?? { color: 'var(--color-text-secondary)', icon: Info }
                return (
                  <li key={scan.id ?? i} className="flex items-center justify-between gap-3 py-2">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <st.icon size={16} aria-hidden="true" className={`shrink-0 text-text-muted ${st.spin ? 'animate-spin motion-reduce:animate-none' : ''}`} />
                      <div className="min-w-0">
                        <p className="truncate text-[13px] font-semibold text-text-primary">{sourceLabel(String(scan.tool).toLowerCase())}</p>
                        <p className="truncate text-[12px] text-text-secondary">{labelize(scan.profile)}</p>
                      </div>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="ui-dot justify-end text-[12px] text-text-secondary" style={{ '--dot': st.color }}>{labelize(key)}</p>
                      {scan.duration_seconds != null && (
                        <p className="text-[12px] tabular-nums text-text-muted">{formatDuration(scan.duration_seconds)}</p>
                      )}
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </Card>
      </div>

      <p className="flex items-center justify-end gap-1.5 text-[12px] text-text-muted">
        <Clock size={13} aria-hidden="true" />
        Updated {data.last_updated_at ? new Date(data.last_updated_at).toLocaleString() : 'never'}
      </p>
    </div>
  )
}

function formatDuration(seconds) {
  const s = Math.round(Number(seconds))
  if (s < 60) return `${s}s`
  const m = Math.floor(s / 60)
  return s % 60 ? `${m}m ${s % 60}s` : `${m}m`
}

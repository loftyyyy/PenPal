import { Link, useLocation, useNavigate } from 'react-router-dom'
import { ArrowUpRight, ChevronRight, Menu } from 'lucide-react'
import { useAssessments } from '../../context/assessments'

const TITLES = [
  ['/assessments/', 'Assessment'],
  ['/assessments', 'Assessments'],
  ['/findings/new', 'New finding'],
  ['/findings/', 'Finding'],
  ['/findings', 'Findings'],
  ['/recon', 'Recon'],
  ['/ai', 'AI summary'],
  ['/reports', 'Reports'],
  ['/audit', 'Audit log'],
  ['/users', 'Users'],
]

const pageTitle = (path) => (path === '/' ? 'Dashboard' : TITLES.find(([prefix]) => path.startsWith(prefix))?.[1] ?? null)

export default function Topbar({ onOpenMenu }) {
  const { assessments, assessmentId, selectAssessment, loading } = useAssessments()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const title = pageTitle(pathname)
  const detailPath = assessmentId ? `/assessments/${assessmentId}` : null

  const changeAssessment = (e) => {
    const next = Number(e.target.value)
    selectAssessment(next)
    if (pathname.startsWith('/assessments/')) navigate(`/assessments/${next}`)
  }

  return (
    <header className="flex h-14 shrink-0 items-center gap-3 border-b border-border px-4 md:px-8">
      <button
        type="button"
        onClick={onOpenMenu}
        aria-label="Open menu"
        className="grid h-8 w-8 place-items-center rounded-md text-text-secondary hover:bg-surface-hover hover:text-text-primary md:hidden"
      >
        <Menu className="h-4.5 w-4.5" />
      </button>
      <img src="/logo.png" alt="" width="22" height="22" className="object-contain md:hidden" />

      <div className="w-50 sm:w-65">
        <label htmlFor="assessment-switcher" className="sr-only">Active assessment</label>
        <select
          id="assessment-switcher"
          className="ui-sidebar-select w-full"
          value={assessmentId ?? ''}
          onChange={changeAssessment}
          disabled={loading || assessments.length === 0}
        >
          {assessments.length === 0 ? (
            <option value="">{loading ? 'Loading…' : 'No assessments'}</option>
          ) : (
            assessments.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)
          )}
        </select>
      </div>

      {title && (
        <p className="hidden min-w-0 items-center gap-1.5 text-[13px] text-text-secondary sm:flex">
          <ChevronRight size={14} className="text-text-muted" aria-hidden="true" />
          <span className="truncate font-medium text-text-primary">{title}</span>
        </p>
      )}

      <div className="ml-auto flex items-center gap-2">
        {detailPath && pathname !== detailPath && (
          <Link to={detailPath} className="ui-button inline-flex items-center gap-1.5" data-variant="outline">
            View assessment
            <ArrowUpRight size={14} aria-hidden="true" />
          </Link>
        )}
      </div>
    </header>
  )
}
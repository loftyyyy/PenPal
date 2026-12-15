import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Globe, Network, PenLine, Plus, Radar, ScanSearch, Search, SearchX } from 'lucide-react'
import Spinner from '../components/common/Spinner'
import PageHeader from '../components/common/PageHeader'
import EmptyState, { NoAssessment } from '../components/common/EmptyState'
import DataTable from '../components/common/DataTable'
import Pagination from '../components/common/Pagination'
import { SOURCES, effectiveSeverity, labelize, sourceLabel } from '../utils/findings'
import { useAssessments } from '../context/assessments'
import { penpalApi } from '../services/penpalApi'
import useRequest from '../hooks/useRequest'
import { SeverityLabel, StatusLabel } from '../components/findings/FindingLabels'
import { STATUS_META, severitySource } from '../utils/findingMeta'

const PAGE_SIZE = 15

const SOURCE_ICON = { manual: PenLine, zap: ScanSearch, nmap: Radar, whatweb: Globe, http_checks: Network }

const FILTERS = [
  {
    key: 'severity',
    label: 'All severities',
    options: ['critical', 'high', 'medium', 'low', 'info'].map((v) => [v, labelize(v)]),
  },
  {
    key: 'status',
    label: 'All statuses',
    options: Object.entries(STATUS_META).map(([v, s]) => [v, s.label]),
  },
  {
    key: 'category',
    label: 'All categories',
    options: [
      'injection', 'authentication', 'session_management', 'security_configuration',
      'information_disclosure', 'access_control', 'exposed_files', 'business_logic', 'uncategorized',
    ].map((v) => [v, labelize(v)]),
  },
  {
    key: 'source',
    label: 'All sources',
    options: SOURCES.map((v) => [v, sourceLabel(v)]),
  },
]

const fmtDate = (value) => (value ? new Date(value).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : '—')

export default function Findings() {
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const { assessmentId, selectedAssessment, loading: assessmentsLoading } = useAssessments()
  const [page, setPage] = useState(1)
  const [pageFor, setPageFor] = useState(assessmentId)
  const [search, setSearch] = useState('')
  const [debounced, setDebounced] = useState('')

  const filters = Object.fromEntries(FILTERS.map((f) => [f.key, params.get(f.key) ?? '']))
  const filterKey = JSON.stringify(filters)
  const hasFilters = Object.values(filters).some(Boolean) || debounced

  const setFilter = (key, value) => {
    const next = new URLSearchParams(params)
    if (value) next.set(key, value)
    else next.delete(key)
    setParams(next, { replace: true })
    setPage(1)
  }

  const clearFilters = () => {
    setParams({}, { replace: true })
    setSearch('')
    setPage(1)
  }

  useEffect(() => {
    const t = setTimeout(() => { setDebounced(search.trim()); setPage(1) }, 300)
    return () => clearTimeout(t)
  }, [search])

  // Back to page 1 when the assessment changes (adjusted during render, not in an effect).
  if (pageFor !== assessmentId) {
    setPageFor(assessmentId)
    setPage(1)
  }

  const { data, loading, error } = useRequest(
    assessmentId ? `findings:${assessmentId}:${page}:${debounced}:${filterKey}` : null,
    () => {
      const query = { page, page_size: PAGE_SIZE, sort: 'last_seen_at', order: 'desc' }
      if (debounced) query.q = debounced
      Object.entries(filters).forEach(([k, v]) => { if (v) query[k] = v })
      return penpalApi.findings(assessmentId, query).then((r) => r.data)
    },
  )
  const items = data?.items ?? []
  const total = data?.total ?? 0

  if (assessmentsLoading) return <Spinner className="mt-16" />
  if (!assessmentId) return <NoAssessment />

  return (
    <div className="ui-page space-y-5">
      <PageHeader
        title="Findings"
        description={selectedAssessment?.name}
        actions={(
          <Link to="/findings/new" className="ui-button" data-variant="primary">
            <Plus aria-hidden="true" /> Add finding
          </Link>
        )}
      />

      <div className="flex flex-wrap items-center gap-2">
        <div className="ui-search-wrapper w-full sm:w-64">
          <Search className="ui-search-icon" aria-hidden="true" />
          <input
            type="search"
            placeholder="Search findings"
            aria-label="Search findings"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="ui-search-input w-full"
          />
        </div>
        {FILTERS.map((f) => (
          <select
            key={f.key}
            aria-label={f.label}
            value={filters[f.key]}
            onChange={(e) => setFilter(f.key, e.target.value)}
            className={filters[f.key] ? 'text-text-primary' : 'text-text-secondary'}
          >
            <option value="">{f.label}</option>
            {f.options.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        ))}
        {hasFilters && (
          <button type="button" data-variant="ghost" onClick={clearFilters}>Clear filters</button>
        )}
      </div>

      {loading ? <Spinner className="mt-12" /> : error ? (
        <div className="ui-card"><EmptyState title="Couldn’t load findings">{error}</EmptyState></div>
      ) : items.length === 0 ? (
        <div className="ui-card">
          <EmptyState
            icon={SearchX}
            title={hasFilters ? 'No findings match these filters' : 'No findings yet'}
            action={hasFilters
              ? <button type="button" data-variant="outline" onClick={clearFilters}>Clear filters</button>
              : <Link to="/findings/new" className="ui-button" data-variant="outline">Add a finding</Link>}
          >
            {hasFilters ? 'Try a different search or remove a filter.' : 'Run a scan or add one manually.'}
          </EmptyState>
        </div>
      ) : (
        <DataTable footer={<Pagination page={page} pageSize={PAGE_SIZE} total={total} onPageChange={setPage} />}>
          <thead>
            <tr>
              <th>Title</th>
              <th>Severity</th>
              <th>Status</th>
              <th>Category</th>
              <th>Source</th>
              <th>Last seen</th>
            </tr>
          </thead>
          <tbody>
            {items.map((f) => {
              const severity = effectiveSeverity(f)
              const SourceIcon = SOURCE_ICON[f.source]
              return (
                <tr key={f.id} className="cursor-pointer" onClick={() => navigate(`/findings/${f.id}`)}>
                  <td className="max-w-105">
                    <Link
                      to={`/findings/${f.id}`}
                      className="block truncate font-medium text-text-primary"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {f.title}
                    </Link>
                  </td>
                  <td>
                    <SeverityLabel severity={severity} unverified={!f.final_severity} source={severitySource(f)} />
                  </td>
                  <td><StatusLabel status={f.verification_status} /></td>
                  <td className="whitespace-nowrap">{labelize(f.category)}</td>
                  <td className="whitespace-nowrap">
                    <span className="inline-flex items-center gap-1.5 align-middle">
                      {SourceIcon && <SourceIcon aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-text-muted" />}
                      {sourceLabel(f.source)}
                    </span>
                  </td>
                  <td className="whitespace-nowrap tabular text-text-muted">{fmtDate(f.last_seen_at)}</td>
                </tr>
              )
            })}
          </tbody>
        </DataTable>
      )}
    </div>
  )
}
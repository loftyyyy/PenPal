import { Fragment, useEffect, useState } from 'react'
import { ChevronDown, History, Search } from 'lucide-react'
import Spinner from '../components/common/Spinner'
import Avatar from '../components/common/Avatar'
import PageHeader from '../components/common/PageHeader'
import EmptyState, { NoAssessment } from '../components/common/EmptyState'
import DataTable from '../components/common/DataTable'
import Pagination from '../components/common/Pagination'
import { useAssessments } from '../context/assessments'
import { useAuth } from '../context/auth'
import { penpalApi } from '../services/penpalApi'
import useRequest from '../hooks/useRequest'

const PAGE_SIZE = 20

const fmtTime = (value) => (value
  ? new Date(value).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', second: '2-digit' })
  : '—')

/* Resolve user ids to people: admins can read the user list, others only know themselves. */
function usePeople() {
  const { user, isAdmin } = useAuth()
  const [people, setPeople] = useState({})

  useEffect(() => {
    if (!isAdmin) return
    penpalApi.users()
      .then((r) => setPeople(Object.fromEntries((r.data?.items ?? []).map((u) => [u.id, u]))))
      .catch(() => {})
  }, [isAdmin])

  return (id) => {
    if (id == null) return null
    if (people[id]) return people[id]
    if (user?.id === id) return user
    return { id, full_name: `User #${id}`, email: `user-${id}` }
  }
}

export default function Audit() {
  const { assessmentId, selectedAssessment, loading: assessmentsLoading } = useAssessments()
  const person = usePeople()
  const [page, setPage] = useState(1)
  const [outcome, setOutcome] = useState('')
  const [actionInput, setActionInput] = useState('')
  const [action, setAction] = useState('')
  const [expanded, setExpanded] = useState(null)

  useEffect(() => {
    const t = setTimeout(() => { setAction(actionInput.trim()); setPage(1) }, 300)
    return () => clearTimeout(t)
  }, [actionInput])

  const { data, loading, error } = useRequest(
    assessmentId ? `audit:${assessmentId}:${page}:${outcome}:${action}` : null,
    () => {
      const params = { page, page_size: PAGE_SIZE }
      if (outcome) params.outcome = outcome
      if (action) params.action = action
      return penpalApi.audit(assessmentId, params).then((r) => r.data)
    },
  )
  const items = data?.items ?? []
  const total = data?.total ?? 0

  if (assessmentsLoading) return <Spinner className="mt-16" />
  if (!assessmentId) return <NoAssessment />

  return (
    <div className="ui-page space-y-5">
      <PageHeader
        title="Audit log"
        description={`Every action taken in ${selectedAssessment?.name ?? 'this assessment'}, including blocked ones.`}
      />

      <div className="flex flex-wrap items-center gap-2">
        <div className="ui-search-wrapper w-full sm:w-64">
          <Search className="ui-search-icon" aria-hidden="true" />
          <input
            type="search"
            value={actionInput}
            onChange={(e) => setActionInput(e.target.value)}
            placeholder="Filter by action, e.g. scan.completed"
            aria-label="Filter by action"
            className="ui-search-input w-full font-mono text-[12px]"
          />
        </div>
        <select aria-label="Filter by outcome" value={outcome} onChange={(e) => { setOutcome(e.target.value); setPage(1) }}>
          <option value="">All outcomes</option>
          <option value="allowed">Allowed</option>
          <option value="denied">Denied</option>
        </select>
      </div>

      {loading ? <Spinner className="mt-12" /> : error ? (
        <div className="ui-card"><EmptyState title="Couldn’t load the audit log">{error}</EmptyState></div>
      ) : items.length === 0 ? (
        <div className="ui-card">
          <EmptyState icon={History} title={action || outcome ? 'No entries match' : 'Nothing logged yet'}>
            {action || outcome ? 'Try a different action or outcome.' : 'Actions on this assessment will be recorded here.'}
          </EmptyState>
        </div>
      ) : (
        <DataTable footer={<Pagination page={page} pageSize={PAGE_SIZE} total={total} onPageChange={setPage} />}>
          <thead>
            <tr>
              <th>Time</th>
              <th>Action</th>
              <th>By</th>
              <th>Target</th>
              <th>Outcome</th>
              <th><span className="sr-only">Details</span></th>
            </tr>
          </thead>
          <tbody>
            {items.map((entry) => {
              const allowed = typeof entry.details?.allowed === 'boolean' ? entry.details.allowed : null
              const who = person(entry.user_id)
              const hasDetails = Object.keys(entry.details ?? {}).length > 0
              const open = expanded === entry.id
              return (
                <Fragment key={entry.id}>
                  <tr>
                    <td className="whitespace-nowrap tabular text-text-muted">{fmtTime(entry.created_at)}</td>
                    <td>
                      <span className="font-mono text-[12px] text-text-primary">{entry.action}</span>
                    </td>
                    <td className="whitespace-nowrap">
                      {who ? (
                        <span className="flex items-center justify-center gap-2">
                          <Avatar seed={who.email} size={22} />
                          <span className="text-text-primary">{who.full_name}</span>
                        </span>
                      ) : <span className="text-text-muted">System</span>}
                    </td>
                    <td className="whitespace-nowrap">
                      {entry.entity_type
                        ? <>{entry.entity_type}{entry.entity_id && <span className="text-text-muted"> #{entry.entity_id}</span>}</>
                        : <span className="text-text-muted">—</span>}
                    </td>
                    <td>
                      {allowed === null ? <span className="text-text-muted">—</span> : (
                        <span className="ui-dot" style={{ '--dot': allowed ? 'var(--color-success)' : 'var(--color-danger)' }}>
                          {allowed ? 'Allowed' : 'Denied'}
                        </span>
                      )}
                    </td>
                    <td>
                      {hasDetails && (
                        <button
                          type="button"
                          data-variant="ghost"
                          aria-expanded={open}
                          onClick={() => setExpanded(open ? null : entry.id)}
                        >
                          Details
                          <ChevronDown className={`transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
                        </button>
                      )}
                    </td>
                  </tr>
                  {open && (
                    <tr className="hover:bg-transparent">
                      <td colSpan={6} className="ui-cell-left bg-background/40">
                        <pre className="ui-code max-h-72 overflow-auto whitespace-pre-wrap break-all">
                          {JSON.stringify(entry.details, null, 2)}
                        </pre>
                      </td>
                    </tr>
                  )}
                </Fragment>
              )
            })}
          </tbody>
        </DataTable>
      )}
    </div>
  )
}
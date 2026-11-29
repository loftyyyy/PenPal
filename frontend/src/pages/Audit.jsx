import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Spinner from '../components/common/Spinner'
import { getErrorMessage } from '../utils/errors'
import { useAssessments } from '../context/AssessmentContext'
import { penpalApi } from '../services/penpalApi'
import { labelize } from '../utils/findings'

const OUTCOMES = ['', 'allowed', 'denied']
const PAGE_SIZE = 20

export default function Audit() {
  const { assessmentId, selectedAssessment, loading: assessmentsLoading } = useAssessments()
  const [items, setItems] = useState([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [outcome, setOutcome] = useState('')
  const [action, setAction] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!assessmentId) {
      setItems([])
      setTotal(0)
      setLoading(false)
      return
    }
    setLoading(true)
    setError('')
    const params = { page, page_size: PAGE_SIZE }
    if (outcome) params.outcome = outcome
    if (action) params.action = action
    penpalApi.audit(assessmentId, params)
      .then((response) => {
        setItems(response.data?.items ?? [])
        setTotal(response.data?.total ?? 0)
      })
      .catch((e) => setError(getErrorMessage(e)))
      .finally(() => setLoading(false))
  }, [assessmentId, page, outcome, action])

  if (assessmentsLoading) return <Spinner className="mt-16" />
  if (!assessmentId) {
    return (
      <div className="ui-page ui-panel text-center text-text-secondary">
        <p>No assessment selected.</p>
        <Link to="/assessments" className="ui-button mt-3" data-variant="primary">Choose an assessment</Link>
      </div>
    )
  }

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))

  return (
    <div className="ui-page space-y-4">
      <div>
        <h1>Audit log</h1>
        <p className="ui-caption mt-0.5">{selectedAssessment?.name}</p>
      </div>

      <div className="flex flex-wrap items-end gap-2">
        <label className="block">
          <span className="mb-1 block">Outcome</span>
          <select value={outcome} onChange={(event) => { setOutcome(event.target.value); setPage(1) }}>
            {OUTCOMES.map((value) => <option key={value} value={value}>{value ? labelize(value) : 'All outcomes'}</option>)}
          </select>
        </label>
        <label className="block">
          <span className="mb-1 block">Action</span>
          <input value={action} onChange={(event) => { setAction(event.target.value); setPage(1) }} placeholder="scan.completed" />
        </label>
      </div>

      {loading ? <Spinner className="mt-12" /> : error ? (
        <div className="ui-panel text-center text-text-secondary">{error}</div>
      ) : (
        <>
          <div className="ui-table-container">
            <table className="ui-table">
              <thead><tr><th>Time</th><th>Action</th><th>User</th><th>Entity</th><th>Outcome</th><th>Details</th></tr></thead>
              <tbody>
                {items.length === 0 ? (
                  <tr><td colSpan={6} className="py-8 text-center text-text-muted">No audit entries match.</td></tr>
                ) : items.map((entry) => {
                  const allowed = typeof entry.details?.allowed === 'boolean' ? entry.details.allowed : null
                  return (
                    <tr key={entry.id}>
                      <td className="whitespace-nowrap text-text-secondary">{new Date(entry.created_at).toLocaleString()}</td>
                      <td className="font-mono text-text-primary">{entry.action}</td>
                      <td>{entry.user_id ?? '—'}</td>
                      <td>{entry.entity_type ? `${entry.entity_type}${entry.entity_id ? ` #${entry.entity_id}` : ''}` : '—'}</td>
                      <td>{allowed === null ? '—' : <span className={`ui-badge ${allowed ? 'ui-badge--success' : 'ui-badge--danger'}`}>{allowed ? 'Allowed' : 'Denied'}</span>}</td>
                      <td>
                        {Object.keys(entry.details ?? {}).length > 0 ? (
                          <details>
                            <summary>View</summary>
                            <pre className="ui-code max-h-40 overflow-auto whitespace-pre-wrap break-all">{JSON.stringify(entry.details, null, 2)}</pre>
                          </details>
                        ) : '—'}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          <div className="flex items-center justify-between text-text-muted">
            <span>{total} entries · page {page} of {totalPages}</span>
            <div className="flex items-center gap-1">
              <button onClick={() => setPage((value) => Math.max(1, value - 1))} disabled={page === 1} data-variant="ghost">Prev</button>
              <button onClick={() => setPage((value) => Math.min(totalPages, value + 1))} disabled={page === totalPages} data-variant="ghost">Next</button>
            </div>
          </div>
        </>
      )}
    </div>
  )
}

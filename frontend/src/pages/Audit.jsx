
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
  const {
    assessmentId,
    selectedAssessment,
    loading: assessmentsLoading,
  } = useAssessments()

  const [items, setItems] = useState([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [outcome, setOutcome] = useState('')
  const [action, setAction] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  // Load audit entries
  useEffect(() => {
    if (!assessmentId) {
      setItems([])
      setTotal(0)
      setLoading(false)
      return
    }

    setLoading(true)
    setError('')

    const params = {
      page,
      page_size: PAGE_SIZE,
    }

    if (outcome) params.outcome = outcome
    if (action) params.action = action

    penpalApi.audit(assessmentId, params)
      .then((response) => {
        setItems(response.data?.items ?? [])
        setTotal(response.data?.total ?? 0)
      })
      .catch((e) => {
        setError(getErrorMessage(e))
      })
      .finally(() => {
        setLoading(false)
      })
  }, [assessmentId, page, outcome, action])

  if (assessmentsLoading) {
    return <Spinner className="mt-16" />
  }

  if (!assessmentId) {
    return (
      <div className="ui-page ui-panel text-center text-text-secondary">
        <p>No assessment selected.</p>

        <Link
          to="/assessments"
          className="ui-button mt-3"
          data-variant="primary"
        >
          Choose an assessment
        </Link>
      </div>
    )
  }

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))

  // Format date
  const fmtDate = (value) => {
    if (!value) return '—'

    return new Date(value).toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
  }

  return (
    <div className="ui-page space-y-4">

      {/* Page Header */}
      <div>
        <h1>Audit log</h1>

        <p className="ui-caption mt-0.5">
          {selectedAssessment?.name}
        </p>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-end gap-3">
        <label className="block">
          <span className="mb-1 block">
            Outcome
          </span>

          <select
            value={outcome}
            onChange={(event) => {
              setOutcome(event.target.value)
              setPage(1)
            }}
          >
            {OUTCOMES.map((value) => (
              <option key={value} value={value}>
                {value ? labelize(value) : 'All outcomes'}
              </option>
            ))}
          </select>
        </label>

        <label className="block">
          <span className="mb-1 block">
            Action
          </span>

          <input
            value={action}
            onChange={(event) => {
              setAction(event.target.value)
              setPage(1)
            }}
            placeholder="scan.completed"
          />
        </label>
      </div>

      {/* Audit Table */}
      {loading ? (
        <Spinner className="mt-12" />
      ) : error ? (
        <div className="ui-panel text-center text-text-secondary">
          {error}
        </div>
      ) : (
        <>
          <div className="ui-table-container w-full overflow-x-auto">
            <table
              className="ui-table w-full table-fixed"
              style={{
                width: '100%',
                tableLayout: 'fixed',
              }}
            >
              {/* Balanced Column Widths */}
              <colgroup>
                <col style={{ width: '19%' }} />
                <col style={{ width: '17%' }} />
                <col style={{ width: '12%' }} />
                <col style={{ width: '17%' }} />
                <col style={{ width: '12%' }} />
                <col style={{ width: '22%' }} />
              </colgroup>

              {/* Table Headers */}
              <thead>
                <tr>
                  <th style={{ textAlign: 'center' }}>Time</th>
                  <th style={{ textAlign: 'center' }}>Action</th>
                  <th style={{ textAlign: 'center' }}>User</th>
                  <th style={{ textAlign: 'center' }}>Entity</th>
                  <th style={{ textAlign: 'center' }}>Outcome</th>
                  <th style={{ textAlign: 'center' }}>Details</th>
                </tr>
              </thead>

              {/* Table Body */}
              <tbody>
                {items.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="py-10 text-text-muted"
                      style={{ textAlign: 'center' }}
                    >
                      No audit entries match.
                    </td>
                  </tr>
                ) : (
                  items.map((entry) => {
                    const allowed =
                      typeof entry.details?.allowed === 'boolean'
                        ? entry.details.allowed
                        : null

                    return (
                      <tr key={entry.id}>

                        {/* Time */}
                        <td
                          className="px-3 py-3 whitespace-nowrap text-text-secondary"
                          style={{ textAlign: 'center' }}
                        >
                          {fmtDate(entry.created_at)}
                        </td>

                        {/* Action */}
                        <td
                          className="px-3 py-3 font-mono text-text-primary break-words"
                          style={{ textAlign: 'center' }}
                        >
                          {entry.action}
                        </td>

                        {/* User */}
                        <td
                          className="px-3 py-3 text-text-secondary"
                          style={{ textAlign: 'center' }}
                        >
                          {entry.user_id ?? '—'}
                        </td>

                        {/* Entity */}
                        <td
                          className="px-3 py-3 text-text-secondary break-words"
                          style={{ textAlign: 'center' }}
                        >
                          {entry.entity_type
                            ? `${entry.entity_type}${
                                entry.entity_id
                                  ? ` #${entry.entity_id}`
                                  : ''
                              }`
                            : '—'}
                        </td>

                        {/* Outcome */}
                        <td
                          className="px-3 py-3"
                          style={{ textAlign: 'center' }}
                        >
                          <div className="flex justify-center">
                            {allowed === null ? (
                              <span className="text-text-muted">—</span>
                            ) : (
                              <span
                                className={`ui-badge ${
                                  allowed
                                    ? 'ui-badge--success'
                                    : 'ui-badge--danger'
                                }`}
                              >
                                {allowed ? 'Allowed' : 'Denied'}
                              </span>
                            )}
                          </div>
                        </td>

                        {/* Details */}
                        <td
                          className="px-3 py-3"
                          style={{ textAlign: 'center' }}
                        >
                          {Object.keys(entry.details ?? {}).length > 0 ? (
                            <details className="inline-block text-left">
                              <summary className="cursor-pointer text-primary">
                                View
                              </summary>

                              <pre className="ui-code mt-2 max-h-40 max-w-full overflow-auto whitespace-pre-wrap break-all text-left">
                                {JSON.stringify(entry.details, null, 2)}
                              </pre>
                            </details>
                          ) : (
                            <span className="text-text-muted">—</span>
                          )}
                        </td>

                      </tr>
                    )
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          <div className="flex flex-wrap items-center justify-between gap-3 text-text-muted">
            <span>
              {total} entries · page {page} of {totalPages}
            </span>

            <div className="flex items-center gap-1">
              <button
                onClick={() => setPage((value) => Math.max(1, value - 1))}
                disabled={page === 1}
                data-variant="ghost"
              >
                Prev
              </button>

              <button
                onClick={() => setPage((value) => Math.min(totalPages, value + 1))}
                disabled={page === totalPages}
                data-variant="ghost"
              >
                Next
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  )
}

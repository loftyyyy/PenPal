
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Plus, Search, ChevronDown } from 'lucide-react'
import Spinner from '../components/common/Spinner'
import { getErrorMessage } from '../utils/errors'
import { labelize } from '../utils/findings'
import { useAssessments } from '../context/AssessmentContext'
import { penpalApi } from '../services/penpalApi'

const STATUS_OPTS = [
  'All',
  'draft',
  'ready',
  'in_progress',
  'in_review',
  'completed',
  'archived',
]

const CATEGORIES = [
  'injection',
  'authentication',
  'session_management',
  'security_configuration',
  'information_disclosure',
  'access_control',
  'exposed_files',
  'business_logic',
]

function NewAssessmentModal({ onClose, onCreated }) {
  const [form, setForm] = useState({
    name: '',
    description: '',
    target_name: '',
    target_base_url: '',
    owner_name: '',
    authorization_reference: '',
    hosting_environment: '',
  })

  const [categories, setCategories] = useState([
    'authentication',
    'access_control',
    'injection',
  ])

  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  const set = (key) => (event) =>
    setForm((current) => ({
      ...current,
      [key]: event.target.value,
    }))

  const toggleCategory = (category) => {
    setCategories((current) =>
      current.includes(category)
        ? current.filter((item) => item !== category)
        : [...current, category]
    )
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setError('')
    setSubmitting(true)

    try {
      const { data } = await penpalApi.createAssessment({
        name: form.name.trim(),
        description: form.description.trim() || null,
        target_name: form.target_name.trim(),
        target_base_url: form.target_base_url.trim() || null,
        owner_name: form.owner_name.trim(),
        authorization_reference: form.authorization_reference.trim(),
        hosting_environment: form.hosting_environment.trim() || null,
        selected_categories: categories,
      })

      onCreated(data)
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-black/70"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="ui-panel relative z-10 max-h-[90vh] w-full max-w-lg overflow-y-auto">
        <h2 className="mb-4 text-[14px] font-semibold text-text-primary">
          New assessment
        </h2>

        {error && (
          <p className="ui-alert ui-alert--danger mb-3">
            {error}
          </p>
        )}

        <form onSubmit={handleSubmit} className="space-y-3">
          <label className="block">
            <span className="mb-1 block uppercase tracking-wide">
              Name *
            </span>

            <input
              required
              maxLength={200}
              placeholder="LSRS Final Assessment"
              value={form.name}
              onChange={set('name')}
              className="w-full"
            />
          </label>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1 block uppercase tracking-wide">
                Target name *
              </span>

              <input
                required
                maxLength={200}
                placeholder="Love & Styles Rental System"
                value={form.target_name}
                onChange={set('target_name')}
                className="w-full"
              />
            </label>

            <label className="block">
              <span className="mb-1 block uppercase tracking-wide">
                Owner / authorizer *
              </span>

              <input
                required
                maxLength={200}
                placeholder="LSRS owners"
                value={form.owner_name}
                onChange={set('owner_name')}
                className="w-full"
              />
            </label>
          </div>

          <label className="block">
            <span className="mb-1 block uppercase tracking-wide">
              Target base URL
            </span>

            <input
              type="url"
              maxLength={2048}
              placeholder="http://target:3000"
              value={form.target_base_url}
              onChange={set('target_base_url')}
              className="w-full"
            />
          </label>

          <label className="block">
            <span className="mb-1 block uppercase tracking-wide">
              Authorization reference *
            </span>

            <input
              required
              maxLength={5000}
              placeholder="signed-authorization-letter.pdf"
              value={form.authorization_reference}
              onChange={set('authorization_reference')}
              className="w-full"
            />
          </label>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1 block uppercase tracking-wide">
                Hosting environment
              </span>

              <input
                maxLength={200}
                placeholder="Docker / local"
                value={form.hosting_environment}
                onChange={set('hosting_environment')}
                className="w-full"
              />
            </label>

            <label className="block">
              <span className="mb-1 block uppercase tracking-wide">
                Description
              </span>

              <input
                maxLength={5000}
                placeholder="Short description"
                value={form.description}
                onChange={set('description')}
                className="w-full"
              />
            </label>
          </div>

          <fieldset>
            <legend className="mb-1 block uppercase tracking-wide">
              Categories
            </legend>

            <div className="flex flex-wrap gap-x-3 gap-y-1">
              {CATEGORIES.map((category) => (
                <label
                  key={category}
                  className="inline-flex items-center gap-1.5"
                >
                  <input
                    type="checkbox"
                    checked={categories.includes(category)}
                    onChange={() => toggleCategory(category)}
                  />

                  <span className="text-text-secondary">
                    {labelize(category)}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              data-variant="outline"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={submitting}
              data-variant="primary"
            >
              {submitting ? 'Creating…' : 'Create'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

export default function Assessments() {
  const navigate = useNavigate()

  const {
    assessments,
    loading,
    error,
    refresh,
    selectAssessment,
  } = useAssessments()

  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('All')
  const [showNew, setShowNew] = useState(false)

  // Filter assessments
  const filtered = assessments.filter((assessment) => {
    const matchSearch =
      !search ||
      assessment.name.toLowerCase().includes(search.toLowerCase())

    const matchStatus =
      statusFilter === 'All' ||
      assessment.status === statusFilter

    return matchSearch && matchStatus
  })

  // Format date
  const fmtDate = (value) => {
    if (!value) return '—'

    return new Date(value).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
    })
  }

  // Handle newly created assessment
  const created = async (assessment) => {
    setShowNew(false)
    await refresh()
    selectAssessment(assessment.id)
    navigate(`/assessments/${assessment.id}`)
  }

  // Open assessment
  const openAssessment = (assessment) => {
    selectAssessment(assessment.id)
    navigate(`/assessments/${assessment.id}`)
  }

  return (
    <div className="ui-page space-y-4">

      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1>Assessments</h1>

        <button
          onClick={() => setShowNew(true)}
          data-variant="primary"
        >
          <Plus className="h-3 w-3" />
          New assessment
        </button>
      </div>

      {/* Search and Filters */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="ui-search-wrapper">
          <Search
            className="ui-search-icon"
            aria-hidden="true"
          />

          <input
            type="search"
            placeholder="Search assessments"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className="ui-search-input"
            style={{ width: '192px' }}
          />
        </div>

        <div className="relative">
          <select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
            className="appearance-none pr-6"
            aria-label="Filter by status"
          >
            {STATUS_OPTS.map((status) => (
              <option key={status} value={status}>
                Status: {status === 'All' ? 'All' : labelize(status)}
              </option>
            ))}
          </select>

          <ChevronDown className="pointer-events-none absolute right-1.5 top-1/2 h-3 w-3 -translate-y-1/2 text-text-muted" />
        </div>
      </div>

      {/* Assessments Table */}
      {loading ? (
        <Spinner className="mt-12" />
      ) : error ? (
        <div className="ui-panel text-center text-text-secondary">
          <p>{error}</p>

          <button
            onClick={refresh}
            className="mt-2"
            data-variant="outline"
          >
            Retry
          </button>
        </div>
      ) : (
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
              <col style={{ width: '22%' }} />
              <col style={{ width: '24%' }} />
              <col style={{ width: '16%' }} />
              <col style={{ width: '21%' }} />
              <col style={{ width: '17%' }} />
            </colgroup>

            {/* Table Headers */}
            <thead>
              <tr>
                {['Name', 'Target', 'Status', 'Authorization', 'Created'].map(
                  (heading) => (
                    <th
                      key={heading}
                      style={{ textAlign: 'center' }}
                    >
                      {heading}
                    </th>
                  )
                )}
              </tr>
            </thead>

            {/* Table Body */}
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="py-10 text-text-muted"
                    style={{ textAlign: 'center' }}
                  >
                    No assessments found.
                  </td>
                </tr>
              ) : (
                filtered.map((assessment) => (
                  <tr
                    key={assessment.id}
                    className="cursor-pointer transition-colors"
                    onClick={() => openAssessment(assessment)}
                  >
                    {/* Assessment Name */}
                    <td
                      className="px-4 py-2.5 font-semibold text-text-primary"
                      style={{ textAlign: 'center' }}
                    >
                      {assessment.name}
                    </td>

                    {/* Target */}
                    <td
                      className="px-4 py-2.5 font-mono text-primary break-all"
                      style={{ textAlign: 'center' }}
                    >
                      {assessment.target_base_url ?? assessment.target_name}
                    </td>

                    {/* Status */}
                    <td
                      className="px-4 py-2.5"
                      style={{ textAlign: 'center' }}
                    >
                      <div className="flex justify-center">
                        <span
                          className={`ui-badge ${
                            assessment.status === 'completed'
                              ? 'ui-badge--success'
                              : assessment.status === 'in_progress'
                                ? 'ui-badge--info'
                                : 'ui-badge--neutral'
                          }`}
                        >
                          {labelize(assessment.status)}
                        </span>
                      </div>
                    </td>

                    {/* Authorization */}
                    <td
                      className="px-4 py-2.5"
                      style={{ textAlign: 'center' }}
                    >
                      <div className="flex justify-center">
                        <span
                          className={`ui-badge ${
                            assessment.authorization_confirmed
                              ? 'ui-badge--success'
                              : 'ui-badge--warning'
                          }`}
                        >
                          {assessment.authorization_confirmed
                            ? 'Confirmed'
                            : 'Not confirmed'}
                        </span>
                      </div>
                    </td>

                    {/* Created Date */}
                    <td
                      className="px-4 py-2.5 text-text-muted"
                      style={{ textAlign: 'center' }}
                    >
                      {fmtDate(assessment.created_at)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* New Assessment Modal */}
      {showNew && (
        <NewAssessmentModal
          onClose={() => setShowNew(false)}
          onCreated={created}
        />
      )}
    </div>
  )
}

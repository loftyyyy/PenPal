import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ClipboardList, Plus, Search, Upload } from 'lucide-react'
import Modal from '../components/common/Modal'
import Spinner from '../components/common/Spinner'
import PageHeader from '../components/common/PageHeader'
import EmptyState from '../components/common/EmptyState'
import DataTable from '../components/common/DataTable'
import Pagination from '../components/common/Pagination'
import usePaged from '../hooks/usePaged'
import { getErrorMessage } from '../utils/errors'
import { labelize } from '../utils/findings'
import { useAssessments } from '../context/assessments'
import { penpalApi } from '../services/penpalApi'
import { AUTH_DOC_ACCEPT, formatBytes, validateAuthorizationFile } from '../utils/authorizationDocument'

const PAGE_SIZE = 10
const STATUS_OPTS = ['All', 'draft', 'ready', 'in_progress', 'in_review', 'completed', 'archived']
const STATUS_COLOR = {
  draft: 'var(--color-text-muted)',
  ready: 'var(--color-info)',
  in_progress: 'var(--color-primary)',
  in_review: 'var(--color-warning)',
  completed: 'var(--color-success)',
  archived: 'var(--color-text-muted)',
}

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
    hosting_environment: '',
  })
  const [categories, setCategories] = useState(['authentication', 'access_control', 'injection'])
  const [authFile, setAuthFile] = useState(null)
  const [fileError, setFileError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const set = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }))

  const toggleCategory = (category) => {
    setCategories((current) => current.includes(category)
      ? current.filter((item) => item !== category)
      : [...current, category])
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setError('')
    const problem = validateAuthorizationFile(authFile)
    setFileError(problem)
    if (problem) return
    setSubmitting(true)
    try {
      const { data } = await penpalApi.createAssessment({
        name: form.name.trim(),
        description: form.description.trim() || null,
        target_name: form.target_name.trim(),
        target_base_url: form.target_base_url.trim() || null,
        owner_name: form.owner_name.trim(),
        authorization_reference: authFile.name,
        hosting_environment: form.hosting_environment.trim() || null,
        selected_categories: categories,
      })
      // The assessment exists now. If the upload fails it can be retried from the assessment page.
      let uploadError = ''
      try {
        await penpalApi.uploadAuthorizationDocument(data.id, authFile)
      } catch (err) {
        uploadError = getErrorMessage(err)
      }
      onCreated(data, uploadError)
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title="New assessment"
      footer={(
        <>
          <button type="button" onClick={onClose} data-variant="outline">Cancel</button>
          <button type="submit" form="new-assessment-form" disabled={submitting} data-variant="primary">
            {submitting ? 'Creating…' : 'Create assessment'}
          </button>
        </>
      )}
    >
      {error && <p role="alert" className="ui-alert ui-alert--danger mb-4 text-danger">{error}</p>}
      <form id="new-assessment-form" onSubmit={handleSubmit} className="space-y-4">
        <p className="text-text-muted">Fields marked optional can be filled in later. The signed letter confirms authorization and unlocks scans.</p>
        <label className="block">
          <span className="mb-1.5 block">Name</span>
          <input required maxLength={200} placeholder="LSRS Final Assessment" value={form.name} onChange={set('name')} className="w-full" />
        </label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1.5 block">Target name</span>
            <input required maxLength={200} placeholder="Love & Styles Rental System" value={form.target_name} onChange={set('target_name')} className="w-full" />
          </label>
          <label className="block">
            <span className="mb-1.5 block">Owner / authorizer</span>
            <input required maxLength={200} placeholder="LSRS owners" value={form.owner_name} onChange={set('owner_name')} className="w-full" />
          </label>
        </div>
        <label className="block">
          <span className="mb-1.5 block">Target base URL <span className="font-normal text-text-muted">(optional)</span></span>
          <input type="url" maxLength={2048} placeholder="http://target:3000" value={form.target_base_url} onChange={set('target_base_url')} className="w-full" />
        </label>
        <div>
          <span id="auth-file-label" className="mb-1.5 block">Signed authorization letter</span>
          <label className="ui-file" data-invalid={fileError ? '' : undefined}>
            <input
              type="file"
              accept={AUTH_DOC_ACCEPT}
              aria-labelledby="auth-file-label"
              aria-describedby="auth-file-hint"
              aria-invalid={fileError ? 'true' : undefined}
              onChange={(event) => {
                const file = event.target.files?.[0] ?? null
                setAuthFile(file)
                setFileError(file ? validateAuthorizationFile(file) : '')
              }}
              className="sr-only"
            />
            <span className="ui-file-name" data-placeholder="Choose a file">{authFile?.name ?? ''}</span>
            <span className="ui-file-icon" title="Choose file">
              <Upload aria-hidden="true" />
            </span>
          </label>
          <span id="auth-file-hint" className={`mt-1 block text-[12px] ${fileError ? 'text-danger' : 'text-text-muted'}`}>
            {fileError || (authFile ? formatBytes(authFile.size) : 'PDF, PNG or JPG, up to 5 MB.')}
          </span>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1.5 block">Hosting environment <span className="font-normal text-text-muted">(optional)</span></span>
            <input maxLength={200} placeholder="Docker / local" value={form.hosting_environment} onChange={set('hosting_environment')} className="w-full" />
          </label>
          <label className="block">
            <span className="mb-1.5 block">Description <span className="font-normal text-text-muted">(optional)</span></span>
            <input maxLength={5000} placeholder="Short description" value={form.description} onChange={set('description')} className="w-full" />
          </label>
        </div>
        <fieldset>
          <legend className="mb-2 block text-[12px] font-medium text-text-secondary">Test categories</legend>
          <div className="grid gap-x-4 gap-y-2 sm:grid-cols-2">
            {CATEGORIES.map((category) => (
              <label key={category} className="inline-flex cursor-pointer items-center gap-2">
                <input type="checkbox" checked={categories.includes(category)} onChange={() => toggleCategory(category)} />
                <span className="text-[13px] text-text-primary">{labelize(category)}</span>
              </label>
            ))}
          </div>
        </fieldset>
      </form>
    </Modal>
  )
}

export default function Assessments() {
  const navigate = useNavigate()
  const { assessments, loading, error, refresh, selectAssessment } = useAssessments()
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('All')
  const [showNew, setShowNew] = useState(false)

  const filtered = assessments.filter((assessment) => {
    const matchSearch = !search || assessment.name.toLowerCase().includes(search.toLowerCase())
    const matchStatus = statusFilter === 'All' || assessment.status === statusFilter
    return matchSearch && matchStatus
  })

  const { page, setPage, pageItems } = usePaged(filtered, PAGE_SIZE, `${search}|${statusFilter}`)

  const fmtDate = (value) => {
    if (!value) return '—'
    return new Date(value).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
  }

  const created = async (assessment, uploadError = '') => {
    setShowNew(false)
    await refresh()
    selectAssessment(assessment.id)
    navigate(`/assessments/${assessment.id}`, { state: uploadError ? { uploadError } : null })
  }

  return (
    <div className="ui-page space-y-5">
      <PageHeader
        title="Assessments"
        description="Each assessment holds its own scope, scans, findings and reports."
        actions={(
          <button onClick={() => setShowNew(true)} data-variant="primary">
            <Plus aria-hidden="true" /> New assessment
          </button>
        )}
      />

      <div className="flex flex-wrap items-center gap-2">
        <div className="ui-search-wrapper w-full sm:w-64">
          <Search className="ui-search-icon" aria-hidden="true" />
          <input
            type="search"
            placeholder="Search assessments"
            aria-label="Search assessments"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className="ui-search-input w-full"
          />
        </div>
        <select aria-label="Filter by status" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
          {STATUS_OPTS.map((status) => <option key={status} value={status}>{status === 'All' ? 'All statuses' : labelize(status)}</option>)}
        </select>
      </div>

      {loading ? <Spinner className="mt-12" /> : error ? (
        <div className="ui-card">
          <EmptyState title="Couldn’t load assessments" action={<button onClick={refresh} data-variant="outline">Try again</button>}>
            {error}
          </EmptyState>
        </div>
      ) : filtered.length === 0 ? (
        <div className="ui-card">
          <EmptyState
            icon={ClipboardList}
            title={assessments.length === 0 ? 'No assessments yet' : 'No assessments match'}
            action={assessments.length === 0 && (
              <button onClick={() => setShowNew(true)} data-variant="outline">
                <Plus aria-hidden="true" /> New assessment
              </button>
            )}
          >
            {assessments.length === 0
              ? 'Create one to define scope and start testing.'
              : 'Try a different search or status.'}
          </EmptyState>
        </div>
      ) : (
        <DataTable
          tableClassName="table-fixed min-w-180"
          footer={<Pagination page={page} pageSize={PAGE_SIZE} total={filtered.length} onPageChange={setPage} />}
        >
          {/* Four equal columns so the gaps between them are even. */}
          <colgroup><col className="w-1/4" /><col className="w-1/4" /><col className="w-1/4" /><col className="w-1/4" /></colgroup>
          <thead>
            <tr>
              <th>Name</th>
              <th>Status</th>
              <th>Authorization</th>
              <th>Created</th>
            </tr>
          </thead>
          <tbody>
            {pageItems.map((assessment) => (
              <tr
                key={assessment.id}
                className="cursor-pointer"
                onClick={() => { selectAssessment(assessment.id); navigate(`/assessments/${assessment.id}`) }}
              >
                <td>
                  <p className="truncate font-medium text-text-primary">{assessment.name}</p>
                  <p className="truncate font-mono text-[12px] text-text-muted">{assessment.target_base_url ?? assessment.target_name}</p>
                </td>
                <td>
                  <span className="ui-dot whitespace-nowrap" style={{ '--dot': STATUS_COLOR[assessment.status] }}>
                    {labelize(assessment.status)}
                  </span>
                </td>
                <td className="whitespace-nowrap">
                  {assessment.authorization_confirmed
                    ? <span className="ui-dot" style={{ '--dot': 'var(--color-success)' }}>Confirmed</span>
                    : <span className="ui-dot text-warning" style={{ '--dot': 'var(--color-warning)' }}>Not confirmed</span>}
                </td>
                <td className="whitespace-nowrap tabular text-text-muted">{fmtDate(assessment.created_at)}</td>
              </tr>
            ))}
          </tbody>
        </DataTable>
      )}

      {showNew && <NewAssessmentModal onClose={() => setShowNew(false)} onCreated={created} />}
    </div>
  )
}
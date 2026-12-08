import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import Spinner from '../components/common/Spinner'
import { getErrorMessage } from '../utils/errors'
import { useAssessments } from '../context/AssessmentContext'
import { penpalApi } from '../services/penpalApi'
import { labelize } from '../utils/findings'

const SEV_OPTS = ['critical', 'high', 'medium', 'low', 'info']
const CAT_OPTS = [
  'injection',
  'authentication',
  'session_management',
  'security_configuration',
  'information_disclosure',
  'access_control',
  'exposed_files',
  'business_logic',
  'uncategorized',
]

export default function ManualFinding() {
  const navigate = useNavigate()
  const { assessmentId, selectedAssessment, loading: assessmentsLoading } = useAssessments()
  const [form, setForm] = useState({
    title: '',
    severity: 'medium',
    category: 'uncategorized',
    description: '',
    affected_url: '',
    http_method: '',
    parameter: '',
    cwe: '',
    owasp_category: '',
  })
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  const set = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }))

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (!assessmentId) return
    setError('')
    setSubmitting(true)
    try {
      const { data } = await penpalApi.createFinding(assessmentId, {
        title: form.title.trim(),
        description: form.description.trim() || null,
        category: form.category,
        severity: form.severity,
        affected_url: form.affected_url.trim() || null,
        http_method: form.http_method.trim() || null,
        parameter: form.parameter.trim() || null,
        cwe: form.cwe.trim() || null,
        owasp_category: form.owasp_category.trim() || null,
      })
      navigate(`/findings/${data.id}`)
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  if (assessmentsLoading) return <Spinner className="mt-16" />
  if (!assessmentId) {
    return (
      <div className="ui-page ui-panel text-center text-text-secondary">
        <p>No assessment selected.</p>
        <Link to="/assessments" className="ui-button mt-3" data-variant="primary">Choose an assessment</Link>
      </div>
    )
  }

  return (
    <div className="ui-page mx-auto max-w-2xl space-y-4">
      <div>
        <p className="ui-caption mb-1">
          <Link to="/findings" className="hover:text-primary">Findings</Link> / New
        </p>
        <h1>Manual finding</h1>
        <p className="ui-caption mt-0.5">{selectedAssessment?.name}</p>
      </div>

      {error && <div className="ui-alert ui-alert--danger">{error}</div>}

      <form onSubmit={handleSubmit} className="ui-panel space-y-4">
        <label className="block">
          <span className="mb-1 block">Title *</span>
          <input required maxLength={500} value={form.title} onChange={set('title')} placeholder="Staff can open user management" className="w-full" />
        </label>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1 block">Tool severity *</span>
            <select required value={form.severity} onChange={set('severity')} className="w-full">
              {SEV_OPTS.map((severity) => <option key={severity} value={severity}>{labelize(severity)}</option>)}
            </select>
          </label>
          <label className="block">
            <span className="mb-1 block">Category</span>
            <select value={form.category} onChange={set('category')} className="w-full">
              {CAT_OPTS.map((category) => <option key={category} value={category}>{labelize(category)}</option>)}
            </select>
          </label>
        </div>

        <label className="block">
          <span className="mb-1 block">Description</span>
          <textarea rows={4} maxLength={10000} value={form.description} onChange={set('description')} placeholder="What was found and how it was found." className="w-full" />
        </label>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1 block">Affected URL</span>
            <input maxLength={2048} value={form.affected_url} onChange={set('affected_url')} placeholder="/account/edit?id=2" className="w-full" />
          </label>
          <label className="block">
            <span className="mb-1 block">HTTP method</span>
            <input maxLength={20} value={form.http_method} onChange={set('http_method')} placeholder="GET" className="w-full" />
          </label>
          <label className="block">
            <span className="mb-1 block">Parameter</span>
            <input maxLength={200} value={form.parameter} onChange={set('parameter')} placeholder="id" className="w-full" />
          </label>
          <label className="block">
            <span className="mb-1 block">CWE</span>
            <input maxLength={50} value={form.cwe} onChange={set('cwe')} placeholder="CWE-639" className="w-full" />
          </label>
          <label className="block sm:col-span-2">
            <span className="mb-1 block">OWASP category</span>
            <input maxLength={100} value={form.owasp_category} onChange={set('owasp_category')} placeholder="A01:2021 Broken Access Control" className="w-full" />
          </label>
        </div>

        <div className="flex justify-end gap-3 pt-2">
          <button type="button" onClick={() => navigate('/findings')} data-variant="outline">Cancel</button>
          <button type="submit" disabled={submitting} data-variant="primary">
            {submitting ? 'Saving…' : 'Save finding'}
          </button>
        </div>
      </form>
    </div>
  )
}

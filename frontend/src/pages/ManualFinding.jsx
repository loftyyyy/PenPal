import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Spinner from '../components/common/Spinner'
import PageHeader from '../components/common/PageHeader'
import { NoAssessment } from '../components/common/EmptyState'
import { getErrorMessage } from '../utils/errors'
import { useAssessments } from '../context/assessments'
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
  if (!assessmentId) return <NoAssessment />

  return (
    <div className="ui-page mx-auto max-w-3xl space-y-6">
      <PageHeader
        crumbs={[{ label: 'Findings', to: '/findings' }, { label: 'New' }]}
        title="Add a finding"
        description={`Record something you found by hand in ${selectedAssessment?.name ?? 'this assessment'}. It starts as pending until verified.`}
      />

      {error && <div role="alert" className="ui-alert ui-alert--danger text-danger">{error}</div>}

      <form onSubmit={handleSubmit} className="ui-card">
        <section className="space-y-4 p-5">
          <h2 className="ui-section-heading">What you found</h2>
          <label className="block">
            <span className="mb-1.5 block">Title</span>
            <input required maxLength={500} value={form.title} onChange={set('title')} placeholder="Staff can open user management" className="w-full" />
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1.5 block">Initial severity</span>
              <select required value={form.severity} onChange={set('severity')} className="w-full">
                {SEV_OPTS.map((severity) => <option key={severity} value={severity}>{labelize(severity)}</option>)}
              </select>
            </label>
            <label className="block">
              <span className="mb-1.5 block">Category</span>
              <select value={form.category} onChange={set('category')} className="w-full">
                {CAT_OPTS.map((category) => <option key={category} value={category}>{labelize(category)}</option>)}
              </select>
            </label>
          </div>
          <label className="block">
            <span className="mb-1.5 block">Description <span className="font-normal text-text-muted">(optional)</span></span>
            <textarea rows={5} maxLength={10000} value={form.description} onChange={set('description')} placeholder="What you saw, how you reproduced it, and why it matters." className="w-full" />
          </label>
        </section>

        <section className="space-y-4 border-t border-border p-5">
          <h2 className="ui-section-heading">Where it happens</h2>
          <label className="block">
            <span className="mb-1.5 block">Affected URL <span className="font-normal text-text-muted">(optional)</span></span>
            <input maxLength={2048} value={form.affected_url} onChange={set('affected_url')} placeholder="/account/edit?id=2" className="w-full font-mono" />
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1.5 block">HTTP method <span className="font-normal text-text-muted">(optional)</span></span>
              <input maxLength={20} value={form.http_method} onChange={set('http_method')} placeholder="GET" className="w-full font-mono" />
            </label>
            <label className="block">
              <span className="mb-1.5 block">Parameter <span className="font-normal text-text-muted">(optional)</span></span>
              <input maxLength={200} value={form.parameter} onChange={set('parameter')} placeholder="id" className="w-full font-mono" />
            </label>
          </div>
        </section>

        <section className="space-y-4 border-t border-border p-5">
          <h2 className="ui-section-heading">Classification</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1.5 block">CWE <span className="font-normal text-text-muted">(optional)</span></span>
              <input maxLength={50} value={form.cwe} onChange={set('cwe')} placeholder="CWE-639" className="w-full" />
            </label>
            <label className="block">
              <span className="mb-1.5 block">OWASP category <span className="font-normal text-text-muted">(optional)</span></span>
              <input maxLength={100} value={form.owasp_category} onChange={set('owasp_category')} placeholder="A01:2021 Broken Access Control" className="w-full" />
            </label>
          </div>
        </section>

        <div className="flex justify-end gap-2 border-t border-border px-5 py-3">
          <button type="button" onClick={() => navigate('/findings')} data-variant="outline">Cancel</button>
          <button type="submit" disabled={submitting} data-variant="primary">
            {submitting ? 'Saving…' : 'Save finding'}
          </button>
        </div>
      </form>
    </div>
  )
}

import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Spinner from '../components/common/Spinner'
import { getErrorMessage } from '../utils/errors'
import { useAssessments } from '../context/AssessmentContext'
import { penpalApi } from '../services/penpalApi'
import { labelize } from '../utils/findings'

export default function AiSummary() {
  const { assessmentId, selectedAssessment, loading: assessmentsLoading } = useAssessments()
  const [status, setStatus] = useState(null)
  const [summary, setSummary] = useState(null)
  const [text, setText] = useState('')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')

  const load = async () => {
    if (!assessmentId) {
      setStatus(null)
      setSummary(null)
      setLoading(false)
      return
    }
    setLoading(true)
    setError('')
    try {
      const [statusResponse, summaryResponse] = await Promise.all([
        penpalApi.aiStatus(assessmentId),
        penpalApi.summary(assessmentId),
      ])
      setStatus(statusResponse.data)
      setSummary(summaryResponse.data)
      setText(summaryResponse.data?.latest?.text ?? '')
    } catch (e) {
      setError(getErrorMessage(e))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [assessmentId]) // eslint-disable-line

  const runBulk = async () => {
    setBusy('bulk')
    try {
      await penpalApi.bulkAnalyze(assessmentId, { only_unanalyzed: true })
      await load()
    } catch (e) {
      alert(getErrorMessage(e))
    } finally {
      setBusy('')
    }
  }

  const generate = async () => {
    setBusy('generate')
    try {
      await penpalApi.generateSummary(assessmentId)
      await load()
    } catch (e) {
      alert(getErrorMessage(e))
    } finally {
      setBusy('')
    }
  }

  const save = async () => {
    if (!summary?.latest) return
    setBusy('save')
    try {
      await penpalApi.editSummary(summary.latest.id, text.trim())
      await load()
    } catch (e) {
      alert(getErrorMessage(e))
    } finally {
      setBusy('')
    }
  }

  const approve = async () => {
    if (!summary?.latest) return
    setBusy('approve')
    try {
      await penpalApi.approveSummary(summary.latest.id)
      await load()
    } catch (e) {
      alert(getErrorMessage(e))
    } finally {
      setBusy('')
    }
  }

  if (assessmentsLoading || loading) return <Spinner className="mt-16" />
  if (!assessmentId) {
    return (
      <div className="ui-page ui-panel text-center text-text-secondary">
        <p>No assessment selected.</p>
        <Link to="/assessments" className="ui-button mt-3" data-variant="primary">Choose an assessment</Link>
      </div>
    )
  }
  if (error) return <div className="ui-page ui-panel text-center text-text-secondary">{error}</div>

  const latest = summary?.latest
  const job = status?.job

  return (
    <div className="ui-page space-y-4">
      <div>
        <h1>AI & summary</h1>
        <p className="ui-caption mt-0.5">{selectedAssessment?.name}</p>
      </div>

      <div className="grid gap-3 lg:grid-cols-2">
        <div className="ui-panel">
          <p className="ui-section-heading mb-3">AI coverage</p>
          <div className="grid grid-cols-2 gap-2">
            {[
              ['Findings', status?.total_findings ?? 0],
              ['Interpreted', status?.findings_with_interpretation ?? 0],
              ['Remediation', status?.findings_with_remediation ?? 0],
              ['Pending', status?.pending_findings ?? 0],
            ].map(([label, value]) => (
              <div key={label}>
                <p className="ui-caption">{label}</p>
                <p className="text-text-primary">{value}</p>
              </div>
            ))}
          </div>
          {job && (
            <p className="ui-caption mt-2">Job #{job.id}: {job.status} · {job.processed}/{job.total} processed · {job.failed} failed</p>
          )}
          <div className="mt-3 flex gap-2">
            <button onClick={runBulk} disabled={!!busy || job?.status === 'running'} data-variant="primary">
              {busy === 'bulk' ? 'Queueing…' : 'Analyze unanalyzed'}
            </button>
            <button onClick={load} data-variant="outline">Refresh</button>
          </div>
        </div>

        <div className="ui-panel">
          <p className="ui-section-heading mb-3">Assessment summary</p>
          <div className="flex flex-wrap items-center gap-2">
            <button onClick={generate} disabled={!!busy} data-variant="primary">{busy === 'generate' ? 'Generating…' : 'Generate draft'}</button>
            <span className="ui-caption">{latest ? `${latest.status} · ${latest.provider}/${latest.model}` : 'No summary yet'}</span>
          </div>
        </div>
      </div>

      <div className="ui-panel space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="ui-section-heading">Summary text</p>
          {latest && <span className="ui-caption">Overall risk: {latest.overall_risk ? labelize(latest.overall_risk) : '—'}</span>}
        </div>
        {!latest ? (
          <p className="text-text-secondary">Generate a draft from confirmed findings, then review and approve it.</p>
        ) : (
          <>
            <textarea
              rows={12}
              maxLength={6000}
              value={text}
              onChange={(event) => setText(event.target.value)}
              className="w-full"
            />
            <div className="flex flex-wrap gap-2">
              <button onClick={save} disabled={!!busy || !text.trim() || text === latest.text} data-variant="outline">
                {busy === 'save' ? 'Saving…' : 'Save edits'}
              </button>
              {latest.status !== 'approved' ? (
                <button onClick={approve} disabled={!!busy || text !== latest.text} data-variant="primary">
                  {busy === 'approve' ? 'Approving…' : 'Approve summary'}
                </button>
              ) : <span className="ui-badge ui-badge--success">Approved summary in use</span>}
            </div>
            {text !== latest.text && <p className="ui-caption">Save edits before approving.</p>}
          </>
        )}
      </div>
    </div>
  )
}

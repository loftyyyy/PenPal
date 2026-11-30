import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Sparkles } from 'lucide-react'
import api from '../services/api'
import Spinner from '../components/common/Spinner'
import AiAnalysisOutput from '../components/findings/AiAnalysisOutput'
import { getErrorMessage } from '../utils/errors'
import { labelize } from '../utils/findings'
import { penpalApi } from '../services/penpalApi'
import { useAssessments } from '../context/AssessmentContext'

const SEV_OPTS = ['critical', 'high', 'medium', 'low', 'info']
const AI_RISK_ESTIMATE = {
  info: [1, 1],
  low: [2, 2],
  medium: [3, 3],
  high: [4, 4],
  critical: [5, 5],
}
const DECISIONS = [
  { value: 'confirmed', label: 'Confirmed' },
  { value: 'false_positive', label: 'False positive' },
  { value: 'needs_retest', label: 'Needs retest' },
]
const SEV_TEXT = {
  critical: 'text-sev-critical',
  high: 'text-sev-high',
  medium: 'text-sev-medium',
  low: 'text-sev-low',
  info: 'text-sev-info',
}

function downloadUrlPath(url) {
  return url?.startsWith('/api/v1') ? url.slice('/api/v1'.length) : url
}

export default function FindingDetail() {
  const { id } = useParams()
  const { selectedAssessment } = useAssessments()
  const [finding, setFinding] = useState(null)
  const [evidence, setEvidence] = useState([])
  const [analyses, setAnalyses] = useState([])
  const [matrix, setMatrix] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [decision, setDecision] = useState('confirmed')
  const [likelihood, setLikelihood] = useState('')
  const [impact, setImpact] = useState('')
  const [remediation, setRemediation] = useState('')
  const [reason, setReason] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [analyzing, setAnalyzing] = useState(false)

  const load = async () => {
    setLoading(true)
    setError('')
    try {
      const [detail, proof, ai, severityMatrix] = await Promise.all([
        penpalApi.finding(id),
        penpalApi.evidence(id),
        penpalApi.analyses(id),
        penpalApi.severityMatrix().catch(() => null),
      ])
      const item = detail.data
      setFinding(item)
      setEvidence(proof.data ?? [])
      setAnalyses(ai.data ?? [])
      setMatrix(severityMatrix?.data ?? null)
      setDecision(item.verification_status === 'pending' ? 'confirmed' : item.verification_status)
      setLikelihood(item.likelihood ?? '')
      setImpact(item.impact ?? '')
      setRemediation(item.final_remediation ?? '')
      setReason(item.rejection_reason ?? '')
    } catch (e) {
      setError(getErrorMessage(e))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [id]) // eslint-disable-line

  const verify = async (event) => {
    event.preventDefault()
    if (decision === 'confirmed' && (!likelihood || !impact)) {
      alert('Likelihood and impact are required to confirm a finding.')
      return
    }
    if (decision === 'false_positive' && reason.trim().length < 10) {
      alert('False-positive reason must be at least 10 characters.')
      return
    }
    setSubmitting(true)
    try {
      const payload = {
        decision,
        likelihood: decision === 'false_positive' || !likelihood ? null : Number(likelihood),
        impact: decision === 'false_positive' || !impact ? null : Number(impact),
        final_remediation: decision === 'confirmed' ? (remediation.trim() || null) : null,
        reason: decision === 'confirmed' ? null : (reason.trim() || null),
      }
      const { data } = await penpalApi.verifyFinding(id, payload)
      setFinding(data)
    } catch (e) {
      alert(getErrorMessage(e))
    } finally {
      setSubmitting(false)
    }
  }

  const analyze = async () => {
    setAnalyzing(true)
    try {
      await penpalApi.analyzeFinding(id)
      await load()
    } catch (e) {
      alert(getErrorMessage(e))
    } finally {
      setAnalyzing(false)
    }
  }

  const downloadEvidence = async (item) => {
    try {
      const response = await api.get(downloadUrlPath(item.download_url), { responseType: 'blob' })
      const url = URL.createObjectURL(response.data)
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = item.filename ?? 'evidence'
      anchor.click()
      URL.revokeObjectURL(url)
    } catch (e) {
      alert(getErrorMessage(e))
    }
  }

  if (loading) return <Spinner className="mt-20" />
  if (error) return <div className="ui-page ui-panel text-center text-text-secondary">{error}</div>
  if (!finding) return null

  const finalSev = finding.final_severity
  const canSubmit = decision === 'confirmed'
    ? Boolean(likelihood && impact)
    : decision === 'false_positive'
      ? reason.trim().length >= 10
      : true

  const latestInterpret = analyses.find(
    (analysis) => analysis.function === 'interpret' && analysis.output && typeof analysis.output === 'object',
  )
  const aiOutput = latestInterpret?.output
  const aiEstimate = AI_RISK_ESTIMATE[aiOutput?.suggested_severity]
  const likelihoodLabels = matrix?.likelihood?.labels ?? {}
  const impactLabels = matrix?.impact?.labels ?? {}
  const score = likelihood && impact ? Number(likelihood) * Number(impact) : null

  return (
    <div className="ui-page space-y-4">
      <div>
        <p className="ui-caption mb-1">
          <Link to="/findings" className="hover:text-primary">Findings</Link>
          {' / '}
          <span className="text-text-primary">#{finding.id}</span>
        </p>
        <h1>{finding.title}</h1>
        <div className="mt-2 flex flex-wrap gap-2">
          <span className="ui-badge ui-badge--neutral">{labelize(finding.category)}</span>
          <span className="ui-badge ui-badge--neutral">{labelize(finding.source)}</span>
          {finding.owasp_category && <span className="ui-badge ui-badge--neutral">{finding.owasp_category}</span>}
          {finding.cwe && <span className="ui-badge ui-badge--neutral">{finding.cwe}</span>}
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
        <div className="space-y-4">
          <div className="ui-panel">
            <p className="ui-section-heading mb-3">Details</p>
            <dl className="grid grid-cols-2 gap-3 text-text-secondary">
              <div><dt className="ui-caption">Affected URL</dt><dd className="break-all font-mono text-text-primary">{finding.affected_url ?? '—'}</dd></div>
              <div><dt className="ui-caption">HTTP method</dt><dd className="text-text-primary">{finding.http_method ?? '—'}</dd></div>
              <div><dt className="ui-caption">Parameter</dt><dd className="text-text-primary">{finding.parameter ?? '—'}</dd></div>
              <div><dt className="ui-caption">Scan</dt><dd className="text-text-primary">{finding.scan_id ? `#${finding.scan_id}` : 'Manual'}</dd></div>
              <div><dt className="ui-caption">First seen</dt><dd className="text-text-primary">{new Date(finding.first_seen_at).toLocaleString()}</dd></div>
              <div><dt className="ui-caption">Last seen</dt><dd className="text-text-primary">{new Date(finding.last_seen_at).toLocaleString()}</dd></div>
            </dl>
            {finding.description && <p className="mt-3 whitespace-pre-wrap text-text-secondary">{finding.description}</p>}
            {finding.rejection_reason && <p className="ui-alert ui-alert--warning mt-3">{finding.rejection_reason}</p>}
          </div>

          <div className="ui-panel">
            <div className="mb-3 flex items-center justify-between gap-2">
              <p className="ui-section-heading">Evidence</p>
              <span className="ui-caption">{selectedAssessment?.name}</span>
            </div>
            {evidence.length === 0 ? (
              <p className="text-text-secondary">No evidence attached.</p>
            ) : (
              <div className="space-y-2">
                {evidence.map((item) => (
                  <div key={item.id} className="ui-panel" style={{ background: 'var(--color-surface-elevated)' }}>
                    <div className="mb-1 flex items-center justify-between gap-2">
                      <span className="ui-badge ui-badge--info">{labelize(item.type)}</span>
                      {item.has_file && item.download_url && (
                        <button onClick={() => downloadEvidence(item)} data-variant="outline">Download</button>
                      )}
                    </div>
                    {item.content && <pre className="ui-code max-h-64 overflow-auto whitespace-pre-wrap break-all">{item.content}</pre>}
                    {item.filename && <p className="mono mt-1 text-text-muted">{item.filename}</p>}
                    {item.sha256 && <p className="mt-1 break-all text-text-muted">SHA-256 {item.sha256}</p>}
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="ui-panel">
            <div className="mb-3 flex items-center justify-between gap-2">
              <p className="ui-section-heading">AI analysis</p>
              <button onClick={analyze} disabled={analyzing} data-variant="outline">
                <Sparkles className="h-3.5 w-3.5" /> {analyzing ? 'Analyzing…' : 'Analyze'}
              </button>
            </div>
            {analyses.length === 0 ? (
              <p className="text-text-secondary">No AI analyses yet.</p>
            ) : (
              <div className="space-y-2">
                {[...analyses].reverse().map((analysis) => (
                  <div key={analysis.id} className="ui-panel" style={{ background: 'var(--color-surface-elevated)' }}>
                    <AiAnalysisOutput analysis={analysis} />
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="space-y-4">
          <div className="ui-panel">
            <p className="ui-section-heading mb-3">Severity</p>
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="ui-severity-cell">
                <p className="mb-1 text-xs text-muted">Tool</p>
                <p className={`text-sm font-semibold capitalize ${SEV_TEXT[finding.tool_severity] ?? 'text-secondary'}`}>{finding.tool_severity ?? 'N/A'}</p>
              </div>
              <div className={`ui-severity-cell ${finding.ai_suggested_severity ? 'ui-severity-cell--ai' : ''}`}>
                <p className="mb-1 text-xs text-muted">AI</p>
                <p className={`text-sm font-semibold capitalize ${SEV_TEXT[finding.ai_suggested_severity] ?? 'text-secondary'}`}>{finding.ai_suggested_severity ?? 'N/A'}</p>
              </div>
              <div className="ui-severity-cell">
                <p className="mb-1 text-xs text-muted">Final</p>
                <p className={`text-sm font-semibold capitalize ${SEV_TEXT[finalSev] ?? 'text-secondary'}`}>{finalSev ?? 'Not set'}</p>
              </div>
            </div>
            {finding.likelihood && finding.impact && (
              <p className="ui-caption mt-2">Score {finding.likelihood} × {finding.impact} = {finding.likelihood * finding.impact}; final severity is server-computed.</p>
            )}
          </div>

          <form onSubmit={verify} className="ui-panel space-y-3">
            <p className="ui-section-heading">Verification</p>

            <div className="ui-alert ui-alert--info space-y-2">
              {aiOutput ? (
                <>
                  <p>
                    AI suggests <strong>{labelize(aiOutput.suggested_severity) || 'no severity'}</strong>
                    {aiOutput.confidence ? ` with ${aiOutput.confidence} confidence` : ''}.
                    {typeof aiOutput.likely_false_positive === 'boolean'
                      ? aiOutput.likely_false_positive ? ' It may be a false positive.' : ' It is not flagged as a false positive.'
                      : ''}
                  </p>
                  {aiOutput.severity_rationale && <p className="ui-caption">{aiOutput.severity_rationale}</p>}
                  <p className="ui-caption">
                    AI cannot currently suggest Likelihood or Impact: the interpret schema returns only
                    severity. Set both yourself from the evidence.
                  </p>
                  {aiEstimate && (
                    <button
                      type="button"
                      data-variant="outline"
                      onClick={() => {
                        setLikelihood(String(aiEstimate[0]))
                        setImpact(String(aiEstimate[1]))
                      }}
                    >
                      Use {aiEstimate[0]} × {aiEstimate[1]} estimate
                    </button>
                  )}
                  {aiEstimate && (
                    <p className="ui-caption">
                      That estimate is a fixed mapping from AI severity, not an AI prediction of
                      Likelihood or Impact. Review or change it before confirming.
                    </p>
                  )}
                </>
              ) : (
                <p className="ui-caption">
                  Run Analyze for an advisory severity rationale. Likelihood and Impact are always
                  set by a human.
                </p>
              )}
            </div>

            <label className="block">
              <span className="mb-1 block">Decision</span>
              <select value={decision} onChange={(e) => setDecision(e.target.value)} className="w-full">
                {DECISIONS.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
              </select>
            </label>
            <div className="grid grid-cols-2 gap-2">
              <label className="block">
                <span className="mb-1 block">Likelihood</span>
                <select value={likelihood} disabled={decision === 'false_positive'} onChange={(e) => setLikelihood(e.target.value)} className="w-full">
                  <option value="">Not set</option>
                  {[1, 2, 3, 4, 5].map((value) => (
                    <option key={value} value={value}>
                      {value}{likelihoodLabels[value] ? ` — ${labelize(likelihoodLabels[value])}` : ''}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="mb-1 block">Impact</span>
                <select value={impact} disabled={decision === 'false_positive'} onChange={(e) => setImpact(e.target.value)} className="w-full">
                  <option value="">Not set</option>
                  {[1, 2, 3, 4, 5].map((value) => (
                    <option key={value} value={value}>
                      {value}{impactLabels[value] ? ` — ${labelize(impactLabels[value])}` : ''}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="ui-caption space-y-1">
              {matrix?.likelihood?.labels && matrix?.impact?.labels ? (
                <p>
                  Likelihood: 1 {labelize(matrix.likelihood.labels[1])} to 5 {labelize(matrix.likelihood.labels[5])}.
                  Impact: 1 {labelize(matrix.impact.labels[1])} to 5 {labelize(matrix.impact.labels[5])}.
                </p>
              ) : (
                <p>Both scales run from 1 (lowest) to 5 (highest); scale labels are unavailable.</p>
              )}
              {matrix?.thresholds?.length > 0 && (
                <p>
                  Server score bands:{' '}
                  {matrix.thresholds.map((band) => `${band.min_score}–${band.max_score} ${labelize(band.severity)}`).join(' · ')}.
                </p>
              )}
              {score !== null && <p>Score {likelihood} × {impact} = {score}; the server assigns final severity.</p>}
            </div>
            {decision === 'confirmed' && (
              <label className="block">
                <span className="mb-1 block">Final remediation</span>
                <textarea rows={3} value={remediation} onChange={(e) => setRemediation(e.target.value)} placeholder="Leave empty only if an AI remediation exists." className="w-full" />
              </label>
            )}
            {decision !== 'confirmed' && (
              <label className="block">
                <span className="mb-1 block">{decision === 'false_positive' ? 'Reason (required, 10+ chars)' : 'Note'}</span>
                <textarea rows={3} value={reason} onChange={(e) => setReason(e.target.value)} className="w-full" />
              </label>
            )}
            <button type="submit" disabled={!canSubmit || submitting} className="w-full" data-variant="primary">
              {submitting ? 'Saving…' : 'Save verification'}
            </button>
            <p className="ui-caption">AI never sets final severity or verification state.</p>
          </form>

          <div className="ui-panel">
            <p className="ui-section-heading mb-2">Severity options</p>
            <p className="ui-caption">{SEV_OPTS.map(labelize).join(' · ')}</p>
          </div>
        </div>
      </div>
    </div>
  )
}

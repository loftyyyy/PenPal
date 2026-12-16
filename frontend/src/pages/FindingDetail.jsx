import { useEffect, useEffectEvent, useState } from 'react'
import { useParams } from 'react-router-dom'
import { Download, FileSearch, Loader2, Sparkles } from 'lucide-react'
import api from '../services/api'
import Spinner from '../components/common/Spinner'
import PageHeader from '../components/common/PageHeader'
import EmptyState from '../components/common/EmptyState'
import AiAnalysisOutput from '../components/findings/AiAnalysisOutput'
import { getErrorMessage } from '../utils/errors'
import { labelize, sourceLabel } from '../utils/findings'
import { penpalApi } from '../services/penpalApi'
import { useAssessments } from '../context/assessments'
import Card, { Panel } from '../components/common/Card'
import Pagination from '../components/common/Pagination'
import usePaged from '../hooks/usePaged'
import ClampText from '../components/common/ClampText'
import { SeverityLabel, StatusLabel } from '../components/findings/FindingLabels'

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

const FUNCTION_ORDER = { interpret: 0, remediate: 1, summary: 2 }

const fmtDate = (value) => (value
  ? new Date(value).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })
  : '—')

function bandFor(score, matrix) {
  return matrix?.thresholds?.find((band) => score >= band.min_score && score <= band.max_score)?.severity ?? null
}

function downloadUrlPath(url) {
  return url?.startsWith('/api/v1') ? url.slice('/api/v1'.length) : url
}

export default function FindingDetail() {
  const { id } = useParams()
  useAssessments()
  const [finding, setFinding] = useState(null)
  const [evidence, setEvidence] = useState([])
  const evidencePaging = usePaged(evidence, 5, id)
  const [analyses, setAnalyses] = useState([])
  const [matrix, setMatrix] = useState(null)
  const [reloading, setReloading] = useState(false)
  const [loadedFor, setLoadedFor] = useState(null)
  const [error, setError] = useState('')
  const [decision, setDecision] = useState('confirmed')
  const [likelihood, setLikelihood] = useState('')
  const [impact, setImpact] = useState('')
  const [remediation, setRemediation] = useState('')
  const [reason, setReason] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [analyzing, setAnalyzing] = useState(false)
  const [formError, setFormError] = useState('')
  const [actionError, setActionError] = useState('')
  const [savedAt, setSavedAt] = useState(null)

  // The API returns analyses newest first. The latest run of each kind stays
  // visible; earlier analyses are paginated below it (one run per page).
  const seenFunctions = new Set()
  const currentAnalyses = []
  const olderAnalyses = []
  for (const analysis of analyses) {
    if (seenFunctions.has(analysis.function)) olderAnalyses.push(analysis)
    else {
      seenFunctions.add(analysis.function)
      currentAnalyses.push(analysis)
    }
  }
  currentAnalyses.sort((a, b) => (FUNCTION_ORDER[a.function] ?? 9) - (FUNCTION_ORDER[b.function] ?? 9))
  const olderPaged = usePaged(
    olderAnalyses,
    2,
    `${id}:${analyses[0]?.id ?? 'none'}`,
  )

  // Fetches everything for this finding; state is only written once the requests settle.
  const fetchAll = () => Promise.all([
    penpalApi.finding(id),
    penpalApi.evidence(id),
    penpalApi.analyses(id),
    penpalApi.severityMatrix().catch(() => null),
  ]).then(
    ([detail, proof, ai, severityMatrix]) => {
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
      setError('')
    },
  )
    .catch((e) => setError(getErrorMessage(e)))
    .finally(() => setLoadedFor(id))

  const load = async () => {
    setReloading(true)
    try {
      await fetchAll()
    } finally {
      setReloading(false)
    }
  }

  const loadForId = useEffectEvent(() => fetchAll())
  useEffect(() => { loadForId() }, [id])

  const verify = async (event) => {
    event.preventDefault()
    setFormError('')
    if (decision === 'confirmed' && (!likelihood || !impact)) {
      setFormError('Set likelihood and impact to confirm a finding.')
      return
    }
    if (decision === 'false_positive' && reason.trim().length < 10) {
      setFormError('Give a reason of at least 10 characters.')
      return
    }
    setSubmitting(true)
    setSavedAt(null)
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
      setSavedAt(new Date())
    } catch (e) {
      setFormError(getErrorMessage(e))
    } finally {
      setSubmitting(false)
    }
  }

  const analyze = async () => {
    setAnalyzing(true)
    setActionError('')
    try {
      if (analyses.length > 0) {
        await penpalApi.analyzeFinding(id, true)
      } else {
        await penpalApi.analyzeFinding(id)
      }
      await load()
    } catch (e) {
      setActionError(getErrorMessage(e))
    } finally {
      setAnalyzing(false)
    }
  }

  const downloadEvidence = async (item) => {
    setActionError('')
    try {
      const response = await api.get(downloadUrlPath(item.download_url), { responseType: 'blob' })
      const url = URL.createObjectURL(response.data)
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = item.filename ?? 'evidence'
      anchor.click()
      URL.revokeObjectURL(url)
    } catch (e) {
      setActionError(getErrorMessage(e))
    }
  }

  if (reloading || loadedFor !== id) return <Spinner className="mt-20" />
  if (error) return <div className="ui-page ui-card"><EmptyState title="Couldn’t load this finding">{error}</EmptyState></div>
  if (!finding) return null

  const finalSev = finding.final_severity
  const canSubmit = decision === 'confirmed'
    ? Boolean(likelihood && impact)
    : decision === 'false_positive'
      ? reason.trim().length >= 10
      : true

  // The API returns analyses newest first.
  const newestFirst = analyses
  const latestInterpret = newestFirst.find(
    (analysis) => analysis.function === 'interpret' && analysis.output && typeof analysis.output === 'object',
  )
  const aiOutput = latestInterpret?.output
  const aiEstimate = AI_RISK_ESTIMATE[aiOutput?.suggested_severity]
  const likelihoodLabels = matrix?.likelihood?.labels ?? {}
  const impactLabels = matrix?.impact?.labels ?? {}
  const score = likelihood && impact ? Number(likelihood) * Number(impact) : null

  const latestRemediation = newestFirst.find((a) => a.function === 'remediate' && a.output?.summary)?.output

  // One-glance facts.
  const glanceSeverity = finalSev ?? finding.ai_suggested_severity ?? finding.tool_severity
  const glanceSeveritySource = finalSev ? null : finding.ai_suggested_severity ? 'AI' : finding.tool_severity ? 'tool' : null
  const whatItIs = finding.description || aiOutput?.plain_language_explanation
  const howToFix = finding.final_remediation || latestRemediation?.summary
  const where = [finding.http_method, finding.affected_url].filter(Boolean).join(' ')

  return (
    <div className="ui-page space-y-5">
      <PageHeader
        crumbs={[{ label: 'Findings', to: '/findings' }, { label: `#${finding.id}` }]}
        title={finding.title}
        description={[labelize(finding.category), sourceLabel(finding.source), finding.owasp_category, finding.cwe].filter(Boolean).join(' · ')}
      />

      {actionError && <p role="alert" className="ui-alert ui-alert--danger text-text-primary">{actionError}</p>}

      {/* At a glance */}
      <section className="ui-card" aria-label="At a glance">
        <dl className="ui-glance-facts">
          <div>
            <dt>Severity</dt>
            <dd>
              {glanceSeverity
                ? <SeverityLabel severity={glanceSeverity} unverified={!finalSev} source={glanceSeveritySource} className="items-start" />
                : 'Not rated'}
            </dd>
          </div>
          <div>
            <dt>Status</dt>
            <dd><StatusLabel status={finding.verification_status} /></dd>
          </div>
          <div>
            <dt>Where</dt>
            <dd className="truncate font-mono text-[12px]" title={where}>{where || '—'}</dd>
          </div>
          <div>
            <dt>Risk score</dt>
            <dd className="tabular">
              {finding.likelihood && finding.impact
                ? <>{finding.likelihood * finding.impact}<span className="font-normal text-text-muted"> / 25</span></>
                : <span className="font-normal text-text-muted">Not scored</span>}
            </dd>
          </div>
        </dl>
        <div className="grid gap-5 p-4.5 md:grid-cols-2">
          <div>
            <h2 className="ui-section-heading mb-1.5">What it is</h2>
            {whatItIs
              ? <ClampText className="text-text-secondary">{whatItIs}</ClampText>
              : <p className="text-text-muted">No description recorded.</p>}
          </div>
          <div>
            <h2 className="ui-section-heading mb-1.5">How to fix</h2>
            {howToFix ? (
              <>
                <ClampText className="text-text-secondary">{howToFix}</ClampText>
                {!finding.final_remediation && <p className="ui-caption mt-1">AI suggestion. Confirm it when you verify.</p>}
              </>
            ) : (
              <p className="text-text-muted">Not written yet. Add it when you confirm the finding, or run Analyze for a suggestion.</p>
            )}
          </div>
        </div>
        {finding.rejection_reason && (
          <p className="ui-alert ui-alert--warning mx-4.5 mb-4.5">{finding.rejection_reason}</p>
        )}
      </section>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-5">
          <Card title="Details" padded>
            <dl className="ui-meta">
              <dt>Affected URL</dt><dd className="break-all font-mono text-[12px]">{finding.affected_url ?? '—'}</dd>
              <dt>Method · parameter</dt><dd className="font-mono text-[12px]">{finding.http_method ?? '—'}{finding.parameter ? ` · ${finding.parameter}` : ''}</dd>
              <dt>Source</dt><dd>{finding.scan_id ? `Scan #${finding.scan_id}` : 'Added manually'}</dd>
              <dt>Seen</dt><dd>{fmtDate(finding.first_seen_at)}{finding.last_seen_at !== finding.first_seen_at ? ` → ${fmtDate(finding.last_seen_at)}` : ''}</dd>
            </dl>
          </Card>

          <Card title="Evidence" count={evidence.length || null}>
            {evidence.length === 0 ? (
              <EmptyState icon={FileSearch}>No evidence attached to this finding.</EmptyState>
            ) : (
              <>
              <ul className="divide-y divide-(--color-border)">
                {evidencePaging.pageItems.map((item) => (
                  <li key={item.id} className="px-4.5 py-3">
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <span className="font-medium text-text-primary">{labelize(item.type)}</span>
                        {item.filename && <span className="ml-2 font-mono text-[12px] text-text-muted">{item.filename}</span>}
                      </div>
                      {item.has_file && item.download_url && (
                        <button
                          type="button"
                          onClick={() => downloadEvidence(item)}
                          className="ui-icon-button"
                          data-variant="ghost"
                          aria-label={`Download ${item.filename ?? 'evidence'}`}
                          title="Download"
                        >
                          <Download aria-hidden="true" />
                        </button>
                      )}
                    </div>
                    {(item.content || item.sha256) && (
                      <details className="ui-disclosure mt-2">
                        <summary>{item.content ? 'Show content' : 'Show hash'}</summary>
                        <div className="mt-2 space-y-2">
                          {item.content && <pre className="ui-code max-h-64 overflow-auto whitespace-pre-wrap break-all">{item.content}</pre>}
                          {item.sha256 && <p className="break-all font-mono text-badge text-text-muted">sha256 {item.sha256}</p>}
                        </div>
                      </details>
                    )}
                  </li>
                ))}
              </ul>
              <Pagination page={evidencePaging.page} pageSize={evidencePaging.pageSize} total={evidencePaging.total} onPageChange={evidencePaging.setPage} />
              </>
            )}
          </Card>

          <Card
            title="AI analysis"
            description="Advisory only. It never sets severity or verification."
            actions={analyses.length > 0 ? (
              <button onClick={analyze} disabled={analyzing} data-variant="outline">
                {analyzing && <Loader2 className="animate-spin" aria-hidden="true" />}
                {analyzing ? 'Analyzing…' : 'Analyze again'}
              </button>
            ) : undefined}
          >
            {analyses.length === 0 ? (
              <EmptyState
                icon={Sparkles}
                title="No AI analysis yet"
                action={(
                  <button type="button" onClick={analyze} disabled={analyzing} data-variant="primary">
                    {analyzing
                      ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      : <Sparkles className="h-4 w-4" aria-hidden="true" />}
                    {analyzing ? 'Analyzing…' : 'Analyze'}
                  </button>
                )}
              >
                Run an analysis to generate advisory interpret and remediate
                results for this finding.
              </EmptyState>
            ) : (
              <div className="divide-y divide-(--color-border)">
                {currentAnalyses.map((analysis) => (
                  <div key={analysis.id} className="px-4.5 py-4">
                    <AiAnalysisOutput analysis={analysis} compact />
                  </div>
                ))}
                {olderAnalyses.length > 0 && (
                  <>
                    <div className="px-4.5 pt-3">
                      <p className="ui-caption">Earlier analyses</p>
                    </div>
                    <div className="divide-y divide-(--color-border)">
                      {olderPaged.pageItems.map((analysis) => (
                        <div key={analysis.id} className="px-4.5 py-3">
                          <AiAnalysisOutput analysis={analysis} compact />
                        </div>
                      ))}
                    </div>
                    <Pagination
                      page={olderPaged.page}
                      pageSize={olderPaged.pageSize}
                      total={olderPaged.total}
                      onPageChange={olderPaged.setPage}
                    />
                  </>
                )}
              </div>
            )}
          </Card>
        </div>

        <div className="space-y-5 lg:sticky lg:top-6">
          <Panel as="div" title="Severity">
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="ui-severity-cell">
                <p className="mb-1 text-badge text-text-muted">Tool</p>
                <p className={`text-sm font-semibold capitalize ${SEV_TEXT[finding.tool_severity] ?? 'text-secondary'}`}>{finding.tool_severity ?? 'N/A'}</p>
              </div>
              <div className={`ui-severity-cell ${finding.ai_suggested_severity ? 'ui-severity-cell--ai' : ''}`}>
                <p className="mb-1 text-badge text-text-muted">AI</p>
                <p className={`text-sm font-semibold capitalize ${SEV_TEXT[finding.ai_suggested_severity] ?? 'text-secondary'}`}>{finding.ai_suggested_severity ?? 'N/A'}</p>
              </div>
              <div className="ui-severity-cell">
                <p className="mb-1 text-badge text-text-muted">Final</p>
                <p className={`text-sm font-semibold capitalize ${SEV_TEXT[finalSev] ?? 'text-secondary'}`}>{finalSev ?? 'Not set'}</p>
              </div>
            </div>
          </Panel>

          <form onSubmit={verify} className="ui-panel space-y-4">
            <div>
              <h2 className="ui-section-heading">Verification</h2>
              <p className="ui-caption">Current status: {labelize(finding.verification_status)}</p>
            </div>

            {aiOutput && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-surface px-3 py-2">
                <p>
                  AI suggests <strong>{labelize(aiOutput.suggested_severity) || 'no severity'}</strong>
                  {aiOutput.likely_false_positive === true ? ' · may be a false positive' : ''}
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
              </div>
            )}

            <label className="block">
              <span className="mb-1.5 block">Decision</span>
              <select value={decision} onChange={(e) => setDecision(e.target.value)} className="w-full">
                {DECISIONS.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
              </select>
            </label>
            <div className="grid grid-cols-2 gap-2">
              <label className="block">
                <span className="mb-1.5 block">Likelihood</span>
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
                <span className="mb-1.5 block">Impact</span>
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
            {score !== null && (
              <p className="ui-caption">
                Score {likelihood} × {impact} = <strong className="text-text-primary">{score}</strong>
                {bandFor(score, matrix) && <> → {labelize(bandFor(score, matrix))}</>}
              </p>
            )}

            <details className="ui-disclosure">
              <summary>How scoring works</summary>
              <div className="ui-caption mt-2 space-y-1.5">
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
                    Score bands:{' '}
                    {matrix.thresholds.map((band) => `${band.min_score}–${band.max_score} ${labelize(band.severity)}`).join(' · ')}.
                    The server assigns the final severity.
                  </p>
                )}
                <p>
                  AI cannot currently suggest Likelihood or Impact: the interpret schema returns only
                  severity. Set both yourself from the evidence.
                </p>
                {aiEstimate && (
                  <p>
                    The estimate button is a fixed mapping from AI severity, not an AI prediction of
                    Likelihood or Impact. Review or change it before confirming.
                  </p>
                )}
                {!aiOutput && <p>Run Analyze for an advisory severity rationale.</p>}
              </div>
            </details>

            {decision === 'confirmed' && (
              <label className="block">
                <span className="mb-1.5 block">Final remediation</span>
                <textarea rows={3} value={remediation} onChange={(e) => setRemediation(e.target.value)} placeholder="Leave empty only if an AI remediation exists." className="w-full" />
              </label>
            )}
            {decision !== 'confirmed' && (
              <label className="block">
                <span className="mb-1.5 block">{decision === 'false_positive' ? 'Reason (required, 10+ chars)' : 'Note'}</span>
                <textarea rows={3} value={reason} onChange={(e) => setReason(e.target.value)} className="w-full" />
              </label>
            )}
            {formError && <p role="alert" className="text-danger">{formError}</p>}
            {savedAt && !formError && <p role="status" className="text-success">Verification saved.</p>}
            <button type="submit" disabled={!canSubmit || submitting} className="w-full" data-variant="primary">
              {submitting ? 'Saving…' : 'Save verification'}
            </button>
          </form>
        </div>
      </div>
    </div>
  )
}

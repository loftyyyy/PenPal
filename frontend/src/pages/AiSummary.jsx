import { useEffect, useEffectEvent, useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronDown, Loader2, RotateCw, X } from 'lucide-react'
import Spinner from '../components/common/Spinner'
import { SeverityLabel } from '../components/findings/FindingLabels'
import PageHeader from '../components/common/PageHeader'
import StatGrid from '../components/common/StatGrid'
import EmptyState, { NoAssessment } from '../components/common/EmptyState'
import AiAnalysisOutput from '../components/findings/AiAnalysisOutput'
import { getErrorMessage } from '../utils/errors'
import { useAssessments } from '../context/assessments'
import { penpalApi } from '../services/penpalApi'
import { labelize } from '../utils/findings'

function formatRisk(risk) {
  if (typeof risk === 'string') return `- ${risk}`
  if (!risk || typeof risk !== 'object') return ''
  const severity = risk.severity ? `[${risk.severity}] ` : ''
  const title = risk.title || 'Risk'
  const impact = risk.impact ? `: ${risk.impact}` : ''
  return `- ${severity}${title}${impact}`
}

function composeSummaryText(summary, { appendMissingRisks = true } = {}) {
  if (!summary) return ''
  const editedText = summary.edited_text?.trim() || ''
  if (
    editedText
    && (!appendMissingRisks || /(?:^|\n)Key risks\s*\n/i.test(editedText))
  ) return editedText

  const executiveSummary = summary.output?.executive_summary || summary.text || editedText
  const risks = Array.isArray(summary.output?.key_risks)
    ? summary.output.key_risks.map(formatRisk).filter(Boolean)
    : []
  const body = editedText || executiveSummary || ''
  if (risks.length === 0) return body
  return `${body.trim()}\n\nKey risks\n${risks.join('\n')}`
}

export default function AiSummary() {
  const { assessmentId, selectedAssessment, loading: assessmentsLoading } = useAssessments()
  const [status, setStatus] = useState(null)
  const [verificationCounts, setVerificationCounts] = useState({
    confirmed: 0,
    pending: 0,
    false_positive: 0,
    needs_retest: 0,
  })
  const [summary, setSummary] = useState(null)
  const [summarySessionActive, setSummarySessionActive] = useState(false)
  const [summaryStatus, setSummaryStatus] = useState('none')
  const [summaryError, setSummaryError] = useState('')
  const [savedText, setSavedText] = useState('')
  const [overallRisk, setOverallRisk] = useState(null)
  const [confirmRegenerate, setConfirmRegenerate] = useState(false)
  const [showIncludedFindings, setShowIncludedFindings] = useState(false)
  const [findings, setFindings] = useState([])
  const [selectedFindingId, setSelectedFindingId] = useState(null)
  const [selectedScan, setSelectedScan] = useState(null)
  const [analyses, setAnalyses] = useState({})
  const [analysisView, setAnalysisView] = useState('human')
  const [collapsedSections, setCollapsedSections] = useState({ remediation: true })
  const [text, setText] = useState('')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [bulkError, setBulkError] = useState('')
  const confirmedCount = verificationCounts.confirmed
  const selectedFinding = findings.find((finding) => finding.id === selectedFindingId)

  const load = async ({ displayStoredSummary = summarySessionActive } = {}) => {
    if (!assessmentId) {
      setStatus(null)
      setVerificationCounts({ confirmed: 0, pending: 0, false_positive: 0, needs_retest: 0 })
      setSummary(null)
      setSummarySessionActive(false)
      setSummaryStatus('none')
      setSummaryError('')
      setSavedText('')
      setOverallRisk(null)
      setFindings([])
      setSelectedFindingId(null)
      setSelectedScan(null)
      setAnalyses({})
      setLoading(false)
      return
    }
    setLoading(true)
    setError('')
    try {
      const [statusResponse, summaryResponse, findingsResponse, dashboardResponse] = await Promise.all([
        penpalApi.aiStatus(assessmentId),
        penpalApi.summary(assessmentId),
        penpalApi.findings(assessmentId, {
          page: 1,
          page_size: 100,
          sort: 'last_seen_at',
          order: 'desc',
        }),
        penpalApi.dashboard(assessmentId),
      ])
      const nextFindings = findingsResponse.data?.items ?? []
      const nextSummary = summaryResponse.data
      const latestSummary = displayStoredSummary ? nextSummary?.latest : null
      const nextText = composeSummaryText(latestSummary)
      setStatus(statusResponse.data)
      setVerificationCounts({
        confirmed: 0,
        pending: 0,
        false_positive: 0,
        needs_retest: 0,
        ...dashboardResponse.data?.status_counts,
      })
      setSummary(displayStoredSummary ? nextSummary : { ...nextSummary, latest: null })
      setSummaryStatus(latestSummary ? 'done' : 'none')
      setSummaryError('')
      setSavedText(nextText)
      setText(nextText)
      setOverallRisk(latestSummary?.overall_risk ?? null)
      if (!displayStoredSummary) setSummarySessionActive(false)
      setConfirmRegenerate(false)
      setFindings(nextFindings)
      const nextSelectedFindingId = nextFindings.some(
        (finding) => finding.id === selectedFindingId,
      )
        ? selectedFindingId
        : null
      if (nextSelectedFindingId !== selectedFindingId) {
        setSelectedScan(null)
      }
      setSelectedFindingId(nextSelectedFindingId)
    } catch (e) {
      setError(getErrorMessage(e))
    } finally {
      setLoading(false)
    }
  }

  // Reload when the assessment changes; load reads the latest state without re-running the effect.
  const loadForAssessment = useEffectEvent(() => load({ displayStoredSummary: false }))
  useEffect(() => { loadForAssessment() }, [assessmentId])

  useEffect(() => {
    let active = true
    if (selectedFinding?.scan_id) {
      penpalApi.getScan(selectedFinding.scan_id)
        .then((response) => {
          if (active) setSelectedScan(response.data ?? null)
        })
        .catch(() => {
          if (active) setSelectedScan(null)
        })
    }

    return () => { active = false }
  }, [selectedFinding?.scan_id])

  const selectFinding = (findingId) => {
    setSelectedFindingId(findingId)
    setSelectedScan(null)
    setAnalysisView('human')
  }

  useEffect(() => {
    const handleKeyDown = (event) => {
      const target = event.target
      if (
        target instanceof HTMLElement
        && (target.isContentEditable || target.closest('input, textarea, select'))
      ) return

      if (event.key === 'Escape' && selectedFindingId !== null) {
        selectFinding(null)
        return
      }
      if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
      if (findings.length === 0) return

      event.preventDefault()
      const currentIndex = findings.findIndex((finding) => finding.id === selectedFindingId)
      const nextIndex = event.key === 'ArrowDown'
        ? (currentIndex + 1 + findings.length) % findings.length
        : currentIndex <= 0
          ? findings.length - 1
          : currentIndex - 1
      selectFinding(findings[nextIndex].id)
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [findings, selectedFindingId])

  const runBulk = async () => {
    setBusy('bulk')
    setBulkError('')
    try {
      await penpalApi.bulkAnalyze(assessmentId, { only_unanalyzed: true })
      await load()
    } catch (e) {
      setBulkError(getErrorMessage(e))
    } finally {
      setBusy('')
    }
  }

  const analyzeFinding = async (findingId, { force = false } = {}) => {
    if (!findingId || analyses[findingId]?.status === 'loading') return
    setAnalyses((current) => ({
      ...current,
      [findingId]: { status: 'loading' },
    }))
    try {
      const request = force
        ? penpalApi.analyzeFinding(findingId, true)
        : penpalApi.analyzeFinding(findingId)
      const { data } = await request
      const results = data?.analyses ?? []
      setAnalyses((current) => ({
        ...current,
        [findingId]: {
          status: 'done',
          data: {
            interpretation: results.find((analysis) => analysis.function === 'interpret') ?? null,
            remediation: results.find((analysis) => analysis.function === 'remediate') ?? null,
          },
        },
      }))
      const [statusResponse, findingsResponse] = await Promise.all([
        penpalApi.aiStatus(assessmentId).catch(() => null),
        penpalApi.findings(assessmentId, {
          page: 1,
          page_size: 100,
          sort: 'last_seen_at',
          order: 'desc',
        }).catch(() => null),
      ])
      if (statusResponse) setStatus(statusResponse.data)
      if (findingsResponse) setFindings(findingsResponse.data?.items ?? [])
    } catch (e) {
      setAnalyses((current) => ({
        ...current,
        [findingId]: { status: 'error', error: getErrorMessage(e) },
      }))
    }
  }

  const refreshResults = () => {
    setAnalyses({})
    setAnalysisView('human')
    setCollapsedSections({ remediation: true })
  }

  const generate = async ({ force = false } = {}) => {
    if (confirmedCount === 0) return
    if (latest && dirty && !force) {
      setConfirmRegenerate(true)
      return
    }
    setBusy('generate')
    setSummaryStatus('loading')
    setSummaryError('')
    setConfirmRegenerate(false)
    try {
      const { data: generated } = await penpalApi.generateSummary(assessmentId)
      const generatedText = composeSummaryText(generated)
      setSummary((current) => ({
        latest: generated,
        history: [generated, ...(current?.history ?? [])],
      }))
      setText(generatedText)
      setSavedText(generatedText)
      setOverallRisk(generated.overall_risk ?? null)
      setSummarySessionActive(true)
      setSummaryStatus('done')
    } catch (e) {
      setSummaryError(getErrorMessage(e))
      setSummaryStatus(latest ? 'done' : 'error')
    } finally {
      setBusy('')
    }
  }

  const save = async () => {
    if (!latest || approved || !dirty) return
    setBusy('save')
    setSummaryError('')
    try {
      const { data: updated } = await penpalApi.editSummary(latest.id, text)
      const updatedText = composeSummaryText(updated, { appendMissingRisks: false })
      setSummary((current) => ({ ...current, latest: updated }))
      setText(updatedText)
      setSavedText(updatedText)
      setOverallRisk(updated.overall_risk ?? overallRisk)
    } catch (e) {
      setSummaryError(getErrorMessage(e))
    } finally {
      setBusy('')
    }
  }

  const approve = async () => {
    if (!latest || approved) return
    setBusy('approve')
    setSummaryError('')
    try {
      let summaryId = latest.id
      if (dirty) {
        const { data: updated } = await penpalApi.editSummary(latest.id, text)
        summaryId = updated.id
        setSummary((current) => ({ ...current, latest: updated }))
        setText(composeSummaryText(updated, { appendMissingRisks: false }))
        setSavedText(composeSummaryText(updated, { appendMissingRisks: false }))
      }
      const { data: approvedSummary } = await penpalApi.approveSummary(summaryId)
      setSummary((current) => ({ ...current, latest: approvedSummary }))
      setText(composeSummaryText(approvedSummary, { appendMissingRisks: false }))
      setSavedText(composeSummaryText(approvedSummary, { appendMissingRisks: false }))
      setOverallRisk(approvedSummary.overall_risk ?? overallRisk)
      setSummaryStatus('done')
      setConfirmRegenerate(false)
    } catch (e) {
      setSummaryError(getErrorMessage(e))
    } finally {
      setBusy('')
    }
  }

  if (assessmentsLoading || loading) return <Spinner className="mt-16" />
  if (!assessmentId) return <NoAssessment />
  if (error) return <div className="ui-page ui-card"><EmptyState title="Couldn’t load AI data">{error}</EmptyState></div>

  const latest = summary?.latest
  const job = status?.job
  const approved = latest?.status === 'approved'
  const dirty = text !== savedText
  const confirmedFindings = findings.filter(
    (finding) => finding.verification_status === 'confirmed',
  )
  const summaryProviderNotice = latest?.provider === 'mock'
    ? 'This draft uses the deterministic mock provider, not a live AI model.'
    : latest?.provider === 'deterministic'
      ? 'This is a deterministic server summary; the AI provider was not called.'
      : ''
  const summaryRisk = overallRisk ? labelize(overallRisk) : '—'
  const selectedAnalysis = selectedFindingId
    ? analyses[selectedFindingId] ?? { status: 'idle' }
    : null
  const latestInterpretation = selectedAnalysis?.data?.interpretation
  const latestRemediation = selectedAnalysis?.data?.remediation
  const selectedScanTitle = selectedScan
    ? labelize(selectedScan.tool)
    : selectedFinding?.scan_id
      ? `Scan #${selectedFinding.scan_id}`
      : 'Manual finding'
  const selectedEndpoint = selectedFinding?.affected_url
    ?? selectedScan?.target
    ?? selectedAssessment?.target_base_url
    ?? selectedAssessment?.target_name
    ?? '—'

  return (
    <div className="ui-page space-y-8">
      <PageHeader
        title="AI summary"
        description="Advisory analysis of findings and a draft executive summary. A person reviews everything before it ships."
        actions={(
          <>
            <button onClick={load} data-variant="ghost">Refresh</button>
            <button onClick={runBulk} disabled={!!busy || job?.status === 'running'} data-variant="outline">
              {busy === 'bulk' && <Loader2 className="animate-spin" aria-hidden="true" />}
              {busy === 'bulk' ? 'Queueing…' : 'Analyze unanalyzed'}
            </button>
          </>
        )}
      />

      <div className="space-y-2">
        <StatGrid
          items={[
            { label: 'Findings', value: status?.total_findings ?? 0 },
            { label: 'Interpreted', value: status?.findings_with_interpretation ?? 0 },
            { label: 'With remediation', value: status?.findings_with_remediation ?? 0 },
            { label: 'Not analyzed', value: status?.pending_findings ?? 0 },
          ]}
        />
        {job && (
          <p className="ui-caption">Bulk job #{job.id}: {labelize(job.status)} · {job.processed}/{job.total} processed · {job.failed} failed</p>
        )}
        {bulkError && <p role="alert" className="text-danger">{bulkError}</p>}
      </div>

      <section className="space-y-3" aria-labelledby="finding-analysis-heading">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 id="finding-analysis-heading">Finding analysis</h2>
            <p className="ui-caption mt-0.5">Pick a finding to see its interpretation and suggested fix. Use ↑ ↓ to move between findings.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={refreshResults}
              data-variant="outline"
            >
              Refresh results
            </button>
            <button
              onClick={() => analyzeFinding(selectedFindingId, {
                force: selectedAnalysis?.status === 'done',
              })}
              disabled={!selectedFindingId || selectedAnalysis?.status === 'loading'}
              data-variant="primary"
            >
              {selectedAnalysis?.status === 'loading'
                ? 'Analyzing…'
                : selectedAnalysis?.status === 'done'
                  ? 'Re-analyze'
                  : 'Analyze finding'}
            </button>
          </div>
        </div>

        {findings.length === 0 ? (
          <div className="ui-card">
            <EmptyState title="No findings yet">Run a scan or add a finding, then come back to analyze it.</EmptyState>
          </div>
        ) : (
          <div className={`grid items-stretch gap-4 ${selectedFindingId ? 'min-[761px]:grid-cols-[minmax(260px,380px)_minmax(0,1fr)]' : 'grid-cols-1'}`}>
            <div
              className={`ui-card max-h-160 min-h-0 space-y-0.5 overflow-y-auto p-1.5 ${selectedFindingId ? 'max-[760px]:hidden' : ''}`}
              role="list"
              aria-label="Assessment findings"
            >
              {findings.map((finding) => {
                const isSelected = finding.id === selectedFindingId
                const findingAnalysis = analyses[finding.id]
                const alreadyAnalyzed = finding.has_interpretation || finding.has_remediation
                  || (findingAnalysis?.status === 'done'
                    && (findingAnalysis.data?.interpretation || findingAnalysis.data?.remediation))
                return (
                  <button
                    key={finding.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => selectFinding(finding.id)}
                    data-variant={isSelected ? 'outline' : 'ghost'}
                    className="h-auto w-full justify-start gap-3 whitespace-normal py-2.5 text-left"
                  >
                    <span className="block min-w-0 flex-1 leading-[1.4]">
                      <span className="block truncate font-medium text-text-primary">{finding.title}</span>
                      <span className="mt-1 block text-[12px] font-normal text-text-muted">
                        {labelize(finding.category)} · {labelize(finding.source)} · {labelize(finding.verification_status)}
                      </span>
                    </span>
                    <span className="shrink-0 text-[12px] text-text-secondary">
                      {finding.ai_suggested_severity
                        ? `AI ${labelize(finding.ai_suggested_severity)}`
                        : finding.tool_severity
                          ? `Tool ${labelize(finding.tool_severity)}`
                          : 'Unrated'}
                    </span>
                    {alreadyAnalyzed && (
                      <span className="ui-dot shrink-0" style={{ '--dot': 'var(--color-success)' }}>Analyzed</span>
                    )}
                  </button>
                )
              })}
            </div>

            {selectedFindingId && selectedFinding && (
              <div className="ui-panel min-h-0 min-w-0 space-y-4" aria-label="Selected finding analysis">
                <>
                  <div className="flex items-start justify-between gap-3 border-b border-border pb-3">
                    <div className="grid min-w-0 flex-1 gap-3 sm:grid-cols-2">
                      <h3 className="font-semibold text-text-primary sm:col-span-2">{selectedFinding.title}</h3>
                      <div className="min-w-0">
                        <p className="ui-caption">Scan</p>
                        <p className="text-text-primary">{selectedScanTitle}</p>
                      </div>
                      <div className="min-w-0">
                        <p className="ui-caption">Category</p>
                        <p className="text-text-primary">{labelize(selectedFinding.category)}</p>
                      </div>
                      <div className="min-w-0 sm:col-span-2">
                        <p className="ui-caption">Affected endpoint</p>
                        <p className="break-all font-mono text-text-primary">{selectedEndpoint ?? '—'}</p>
                      </div>
                      <Link
                        to={`/findings/${selectedFinding.id}`}
                        className="text-primary hover:underline sm:col-span-2"
                      >
                        Review evidence and verify finding
                      </Link>
                    </div>
                    <button
                      type="button"
                      onClick={() => selectFinding(null)}
                      aria-label="Close finding analysis"
                      title="Close"
                      data-variant="ghost"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                  {selectedAnalysis.status === 'idle' && (
                    <div className="flex min-h-32 flex-col items-center justify-center gap-3 rounded-md border border-dashed border-border-strong p-6 text-center">
                      <p className="text-text-secondary">AI interpretation and remediation are generated on demand.</p>
                      <button
                        type="button"
                        onClick={() => analyzeFinding(selectedFinding.id)}
                        data-variant="primary"
                      >
                        Analyze finding
                      </button>
                    </div>
                  )}
                  {selectedAnalysis.status === 'loading' && (
                    <div className="space-y-3" role="status" aria-label="Analyzing finding">
                      <Spinner className="py-6" />
                      <p className="ui-caption text-center">Analyzing finding evidence…</p>
                    </div>
                  )}
                  {selectedAnalysis.status === 'error' && (
                    <div className="space-y-3">
                      <p role="alert" className="ui-alert ui-alert--danger">{selectedAnalysis.error}</p>
                      <button
                        type="button"
                        onClick={() => analyzeFinding(selectedFinding.id)}
                        data-variant="outline"
                      >
                        Retry analysis
                      </button>
                    </div>
                  )}
                  {selectedAnalysis.status === 'done' && (
                    <div className="space-y-3">
                      <div role="tablist" aria-label="Analysis output view" className="flex gap-1">
                        {[
                          ['human', 'Human view'],
                          ['json', 'JSON'],
                        ].map(([view, label]) => (
                          <button
                            key={view}
                            type="button"
                            role="tab"
                            aria-selected={analysisView === view}
                            data-variant={analysisView === view ? 'outline' : 'ghost'}
                            onClick={() => setAnalysisView(view)}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                      {[
                        ['interpretation', 'Interpretation', latestInterpretation],
                        ['remediation', 'Remediation', latestRemediation],
                      ].map(([key, title, analysis]) => (
                        <section key={key} className="border-b border-border pb-3 last:border-0">
                          <button
                            type="button"
                            className="flex w-full items-center justify-between gap-2 text-left"
                            aria-expanded={!collapsedSections[key]}
                            onClick={() => setCollapsedSections((current) => ({
                              ...current,
                              [key]: !current[key],
                            }))}
                          >
                            <span className="ui-section-heading">{title}</span>
                            <span className="flex items-center gap-2">
                              <span className="ui-caption">{analysis ? labelize(analysis.status) : 'Unavailable'}</span>
                              <ChevronDown className={`h-4 w-4 transition-transform ${collapsedSections[key] ? '-rotate-90' : ''}`} aria-hidden="true" />
                            </span>
                          </button>
                          {!collapsedSections[key] && (
                            <div className="pt-3">
                              {analysis ? (
                                <AiAnalysisOutput
                                  analysis={analysis}
                                  view={analysisView}
                                  showViewToggle={false}
                                />
                              ) : (
                                <p className="text-text-secondary">No {title.toLowerCase()} result was returned.</p>
                              )}
                            </div>
                          )}
                        </section>
                      ))}
                    </div>
                  )}
                </>
              </div>
            )}
          </div>
        )}
        {findings.length >= 100 && (
          <p className="ui-caption">Showing the latest 100 findings. Use the Findings page to browse the full list.</p>
        )}
      </section>

      <section className="ui-card space-y-0" aria-labelledby="assessment-summary-heading">
        <div className="flex flex-wrap items-start justify-between gap-3 px-5 pb-4 pt-5">
          <div>
            <h2 id="assessment-summary-heading">Assessment summary</h2>
            <p className="ui-caption mt-0.5">
              {latest ? `${latest.status} · ${latest.provider}/${latest.model}` : 'No draft yet'}
            </p>
          </div>
          {latest && (
            <button onClick={() => generate()} disabled={!!busy || confirmedCount === 0} data-variant="outline">
              <RotateCw aria-hidden="true" />
              {busy === 'generate' ? 'Generating…' : 'Regenerate'}
            </button>
          )}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border px-5 py-3">
          <div className="flex flex-wrap gap-x-5 gap-y-1 text-[12px]">
            <span className="ui-dot text-text-primary" style={{ '--dot': 'var(--color-success)' }}>
              {verificationCounts.confirmed} confirmed · included
            </span>
            <span className="ui-dot text-text-muted">
              {verificationCounts.pending} pending · excluded
            </span>
            <span className="ui-dot text-text-muted">
              {verificationCounts.false_positive} false positive · excluded
            </span>
            <span className="ui-dot text-text-muted">
              {verificationCounts.needs_retest} needs retest · excluded
            </span>
          </div>
          <button
            type="button"
            onClick={() => setShowIncludedFindings((current) => !current)}
            aria-expanded={showIncludedFindings}
            data-variant="ghost"
            className="inline-flex items-center gap-1"
          >
            Review findings
            <ChevronDown className={`h-3.5 w-3.5 transition-transform ${showIncludedFindings ? 'rotate-180' : ''}`} aria-hidden="true" />
          </button>
        </div>
        {showIncludedFindings && (
          <div className="space-y-2 border-t border-border px-5 py-4" aria-label="Included confirmed findings">
            {confirmedFindings.length > 0 ? confirmedFindings.map((finding) => (
              <Link
                key={finding.id}
                to={`/findings/${finding.id}`}
                className="flex items-center justify-between gap-3 rounded-md border border-border px-3 py-2 hover:bg-surface-hover"
              >
                <span className="min-w-0">
                  <span className="block truncate font-medium text-text-primary">{finding.title}</span>
                  <span className="ui-caption">{labelize(finding.category)}</span>
                </span>
                <SeverityLabel severity={finding.final_severity || 'info'} className="shrink-0" />
              </Link>
            )) : (
              <p className="text-text-secondary">No confirmed findings are available in the current list.</p>
            )}
            {confirmedCount > confirmedFindings.length && (
              <p className="ui-caption">
                Showing {confirmedFindings.length} of {confirmedCount} confirmed findings.{' '}
                <Link to="/findings" className="text-primary hover:underline">Open Findings</Link>
              </p>
            )}
          </div>
        )}
        {!latest ? (
          <div className="border-t border-border p-5">
            {summaryStatus === 'loading' ? (
              <div className="flex min-h-40 flex-col items-center justify-center gap-3">
                <Spinner />
                <p className="ui-caption">Generating executive summary and key risks…</p>
              </div>
            ) : summaryStatus === 'error' ? (
              <div className="flex min-h-40 flex-col items-center justify-center gap-3">
                <p role="alert" className="ui-alert ui-alert--danger">{summaryError}</p>
                <button onClick={() => generate({ force: true })} disabled={confirmedCount === 0} data-variant="primary">
                  Retry generation
                </button>
              </div>
            ) : (
              <div className="flex min-h-40 flex-col items-center justify-center gap-4 rounded-md border border-dashed border-border-strong p-6 text-center">
                <p className="text-text-secondary">
                  Generate an AI-assisted executive summary and key risks from the {confirmedCount} confirmed finding{confirmedCount === 1 ? '' : 's'}.
                </p>
                <button
                  onClick={() => generate()}
                  disabled={confirmedCount === 0}
                  data-variant="primary"
                >
                  Generate draft
                </button>
              </div>
            )}
          </div>
        ) : (
          <>
            {summaryStatus === 'loading' ? (
              <div className="flex min-h-40 flex-col items-center justify-center gap-3 border-t border-border">
                <Spinner />
                <p className="ui-caption">Generating executive summary and key risks…</p>
              </div>
            ) : (
              <div className="space-y-4 border-t border-border p-5">
                <header className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="ui-section-heading">Executive summary &amp; key risks</h3>
                  {overallRisk
                    ? <SeverityLabel severity={overallRisk} prefix="Overall risk: " />
                    : <span className="text-text-muted">Overall risk: {summaryRisk}</span>}
                </header>
                {summaryError && (
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p role="alert" className="ui-alert ui-alert--danger">{summaryError}</p>
                    <button onClick={() => generate({ force: true })} disabled={approved || confirmedCount === 0} data-variant="outline">
                      Retry
                    </button>
                  </div>
                )}
                {summaryProviderNotice && (
                  <p className="ui-alert ui-alert--warning">{summaryProviderNotice}</p>
                )}
                <p className="ui-caption">
                  {approved
                    ? 'Approved. Editing is locked.'
                    : `AI-generated draft based on ${confirmedCount} confirmed findings. Review and edit before approving.`}
                </p>
                <textarea
                  aria-label="Executive summary and key risks"
                  rows={14}
                  minLength={1}
                  maxLength={6000}
                  value={text}
                  disabled={approved}
                  onChange={(event) => setText(event.target.value)}
                  className="min-h-85 w-full"
                />
                {confirmRegenerate && !approved && (
                  <div className="ui-alert ui-alert--warning flex flex-wrap items-center justify-between gap-2">
                    <span>Regenerating will replace your unsaved edits.</span>
                    <div className="flex gap-2">
                      <button onClick={() => setConfirmRegenerate(false)} data-variant="outline">Keep editing</button>
                      <button onClick={() => generate({ force: true })} disabled={!!busy} data-variant="danger">Discard and regenerate</button>
                    </div>
                  </div>
                )}
                <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
                  <p className="ui-caption">
                    {dirty ? 'Unsaved edits · save before approving' : 'Advisory summary based on confirmed findings only. Review before approval.'}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <button onClick={save} disabled={!dirty || approved || !!busy} data-variant="outline">
                      {busy === 'save' ? 'Saving…' : 'Save edits'}
                    </button>
                    <button onClick={approve} disabled={approved || !!busy || summaryStatus !== 'done'} data-variant="primary">
                      {busy === 'approve' ? 'Approving…' : approved ? 'Approved' : 'Approve summary'}
                    </button>
                  </div>
                </footer>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  )
}
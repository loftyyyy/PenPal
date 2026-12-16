import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { useLocation, useParams } from 'react-router-dom'
import { Radar, ShieldAlert, ShieldCheck, Trash2 } from 'lucide-react'
import Modal from '../components/common/Modal'
import Spinner from '../components/common/Spinner'
import PageHeader from '../components/common/PageHeader'
import EmptyState from '../components/common/EmptyState'
import ScanErrorModal from '../components/scans/ScanErrorModal'
import { getErrorMessage, parseApiError } from '../utils/errors'
import { labelize } from '../utils/findings'
import { penpalApi } from '../services/penpalApi'
import { useAssessments } from '../context/assessments'
import Card from '../components/common/Card'
import StatGrid from '../components/common/StatGrid'
import Pagination from '../components/common/Pagination'
import usePaged from '../hooks/usePaged'
import AuthorizationDocument from '../components/assessments/AuthorizationDocument'

const SCAN_TYPES = [
  { label: 'Nmap quick', tool: 'nmap', profile: 'quick' },
  { label: 'Nmap standard', tool: 'nmap', profile: 'standard' },
  { label: 'ZAP baseline', tool: 'zap', profile: 'baseline' },
  { label: 'ZAP active_limited', tool: 'zap', profile: 'active_limited' },
  { label: 'HTTP config baseline', tool: 'http_checks', profile: 'config_baseline' },
]

const SCAN_GROUPS = [
  { tool: 'nmap', label: 'Network' },
  { tool: 'zap', label: 'Web app' },
  { tool: 'http_checks', label: 'Configuration' },
]

const SCAN_STATUS_COLOR = {
  queued: 'var(--color-text-muted)',
  running: 'var(--color-info)',
  completed: 'var(--color-success)',
  failed: 'var(--color-danger)',
  cancelled: 'var(--color-text-muted)',
}

const SCAN_DISPLAY_LABELS = {
  'nmap:quick': 'Nmap Quick',
  'nmap:standard': 'Nmap Standard',
  'nmap:full_tcp': 'Nmap Full TCP',
  'zap:baseline': 'ZAP Baseline',
  'zap:active_limited': 'ZAP Active Limited',
  'http_checks:config_baseline': 'HTTP Config Baseline',
  'http_checks:session': 'HTTP Session',
  'http_checks:access_control': 'HTTP Access Control',
  'http_checks:auth_limited': 'HTTP Auth Limited',
  'dig:default': 'dig',
  'whois:default': 'WHOIS',
  'whatweb:default': 'WhatWeb',
  'curl:default': 'curl',
}

const SCANS_PAGE_SIZE = 7
const DRY_RUN_TOOLS = ['http_checks', 'nmap', 'zap', 'whatweb', 'curl', 'dig', 'whois']
const SCOPE_KINDS = ['host', 'ip', 'cidr', 'url_prefix', 'port']

function scanDisplayName(scan) {
  if (!scan) return 'Scan'
  const key = `${scan.tool}:${scan.profile}`
  if (SCAN_DISPLAY_LABELS[key]) return SCAN_DISPLAY_LABELS[key]
  const tool = scan.tool === 'http_checks' ? 'HTTP' : labelize(scan.tool)
  return `${tool} ${labelize(scan.profile)}`.trim()
}

function scanFindingCount(scan) {
  if (Number.isFinite(scan?.finding_count)) return scan.finding_count
  const summary = scan?.parameters?.result_summary
  if (Number.isFinite(summary?.findings)) return summary.findings
  if (Number.isFinite(summary?.alerts)) return summary.alerts
  return 0
}

function scanFailureErrorInfo(scan) {
  const failure = scan?.failure && typeof scan.failure === 'object' ? scan.failure : {}
  const reason = failure.reason || scan?.error || 'The scan failed without an error message.'
  const stage = failure.stage || null
  const hint = failure.hint || null
  return {
    isExecutionFailure: true,
    status: null,
    code: failure.code || 'scan_failed',
    message: reason,
    tool: scan?.tool ?? null,
    profile: scan?.profile ?? null,
    scanLabel: scanDisplayName(scan),
    target: scan?.target ?? null,
    stage,
    hint,
    reasons: [reason],
    diagnostics: [],
    guidance: hint ? [hint] : [],
    expectedScope: [],
    targetFormat: null,
    isScopeViolation: failure.code === 'scope_violation',
  }
}

export default function AssessmentDetail() {
  const { id } = useParams()
  const { selectAssessment, refresh: refreshAssessments } = useAssessments()
  // Set by the new-assessment form when the letter failed to upload after the assessment was created.
  const uploadError = useLocation().state?.uploadError ?? ''
  const scopeValueRef = useRef(null)
  const [assessment, setAssessment] = useState(null)
  const [scope, setScope] = useState([])
  const [scans, setScans] = useState([])
  const [scanPage, setScanPage] = useState(1)
  const [scanTotal, setScanTotal] = useState(0)
  const [stats, setStats] = useState(null)
  const [loadedFor, setLoadedFor] = useState(null)
  const [error, setError] = useState('')
  const [confirming, setConfirming] = useState(false)
  const [authError, setAuthError] = useState('')
  const [scopeForm, setScopeForm] = useState({ kind: 'host', value: '', in_scope: true })
  const [addingScope, setAddingScope] = useState(false)
  const [scopeError, setScopeError] = useState('')
  const [pendingRemoval, setPendingRemoval] = useState(null)
  const [removingScope, setRemovingScope] = useState(false)
  const [dryRunUrl, setDryRunUrl] = useState('')
  const [dryRunTool, setDryRunTool] = useState('http_checks')
  const [dryRunResult, setDryRunResult] = useState(null)
  const [scanLaunching, setScanLaunching] = useState(null)
  const [scanError, setScanError] = useState(null)

  const fetchScans = async (page) => {
    const { data } = await penpalApi.scans(id, { page, page_size: SCANS_PAGE_SIZE })
    const items = data?.items ?? []
    setScans(items)
    setScanTotal(data?.total ?? items.length)
    setScanPage(page)
  }
  const authPickerRef = useRef(null)
  const scopePaging = usePaged(scope, 8)

  // State is only written once the requests settle; `loading` is derived from loadedFor.
  const load = () => Promise.all([
    penpalApi.getAssessment(id),
    penpalApi.scope(id),
    penpalApi.scans(id, { page: 1, page_size: SCANS_PAGE_SIZE }),
    penpalApi.dashboard(id),
  ]).then(
    ([assessmentResponse, scopeResponse, scanResponse, dashboardResponse]) => {
      setAssessment(assessmentResponse.data)
      setScope(scopeResponse.data ?? [])
      setScans(scanResponse.data?.items ?? [])
      setScanTotal(scanResponse.data?.total ?? (scanResponse.data?.items?.length ?? 0))
      setScanPage(1)
      setStats(dashboardResponse.data)
      selectAssessment(Number(id))
      setError('')
    },
  )
    .catch((e) => setError(getErrorMessage(e)))
    .finally(() => setLoadedFor(id))

  const loadForId = useEffectEvent(() => load())
  useEffect(() => { loadForId() }, [id])

  useEffect(() => {
    if (!scans.some((scan) => scan.status === 'queued' || scan.status === 'running')) return
    const timer = setInterval(async () => {
      try {
        await fetchScans(scanPage)
        const dashboard = await penpalApi.dashboard(id)
        setStats(dashboard.data)
      } catch {
        clearInterval(timer)
      }
    }, 2500)
    return () => clearInterval(timer)
  }, [id, scans, scanPage]) // eslint-disable-line

  const openAuthPicker = () => {
    setScanError(null)
    authPickerRef.current?.click()
  }

  const documentUploaded = async (data) => {
    setAssessment(data)
    setAuthError('')
    setScanError(null)
    await refreshAssessments()
  }

  const confirmAuth = async () => {
    setConfirming(true)
    setAuthError('')
    try {
      const { data } = await penpalApi.confirmAuthorization(id)
      setAssessment(data)
      setScanError(null)
      await refreshAssessments()
    } catch (e) {
      setAuthError(getErrorMessage(e))
    } finally {
      setConfirming(false)
    }
  }

  const addScope = async (event) => {
    event.preventDefault()
    setAddingScope(true)
    setScopeError('')
    try {
      const { data } = await penpalApi.addScope(id, {
        kind: scopeForm.kind,
        value: scopeForm.value.trim(),
        in_scope: scopeForm.in_scope,
      })
      setScope((previous) => [...previous, data])
      setScopeForm((previous) => ({ ...previous, value: '' }))
    } catch (e) {
      setScopeError(getErrorMessage(e))
    } finally {
      setAddingScope(false)
    }
  }

  const confirmRemoveScope = async () => {
    if (!pendingRemoval) return
    setRemovingScope(true)
    setScopeError('')
    try {
      await penpalApi.deleteScope(id, pendingRemoval.id)
      setScope((previous) => previous.filter((item) => item.id !== pendingRemoval.id))
      setPendingRemoval(null)
    } catch (e) {
      setScopeError(getErrorMessage(e))
      setPendingRemoval(null)
    } finally {
      setRemovingScope(false)
    }
  }

  const dryRun = async () => {
    if (!dryRunUrl.trim()) return
    try {
      const { data } = await penpalApi.checkScope(id, {
        target: dryRunUrl.trim(),
        tool: dryRunTool,
        ports: [],
      })
      setDryRunResult(data)
    } catch (e) {
      setDryRunResult({ error: getErrorMessage(e) })
    }
  }

  const launchScan = async (scanType) => {
    const target = assessment?.target_base_url || assessment?.target_name
    if (!target) {
      setScanError({
        status: null,
        code: 'missing_target',
        message: 'Set the target base URL before running a scan.',
        tool: scanType.tool,
        profile: scanType.profile,
        scanLabel: scanType.label,
        target: null,
        reasons: [],
        diagnostics: [],
        guidance: ['Add a target base URL on this assessment, then launch the scan again.'],
        expectedScope: [],
        targetFormat: null,
        isScopeViolation: false,
      })
      return
    }
    setScanLaunching(scanType.label)
    try {
      await penpalApi.createScan(id, {
        tool: scanType.tool,
        profile: scanType.profile,
        target,
      })
      await fetchScans(1)
    } catch (e) {
      const parsed = parseApiError(e)
      setScanError({
        ...parsed,
        scanLabel: scanType.label,
        tool: parsed.tool ?? scanType.tool,
        profile: scanType.profile,
        target: parsed.target ?? target,
      })
    } finally {
      setScanLaunching(null)
    }
  }

  const handleAdjustScope = (suggestedKind) => {
    setScanError(null)
    if (suggestedKind && SCOPE_KINDS.includes(suggestedKind)) {
      setScopeForm((previous) => ({ ...previous, kind: suggestedKind }))
    }
    scopeValueRef.current?.focus()
  }

  if (loadedFor !== id) return <Spinner className="mt-16" />
  if (error) return <div className="ui-page ui-card"><EmptyState title="Couldn’t load this assessment">{error}</EmptyState></div>
  if (!assessment) return null

  const authorized = assessment.authorization_confirmed
  const hasDocument = Boolean(assessment.authorization_file_name)
  const latestScan = scanPage === 1 ? (scans[0] ?? null) : null
  const figures = [
    { label: 'Findings', value: stats?.total_findings ?? 0, to: '/findings' },
    { label: 'Confirmed', value: stats?.status_counts?.confirmed ?? 0, to: '/findings?status=confirmed' },
    { label: 'Pending review', value: stats?.status_counts?.pending ?? 0, to: '/findings?status=pending' },
    { label: 'AI coverage', value: `${Math.round(stats?.ai_coverage?.coverage_percent ?? 0)}%`, to: '/ai' },
  ]

  return (
    <div className="ui-page space-y-6">
      <PageHeader
        crumbs={[{ label: 'Assessments', to: '/assessments' }, { label: assessment.name }]}
        title={assessment.name}
        description={[assessment.target_name, assessment.target_base_url].filter(Boolean).join(' · ')}
        actions={<span className="ui-dot" style={{ '--dot': 'var(--color-primary)' }}>{labelize(assessment.status)}</span>}
      />

      {authorized ? (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-text-secondary">
          <span className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-success" aria-hidden="true" />
            Authorization confirmed.
          </span>
          <AuthorizationDocument assessment={assessment} onUploaded={documentUploaded} initialError={uploadError} inputRef={authPickerRef} />
        </div>
      ) : (
        <div className="ui-alert ui-alert--warning">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex min-w-0 items-start gap-3">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden="true" />
              <div className="min-w-0">
                <p className="font-medium text-text-primary">Authorization not confirmed</p>
                <p className="text-text-secondary">
                  Upload the signed authorization letter to confirm authorization. Scans stay blocked until then.
                </p>
                <div className="mt-2">
                  <AuthorizationDocument assessment={assessment} onUploaded={documentUploaded} initialError={uploadError} inputRef={authPickerRef} />
                </div>
              </div>
            </div>
            {/* Older assessments may hold a letter that was never confirmed. */}
            {hasDocument && (
              <button onClick={confirmAuth} disabled={confirming} data-variant="primary">
                {confirming ? 'Confirming…' : 'Confirm authorization'}
              </button>
            )}
          </div>
          {authError && <p role="alert" className="mt-2 text-danger">{authError}</p>}
        </div>
      )}

      <StatGrid items={figures} />

      <div className="grid items-start gap-4 lg:grid-cols-2">
        {/* Scope */}
        <Card title="Scope" description="Targets the scope guard allows or blocks.">

          {scopeError && <p role="alert" className="border-b border-border px-4.5 py-3 text-danger">{scopeError}</p>}

          {scope.length === 0 ? (
            <p className="px-4.5 py-6 text-center text-text-muted">No scope rules yet. Add the first one below.</p>
          ) : (
            <>
              <ul className="ui-list">
                {scopePaging.pageItems.map((entry) => (
                  <li key={entry.id}>
                    <span className="flex min-w-0 items-center gap-3">
                      <span
                        className="ui-dot w-16 shrink-0 text-[12px]"
                        style={{ '--dot': entry.in_scope ? 'var(--color-success)' : 'var(--color-danger)' }}
                      >
                        {entry.in_scope ? 'In scope' : 'Excluded'}
                      </span>
                      <span className="truncate font-mono text-[12px] text-text-primary">{entry.value}</span>
                      <span className="shrink-0 text-[12px] text-text-muted">{labelize(entry.kind)}</span>
                    </span>
                    <button type="button" onClick={() => setPendingRemoval(entry)} data-variant="ghost">Remove</button>
                  </li>
                ))}
              </ul>
              <Pagination page={scopePaging.page} pageSize={scopePaging.pageSize} total={scopePaging.total} onPageChange={scopePaging.setPage} />
            </>
          )}

          <form onSubmit={addScope} className="flex flex-wrap items-end gap-2 border-t border-border px-4.5 py-4">
            <label className="block">
              <span className="mb-1.5 block">Type</span>
              <select value={scopeForm.kind} onChange={(e) => setScopeForm((s) => ({ ...s, kind: e.target.value }))}>
                {SCOPE_KINDS.map((kind) => <option key={kind} value={kind}>{labelize(kind)}</option>)}
              </select>
            </label>
            <label className="block min-w-40 flex-1">
              <span className="mb-1.5 block">Value</span>
              <input
                ref={scopeValueRef}
                required
                value={scopeForm.value}
                onChange={(e) => setScopeForm((s) => ({ ...s, value: e.target.value }))}
                placeholder="target"
                className="w-full font-mono"
              />
            </label>
            <button type="submit" disabled={addingScope} data-variant="outline">{addingScope ? 'Adding…' : 'Add rule'}</button>
          </form>

          <div className="border-t border-border px-4.5 py-4">
            <p className="mb-2 font-medium text-text-primary">Test a target</p>
            <div className="flex flex-wrap gap-2">
              <select aria-label="Dry-run tool" value={dryRunTool} onChange={(e) => setDryRunTool(e.target.value)}>
                {DRY_RUN_TOOLS.map((tool) => <option key={tool} value={tool}>{labelize(tool)}</option>)}
              </select>
              <input
                type="text"
                placeholder="Dry-run a URL against scope"
                value={dryRunUrl}
                onChange={(e) => setDryRunUrl(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && dryRun()}
                className="min-w-0 flex-1 font-mono"
              />
              <button type="button" onClick={dryRun} data-variant="outline">Check</button>
            </div>
            {dryRunResult && (
              <div className="mt-3 space-y-1.5 rounded-md border border-border bg-surface p-3">
                <p
                  className="ui-dot font-medium"
                  style={{ '--dot': dryRunResult.allowed && !dryRunResult.error ? 'var(--color-success)' : 'var(--color-danger)' }}
                >
                  {dryRunResult.error ?? (dryRunResult.allowed ? 'Allowed' : 'Blocked')}
                </p>
                {dryRunResult.reasons?.length > 0 && <p className="text-text-muted">{dryRunResult.reasons.join('; ')}</p>}
                {dryRunResult.guidance?.length > 0 && (
                  <ul className="list-disc space-y-0.5 pl-5 text-text-secondary">
                    {dryRunResult.guidance.map((item) => <li key={item}>{item}</li>)}
                  </ul>
                )}
                {dryRunResult.expected_scope?.length > 0 && (
                  <p className="text-text-muted">Expected scope: {dryRunResult.expected_scope.join(' or ')}</p>
                )}
                {dryRunResult.target_format && <p className="text-text-muted">{dryRunResult.target_format}</p>}
              </div>
            )}
          </div>
        </Card>

        {/* Scans */}
        <Card
          title="Scans"
          description={authorized ? 'Every scan is checked against scope first.' : 'Upload the signed authorization letter to unlock scans.'}
          actions={<button type="button" onClick={load} data-variant="ghost">Refresh</button>}
        >

          <div className="space-y-3 border-b border-border px-4.5 py-4">
            {SCAN_GROUPS.map((group) => (
              <div key={group.tool} className="flex flex-wrap items-center gap-2">
                <span className="w-28 shrink-0 text-[12px] text-text-muted">{group.label}</span>
                {SCAN_TYPES.filter((t) => t.tool === group.tool).map((scanType) => (
                  <button
                    type="button"
                    key={scanType.label}
                    onClick={() => launchScan(scanType)}
                    disabled={!authorized || scanLaunching === scanType.label}
                    data-variant="outline"
                  >
                    {scanLaunching === scanType.label ? 'Launching…' : scanType.label}
                  </button>
                ))}
              </div>
            ))}
          </div>

          {latestScan?.status === 'completed' && (
            <div role="status" className="ui-alert ui-alert--success mx-4.5 mt-4 flex flex-wrap items-center justify-between gap-2">
              <p className="font-medium text-text-primary">
                {scanDisplayName(latestScan)} found {scanFindingCount(latestScan)} findings!
              </p>
              <span className="text-[12px] text-text-secondary">Scan #{latestScan.id}</span>
            </div>
          )}

          {latestScan?.status === 'failed' && (
            <div role="alert" className="ui-alert ui-alert--danger mx-4.5 mt-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 space-y-1">
                  <p className="font-medium text-text-primary">
                    {scanDisplayName(latestScan)} failed
                    {latestScan.failure?.stage ? ` at ${labelize(latestScan.failure.stage)}` : ''}
                  </p>
                  <p className="break-words text-text-secondary">
                    {latestScan.failure?.reason || latestScan.error || 'The scan failed without an error message.'}
                  </p>
                  {latestScan.failure?.hint && (
                    <p className="text-text-secondary">{latestScan.failure.hint}</p>
                  )}
                </div>
                <button
                  type="button"
                  data-variant="outline"
                  onClick={() => setScanError(scanFailureErrorInfo(latestScan))}
                >
                  View error details
                </button>
              </div>
            </div>
          )}

          {latestScan?.status === 'cancelled' && (
            <div role="status" className="ui-alert ui-alert--info mx-4.5 mt-4">
              {scanDisplayName(latestScan)} was cancelled.
            </div>
          )}

          {scans.length === 0 ? (
            <EmptyState icon={Radar} title="No scans yet">Launch one above. Results show up here as they run.</EmptyState>
          ) : (
            <>
              <ul className="ui-list">
                {scans.map((scan) => {
                  const active = scan.status === 'running' || scan.status === 'queued'
                  return (
                    <li key={scan.id} className="flex-wrap">
                      <span className="min-w-0">
                        <span className="block font-medium text-text-primary">
                          {scanDisplayName(scan)}
                        </span>
                        <span className="block font-mono text-[12px] text-text-muted">#{scan.id}</span>
                        {scan.status === 'failed' && (
                          <span className="mt-1 block break-words text-[12px] text-danger">
                            {scan.failure?.reason || scan.error || 'The scan failed without an error message.'}
                          </span>
                        )}
                      </span>
                      <span className="flex items-center gap-3">
                        {active && (
                          <span className="ui-bar w-24" aria-label={`${scan.progress}% complete`}>
                            <span style={{ width: `${scan.progress ?? 0}%`, background: 'var(--color-info)' }} />
                          </span>
                        )}
                        {scan.status === 'failed' && (
                          <button
                            type="button"
                            data-variant="ghost"
                            aria-label={`Error details for scan #${scan.id}`}
                            onClick={() => setScanError(scanFailureErrorInfo(scan))}
                          >
                            Details
                          </button>
                        )}
                        <span className="ui-dot whitespace-nowrap text-[12px]" style={{ '--dot': SCAN_STATUS_COLOR[scan.status] }}>
                          {labelize(scan.status)}{active ? ` · ${scan.progress ?? 0}%` : ''}
                        </span>
                      </span>
                    </li>
                  )
                })}
              </ul>
              <Pagination
                page={scanPage}
                pageSize={SCANS_PAGE_SIZE}
                total={scanTotal}
                onPageChange={(page) => fetchScans(page).catch((e) => setError(getErrorMessage(e)))}
              />
            </>
          )}
        </Card>
      </div>

      <ScanErrorModal
        errorInfo={scanError}
        onClose={() => setScanError(null)}
        onAdjustScope={handleAdjustScope}
        onConfirmAuth={hasDocument ? confirmAuth : openAuthPicker}
        confirmAuthLabel={hasDocument ? 'Confirm authorization' : 'Upload authorization letter'}
      />

      <Modal
        open={Boolean(pendingRemoval)}
        onClose={() => !removingScope && setPendingRemoval(null)}
        tone="danger"
        size="sm"
        icon={<Trash2 className="h-4 w-4" aria-hidden="true" />}
        title="Remove scope rule"
        footer={(
          <>
            <button
              type="button"
              onClick={() => setPendingRemoval(null)}
              disabled={removingScope}
              data-variant="outline"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={confirmRemoveScope}
              disabled={removingScope}
              data-variant="danger"
            >
              {removingScope ? 'Removing…' : 'Remove'}
            </button>
          </>
        )}
      >
        {pendingRemoval && (
          <div className="space-y-2.5">
            <p className="text-text-secondary">
              Remove this rule from the assessment scope? Future scans targeting it will be evaluated without this rule.
            </p>
            <div className="flex items-center justify-between gap-2 rounded-md border border-border bg-surface px-3 py-2">
              <span className="truncate font-mono text-[12px] text-text-primary">{pendingRemoval.value}</span>
              <span className="shrink-0 text-[12px] text-text-muted">{labelize(pendingRemoval.kind)}</span>
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}
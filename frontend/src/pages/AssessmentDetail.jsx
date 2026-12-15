import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Trash2 } from 'lucide-react'
import Modal from '../components/common/Modal'
import Spinner from '../components/common/Spinner'
import ScanErrorModal from '../components/scans/ScanErrorModal'
import { getErrorMessage, parseApiError } from '../utils/errors'
import { labelize } from '../utils/findings'
import { penpalApi } from '../services/penpalApi'
import { useAssessments } from '../context/AssessmentContext'

const SCAN_TYPES = [
  { label: 'Nmap quick', tool: 'nmap', profile: 'quick' },
  { label: 'Nmap standard', tool: 'nmap', profile: 'standard' },
  { label: 'ZAP baseline', tool: 'zap', profile: 'baseline' },
  { label: 'ZAP active_limited', tool: 'zap', profile: 'active_limited' },
  { label: 'HTTP config baseline', tool: 'http_checks', profile: 'config_baseline' },
]

const DRY_RUN_TOOLS = ['http_checks', 'nmap', 'zap', 'whatweb', 'curl', 'dig', 'whois']
const SCOPE_KINDS = ['host', 'ip', 'cidr', 'url_prefix', 'port']

export default function AssessmentDetail() {
  const { id } = useParams()
  const { selectAssessment, refresh: refreshAssessments } = useAssessments()
  const scopeValueRef = useRef(null)
  const [assessment, setAssessment] = useState(null)
  const [scope, setScope] = useState([])
  const [scans, setScans] = useState([])
  const [stats, setStats] = useState(null)
  const [loading, setLoading] = useState(true)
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

  const load = async () => {
    setLoading(true)
    setError('')
    try {
      const [assessmentResponse, scopeResponse, scanResponse, dashboardResponse] = await Promise.all([
        penpalApi.getAssessment(id),
        penpalApi.scope(id),
        penpalApi.scans(id, { page: 1, page_size: 20 }),
        penpalApi.dashboard(id),
      ])
      setAssessment(assessmentResponse.data)
      setScope(scopeResponse.data ?? [])
      setScans(scanResponse.data?.items ?? [])
      setStats(dashboardResponse.data)
      selectAssessment(Number(id))
    } catch (e) {
      setError(getErrorMessage(e))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [id]) // eslint-disable-line

  useEffect(() => {
    if (!scans.some((scan) => scan.status === 'queued' || scan.status === 'running')) return
    const timer = setInterval(async () => {
      try {
        const { data } = await penpalApi.scans(id, { page: 1, page_size: 20 })
        setScans(data?.items ?? [])
        const dashboard = await penpalApi.dashboard(id)
        setStats(dashboard.data)
      } catch {
        clearInterval(timer)
      }
    }, 2500)
    return () => clearInterval(timer)
  }, [id, scans])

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
      const { data } = await penpalApi.scans(id, { page: 1, page_size: 20 })
      setScans(data?.items ?? [])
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

  if (loading) return <Spinner className="mt-16" />
  if (error) return <div className="ui-page ui-panel text-center text-text-secondary">{error}</div>
  if (!assessment) return null

  const authorized = assessment.authorization_confirmed

  return (
    <div className="ui-page space-y-4">
      <div>
        <p className="ui-caption mb-0.5">
          <Link to="/assessments" className="hover:text-primary">Assessments</Link>
          {' / '}
          <span className="text-text-primary">{assessment.name}</span>
        </p>
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h1>{assessment.name}</h1>
            <p className="ui-caption mt-0.5">{assessment.target_name} · {assessment.target_base_url ?? 'No base URL'}</p>
          </div>
          <span className="ui-badge ui-badge--neutral">{labelize(assessment.status)}</span>
        </div>
      </div>

      {!authorized && (
        <div className="ui-alert ui-alert--warning space-y-2">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-[12px] font-semibold text-text-primary">Authorization not confirmed</p>
              <p className="text-text-secondary">Scans stay blocked until written authorization is recorded.</p>
            </div>
            <button onClick={confirmAuth} disabled={confirming} data-variant="primary">
              {confirming ? 'Confirming…' : 'Confirm authorization'}
            </button>
          </div>
          {authError && <p className="text-danger">{authError}</p>}
        </div>
      )}

      {authorized && (
        <div className="ui-alert ui-alert--success flex items-center gap-2">
          <span className="h-1.5 w-1.5 rounded-full bg-success" />
          <p className="text-success">Authorization confirmed.</p>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: 'Findings', value: stats?.total_findings ?? 0 },
          { label: 'Confirmed', value: stats?.status_counts?.confirmed ?? 0 },
          { label: 'Pending', value: stats?.status_counts?.pending ?? 0 },
          { label: 'AI coverage', value: `${stats?.ai_coverage?.coverage_percent ?? 0}%` },
        ].map(({ label, value }) => (
          <div key={label} className="ui-panel">
            <p className="ui-caption uppercase tracking-[0.4px]">{label}</p>
            <p className="ui-stat-value mt-1">{value}</p>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap gap-2">
        <Link to="/" className="ui-button" data-variant="outline">Dashboard</Link>
        <Link to="/findings" className="ui-button" data-variant="outline">Findings</Link>
        <Link to="/reports" className="ui-button" data-variant="outline">Reports</Link>
      </div>

      <div className="grid gap-3 lg:grid-cols-2">
        <div className="ui-panel">
          <p className="ui-section-heading mb-3">Scope</p>
          {scopeError && (
            <div className="ui-alert ui-alert--danger mb-3">
              <p className="text-danger">{scopeError}</p>
            </div>
          )}
          {scope.length === 0 ? (
            <p className="mb-3 text-text-secondary">No scope entries defined.</p>
          ) : (
            <div className="mb-3 space-y-1.5">
              {scope.map((entry) => (
                <div key={entry.id} className="flex items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: entry.in_scope ? 'var(--color-success)' : 'var(--color-danger)' }} />
                    <span className="truncate font-mono text-text-primary">{entry.value}</span>
                    <span className="shrink-0 text-text-muted">{labelize(entry.kind)}</span>
                  </div>
                  <button type="button" onClick={() => setPendingRemoval(entry)} data-variant="ghost">Remove</button>
                </div>
              ))}
            </div>
          )}
          <form onSubmit={addScope} className="mb-3 flex flex-wrap items-end gap-2">
            <label className="block">
              <span className="mb-1 block">Kind</span>
              <select value={scopeForm.kind} onChange={(e) => setScopeForm((s) => ({ ...s, kind: e.target.value }))}>
                {SCOPE_KINDS.map((kind) => <option key={kind} value={kind}>{labelize(kind)}</option>)}
              </select>
            </label>
            <label className="block flex-1">
              <span className="mb-1 block">Value</span>
              <input
                ref={scopeValueRef}
                required
                value={scopeForm.value}
                onChange={(e) => setScopeForm((s) => ({ ...s, value: e.target.value }))}
                placeholder="target"
                className="w-full"
              />
            </label>
            <button type="submit" disabled={addingScope} data-variant="primary">{addingScope ? 'Adding…' : 'Add'}</button>
          </form>
          <div className="flex flex-wrap gap-2">
            <select
              aria-label="Dry-run tool"
              value={dryRunTool}
              onChange={(e) => setDryRunTool(e.target.value)}
            >
              {DRY_RUN_TOOLS.map((tool) => <option key={tool} value={tool}>{labelize(tool)}</option>)}
            </select>
            <input type="text" placeholder="Dry-run a URL against scope" value={dryRunUrl} onChange={(e) => setDryRunUrl(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && dryRun()} className="min-w-0 flex-1" />
            <button type="button" onClick={dryRun} data-variant="outline">Check</button>
          </div>
          {dryRunResult && (
            <div className="mt-2 space-y-1 text-[11px]">
              <p style={{ color: dryRunResult.error ? 'var(--color-danger)' : dryRunResult.allowed ? 'var(--color-success)' : 'var(--color-danger)' }}>
                {dryRunResult.error ?? (dryRunResult.allowed ? 'Allowed' : 'Blocked')}
              </p>
              {dryRunResult.reasons?.length > 0 && <p className="text-text-muted">{dryRunResult.reasons.join('; ')}</p>}
              {dryRunResult.guidance?.length > 0 && (
                <ul className="mt-1 list-disc space-y-0.5 pl-4 text-text-muted">
                  {dryRunResult.guidance.map((item) => <li key={item}>{item}</li>)}
                </ul>
              )}
              {dryRunResult.expected_scope?.length > 0 && (
                <p className="mt-1 text-text-muted">
                  Expected scope: {dryRunResult.expected_scope.join(' or ')}
                </p>
              )}
              {dryRunResult.target_format && (
                <p className="text-text-muted">{dryRunResult.target_format}</p>
              )}
            </div>
          )}
        </div>

        <div className="ui-panel">
          <div className="mb-3 flex items-center justify-between gap-2">
            <p className="ui-section-heading">Scans</p>
            <button type="button" onClick={load} data-variant="ghost">Refresh</button>
          </div>
          <div className="mb-3 flex flex-wrap gap-2">
            {SCAN_TYPES.map((scanType) => (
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
          {scans.length === 0 ? (
            <p className="text-text-secondary">No scans yet.</p>
          ) : (
            <div className="space-y-1.5">
              {scans.map((scan) => (
                <div key={scan.id} className="flex items-center justify-between gap-3 text-[11px]">
                  <span className="font-mono text-text-primary">#{scan.id} {scan.tool}/{scan.profile}</span>
                  <span className="text-text-secondary">{scan.status} · {scan.progress}%</span>
                </div>
              ))}
            </div>
          )}
          {!authorized && <p className="ui-caption mt-2">Confirm authorization to unlock scans.</p>}
        </div>
      </div>

      <ScanErrorModal
        errorInfo={scanError}
        onClose={() => setScanError(null)}
        onAdjustScope={handleAdjustScope}
        onConfirmAuth={confirmAuth}
      />

      <Modal
        open={Boolean(pendingRemoval)}
        onClose={() => !removingScope && setPendingRemoval(null)}
        tone="danger"
        size="sm"
        icon={<Trash2 className="h-4 w-4" aria-hidden="true" />}
        eyebrow={<span className="ui-badge ui-badge--danger">Scope rule</span>}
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
            <div className="flex items-center justify-between gap-2 rounded-[2px] border border-border bg-surface px-3 py-2">
              <span className="truncate font-mono text-text-primary">{pendingRemoval.value}</span>
              <span className="ui-badge ui-badge--neutral shrink-0">{labelize(pendingRemoval.kind)}</span>
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}

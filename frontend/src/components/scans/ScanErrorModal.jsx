import { AlertTriangle, ShieldAlert } from 'lucide-react'
import Modal from '../common/Modal'
import { labelize } from '../../utils/findings'

function suggestScopeKind(expectedScope) {
  const match = /^([a-z_]+)\s*\(/.exec(expectedScope?.[0] ?? '')
  return match?.[1]
}

export default function ScanErrorModal({
  errorInfo,
  onClose,
  onAdjustScope,
  onConfirmAuth,
  confirmAuthLabel = 'Confirm authorization',
}) {
  if (!errorInfo) return null

  const status = errorInfo.status
  const code = errorInfo.code
  const tool = errorInfo.tool
  const profile = errorInfo.profile
  const target = errorInfo.target
  const stage = errorInfo.stage
  const diagnostics = errorInfo.diagnostics ?? []
  const reasons = errorInfo.reasons ?? []
  const guidance = errorInfo.guidance ?? []
  const expectedScope = errorInfo.expectedScope ?? errorInfo.expected_scope ?? []
  const targetFormat = errorInfo.targetFormat ?? errorInfo.target_format
  const isExecutionFailure = errorInfo.isExecutionFailure ?? false
  const isScopeViolation = errorInfo.isScopeViolation
    ?? diagnostics.some((item) => item.code === 'no_scope_match')
    ?? false

  const authDiagnostic = diagnostics.some(
    (item) => item.code === 'authorization_unconfirmed',
  )
  const displayTool = errorInfo.scanLabel
    || (tool ? `${labelize(tool)}${profile ? ` ${labelize(profile)}` : ''}` : 'Scan')
  const errorCode = [status, code].filter(Boolean).join(' ')
  const summary = diagnostics.find((item) => item.reason)?.reason
    || reasons[0]
    || errorInfo.message
    || 'The target could not be approved for this scan.'
  const recommendedStep = guidance[0]
    || diagnostics.find((item) => item.fix)?.fix
    || errorInfo.hint
    || (isExecutionFailure
      ? 'Review the error details, fix the cause, then launch the scan again.'
      : isScopeViolation
        ? 'Use a private or loopback target, or ask an administrator to allow this host.'
        : null)

  const footer = (
    <>
      {authDiagnostic && onConfirmAuth && (
        <button type="button" onClick={onConfirmAuth} data-variant="outline">
          {confirmAuthLabel}
        </button>
      )}
      {isScopeViolation && onAdjustScope && !authDiagnostic && (
        <button
          type="button"
          onClick={() => onAdjustScope(suggestScopeKind(expectedScope))}
          data-variant="outline"
        >
          Adjust scope
        </button>
      )}
      <button type="button" onClick={onClose} data-variant="primary">
        Close
      </button>
    </>
  )

  return (
    <Modal
      open={Boolean(errorInfo)}
      onClose={onClose}
      showCloseButton={false}
      showToneAccent={false}
      tone={isScopeViolation ? 'danger' : 'warning'}
      size="md"
      icon={isScopeViolation
        ? <ShieldAlert className="h-4 w-4" aria-hidden="true" />
        : <AlertTriangle className="h-4 w-4" aria-hidden="true" />}
      title={isScopeViolation
        ? 'Scan target rejected by the scope guard'
        : isExecutionFailure
          ? 'Scan failed'
          : 'Unable to launch scan'}
      footer={footer}
    >
      <div className="space-y-4">
        <p className="text-sm leading-relaxed text-text-secondary">{summary}</p>

        <dl className="grid grid-cols-[4.5rem_minmax(0,1fr)] gap-x-3 gap-y-2 rounded-lg bg-surface px-3.5 py-3 text-sm">
          {target && (
            <>
              <dt className="font-semibold text-text-secondary">Target</dt>
              <dd className="min-w-0 break-all font-mono text-text-primary">{target}</dd>
            </>
          )}
          <dt className="font-semibold text-text-secondary">Scanner</dt>
          <dd className="min-w-0 wrap-break-word text-text-primary">{displayTool}</dd>
          {stage && (
            <>
              <dt className="font-semibold text-text-secondary">Stage</dt>
              <dd className="wrap-break-word font-mono text-text-primary">{stage}</dd>
            </>
          )}
          {errorCode && (
            <>
              <dt className="font-semibold text-text-secondary">Error</dt>
              <dd className="wrap-break-word font-mono text-text-primary">{errorCode}</dd>
            </>
          )}
        </dl>

        {recommendedStep && (
          <section>
            <h3 className="mb-1 text-sm font-semibold text-text-primary">
              Recommended step
            </h3>
            <p className="text-sm leading-relaxed text-text-secondary">
              {recommendedStep}
            </p>
          </section>
        )}

        {diagnostics.length > 0 && (
          <section className="border-t border-border pt-3">
            <h3 className="mb-1.5 text-xs font-medium text-text-secondary">
              Diagnostics
            </h3>
            <ul className="flex flex-wrap gap-1.5">
              {diagnostics.map((item, index) => (
                <li
                  key={`${item.code || 'diagnostic'}-${index}`}
                  className="break-all rounded bg-surface px-2 py-1 font-mono text-xs text-danger"
                >
                  {item.code || item.reason}
                </li>
              ))}
            </ul>
          </section>
        )}

        {(targetFormat || expectedScope.length > 0) && (
          <section className="border-t border-border pt-3">
            <h3 className="mb-1.5 text-xs font-medium text-text-secondary">
              Accepted formats
            </h3>
            {targetFormat && (
              <p className="mb-1.5 text-sm text-text-secondary">{targetFormat}</p>
            )}
            {expectedScope.length > 0 && (
              <ul className="flex flex-wrap gap-1.5">
                {expectedScope.map((entry) => (
                  <li
                    key={entry}
                    className="break-all rounded bg-surface px-2 py-1 font-mono text-xs text-text-primary"
                  >
                    {entry}
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}
      </div>
    </Modal>
  )
}
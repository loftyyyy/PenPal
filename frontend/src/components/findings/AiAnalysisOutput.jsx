import { useState } from 'react'
import { labelize } from '../../utils/findings'

function humanText(value) {
  if (value === null || value === undefined || value === '') return null
  if (typeof value === 'string') return value
  if (typeof value === 'number' || typeof value === 'boolean') return String(value)
  return JSON.stringify(value)
}

function textField(output, key) {
  return humanText(output[key])
}

function TextBlock({ title, value }) {
  const text = humanText(value)
  if (!text) return null
  return (
    <div>
      <p className="mb-0.5 text-[12px] font-medium text-text-muted">{title}</p>
      <p className="whitespace-pre-wrap text-text-secondary">{text}</p>
    </div>
  )
}

function ListBlock({ title, items }) {
  if (!Array.isArray(items) || items.length === 0) return null
  return (
    <div>
      <p className="mb-0.5 text-[12px] font-medium text-text-muted">{title}</p>
      <ul className="list-disc space-y-1 pl-5 text-text-secondary">
        {items.map((item, index) => (
          <li key={index}>{humanText(item)}</li>
        ))}
      </ul>
    </div>
  )
}

/* In compact mode, secondary blocks fold under "More detail". */
function More({ compact, children }) {
  const hasContent = Array.isArray(children) ? children.some(Boolean) : Boolean(children)
  if (!compact) return children
  if (!hasContent) return null
  return (
    <details className="ui-disclosure">
      <summary>More detail</summary>
      <div className="mt-3 space-y-3">{children}</div>
    </details>
  )
}

function InterpretView({ output, compact }) {
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        {output.suggested_severity && (
          <span className={`ui-badge ui-badge--severity ui-badge--${output.suggested_severity}`}>
            Suggested {labelize(output.suggested_severity)}
          </span>
        )}
        {output.confidence && <span className="ui-badge ui-badge--neutral">{labelize(output.confidence)} confidence</span>}
        {typeof output.likely_false_positive === 'boolean' && (
          <span className={`ui-badge ${output.likely_false_positive ? 'ui-badge--warning' : 'ui-badge--neutral'}`}>
            {output.likely_false_positive ? 'Possibly false positive' : 'Not flagged as false positive'}
          </span>
        )}
        {output.owasp_category && <span className="ui-badge ui-badge--neutral">{output.owasp_category}</span>}
      </div>
      <TextBlock title="Plain language" value={output.plain_language_explanation} />
      <More compact={compact}>
        <TextBlock title="Why it matters" value={output.why_it_matters} />
        <TextBlock title="Severity rationale" value={output.severity_rationale} />
        <ListBlock title="Verification hints" items={output.verification_hints} />
      </More>
    </div>
  )
}

function RemediateView({ output, compact }) {
  return (
    <div className="space-y-3">
      {output.effort && <span className="ui-badge ui-badge--neutral">{labelize(output.effort)} effort</span>}
      <TextBlock title="Summary" value={output.summary} />
      <More compact={compact}>
        <ListBlock title="Steps" items={output.steps} />
        {textField(output, 'code_or_config_example') && (
          <div>
            <p className="ui-caption">Code or config example</p>
            <pre className="ui-code max-h-64 overflow-auto whitespace-pre-wrap break-all">{output.code_or_config_example}</pre>
          </div>
        )}
        <ListBlock title="References (unverified)" items={output.references} />
      </More>
    </div>
  )
}

function SummaryView({ output }) {
  return (
    <div className="space-y-3">
      <TextBlock title="Executive summary" value={output.executive_summary} />
      <ListBlock title="Key risks" items={output.key_risks} />
      <TextBlock title="Limitations" value={output.limitations_note} />
    </div>
  )
}

const FUNCTION_LABEL = { interpret: 'Interpretation', remediate: 'Remediation', summary: 'Summary' }

const VIEWS = {
  interpret: InterpretView,
  remediate: RemediateView,
  summary: SummaryView,
}

function safeJson(output) {
  try {
    return JSON.stringify(output, null, 2)
  } catch {
    return null
  }
}

export default function AiAnalysisOutput({
  analysis,
  className = '',
  view: controlledView,
  onViewChange,
  showViewToggle = true,
  compact = false,
}) {
  const [localView, setLocalView] = useState('human')
  const view = controlledView ?? localView
  const changeView = onViewChange ?? setLocalView
  const output = analysis.output
  const View = VIEWS[analysis.function]
  const json = safeJson(output)

  return (
    <div className={className}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-medium text-text-primary">{compact ? (FUNCTION_LABEL[analysis.function] ?? labelize(analysis.function)) : labelize(analysis.function)}</span>
          <span className="ui-caption font-mono">
            {analysis.provider}/{analysis.model}{analysis.latency_ms ? ` · ${analysis.latency_ms} ms` : ''}
          </span>
        </div>
        {showViewToggle && (
          <div role="tablist" aria-label="AI output view" className="flex gap-1">
            <button
              type="button"
              role="tab"
              aria-selected={view === 'human'}
              data-variant={view === 'human' ? 'outline' : 'ghost'}
              onClick={() => changeView('human')}
            >
              Human view
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={view === 'json'}
              data-variant={view === 'json' ? 'outline' : 'ghost'}
              onClick={() => changeView('json')}
            >
              JSON
            </button>
          </div>
        )}
      </div>

      {analysis.error && <p className="mb-2 text-danger">{analysis.error}</p>}

      {view === 'json' ? (
        output === null || output === undefined ? (
          <p className="text-text-secondary">No structured output was stored for this analysis.</p>
        ) : json === null || json === undefined ? (
          <p className="text-text-secondary">Stored output is not valid JSON.</p>
        ) : (
          <pre className="ui-code max-h-64 overflow-auto whitespace-pre-wrap break-all">{json}</pre>
        )
      ) : !output || typeof output !== 'object' ? (
        <p className="text-text-secondary">No structured output was stored for this analysis.</p>
      ) : View ? (
        <View output={output} compact={compact} />
      ) : (
        <div className="space-y-2">
          {Object.entries(output).map(([key, value]) => (
            <TextBlock key={key} title={labelize(key)} value={value} />
          ))}
          {Object.keys(output).length === 0 && <p className="text-text-secondary">No readable fields in this output.</p>}
        </div>
      )}
    </div>
  )
}

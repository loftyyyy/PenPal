import { Check, Download, Info, X } from 'lucide-react'
import BrowserFrame from './BrowserFrame'
import StatusChip from './StatusChip'

/* Illustrative mini versions of PenPal screens, rebuilt at a readable size.
   Example data only; the target is the reserved app.example.test. */

const label = 'font-geist-mono text-xs text-lp-faint'

function Bar({ name, value, total }) {
  return (
    <div>
      <div className="flex items-center justify-between text-[13px]">
        <span className="text-lp-muted">{name}</span>
        <span className="font-geist-mono text-lp-text">{value}</span>
      </div>
      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-lp-border">
        <div className="h-full rounded-full bg-lp-accent" style={{ width: `${(value / total) * 100}%` }} />
      </div>
    </div>
  )
}

function Ring({ value }) {
  const r = 34
  const c = 2 * Math.PI * r
  return (
    <svg viewBox="0 0 88 88" className="size-24 -rotate-90" aria-hidden="true">
      <circle cx="44" cy="44" r={r} fill="none" stroke="var(--color-lp-border)" strokeWidth="9" />
      <circle
        cx="44"
        cy="44"
        r={r}
        fill="none"
        stroke="var(--color-lp-accent)"
        strokeWidth="9"
        strokeLinecap="round"
        strokeDasharray={`${c * value} ${c}`}
      />
    </svg>
  )
}

export function HeroPreview() {
  return (
    <BrowserFrame title="penpal / assessment overview">
      <div className="grid divide-y divide-lp-border text-left md:grid-cols-3 md:divide-x md:divide-y-0">
        <div className="p-6">
          <p className={label}>Needs attention</p>
          <p className="mt-3 font-geist-mono text-3xl text-lp-text">7</p>
          <p className="mt-1 text-sm text-lp-muted">findings waiting for review</p>
          <dl className="mt-5 space-y-2 text-[13px]">
            {[
              ['Need a retest', 2],
              ['Not analyzed by AI', 1],
              ['Failed scans', 0],
            ].map(([k, v]) => (
              <div key={k} className="flex justify-between">
                <dt className="text-lp-muted">{k}</dt>
                <dd className="font-geist-mono text-lp-text">{v}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div className="p-6">
          <p className={label}>Verification status</p>
          <p className="mt-3 font-geist-mono text-3xl text-lp-text">18</p>
          <p className="mt-1 text-sm text-lp-muted">findings in this assessment</p>
          <div className="mt-5 space-y-3">
            <Bar name="Confirmed" value={9} total={18} />
            <Bar name="Pending" value={7} total={18} />
            <Bar name="False positive" value={1} total={18} />
            <Bar name="Needs retest" value={1} total={18} />
          </div>
        </div>
        <div className="p-6">
          <p className={label}>AI coverage</p>
          <p className="mt-3 font-geist-mono text-3xl text-lp-text">17 / 18</p>
          <p className="mt-1 text-sm text-lp-muted">findings analyzed by AI</p>
          <div className="mt-5 flex items-center gap-4">
            <Ring value={17 / 18} />
            <p className="text-[13px] text-lp-muted">
              <span className="font-geist-mono text-lg text-lp-text">94%</span>
              <br />
              advisory only
            </p>
          </div>
        </div>
      </div>
    </BrowserFrame>
  )
}

export function ScopePreview() {
  return (
    <BrowserFrame title="penpal / assessment / scope">
      <div className="space-y-5 p-5 md:p-6">
        <div>
          <p className={label}>Scope rules</p>
          <ul className="mt-3 divide-y divide-lp-border rounded-lg border border-lp-border">
            {[
              ['host', 'app.example.test'],
              ['path', '/api/*'],
            ].map(([type, value]) => (
              <li key={value} className="flex items-center gap-3 px-4 py-3 text-sm">
                <span className="w-10 font-geist-mono text-xs text-lp-faint">{type}</span>
                <span className="font-geist-mono text-lp-text">{value}</span>
                <span className="ml-auto">
                  <StatusChip tone="confirmed">allow</StatusChip>
                </span>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <p className={label}>Test a target</p>
          <div className="mt-3 flex gap-2">
            <div className="flex h-10 min-w-0 flex-1 items-center rounded-lg border border-lp-border-strong bg-lp-bg px-3 font-geist-mono text-[13px] text-lp-text">
              <span className="truncate">https://app.example.test/login</span>
            </div>
            <span className="flex h-10 items-center rounded-lg border border-lp-border-strong px-4 text-sm text-lp-text">
              Check
            </span>
          </div>
          <ul className="mt-3 space-y-2 text-[13px]">
            <li className="flex items-center justify-between gap-3">
              <span className="truncate font-geist-mono text-lp-muted">app.example.test/login</span>
              <StatusChip tone="confirmed" icon={Check}>Allowed</StatusChip>
            </li>
            <li className="flex items-center justify-between gap-3">
              <span className="truncate font-geist-mono text-lp-muted">example.com</span>
              <StatusChip tone="blocked" icon={X}>Blocked</StatusChip>
            </li>
          </ul>
        </div>
      </div>
    </BrowserFrame>
  )
}

function Severity({ source, value, highlight }) {
  return (
    <div
      className={`rounded-lg border p-4 ${
        highlight ? 'border-lp-accent/60 bg-lp-accent-soft' : 'border-lp-border bg-lp-bg'
      }`}
    >
      <p className={label}>{source}</p>
      <p className="mt-2 text-base font-medium text-lp-text">{value}</p>
    </div>
  )
}

export function VerifyPreview() {
  return (
    <BrowserFrame title="penpal / findings / #14">
      <div className="space-y-5 p-5 md:p-6">
        <div>
          <p className="text-base font-medium text-lp-text">Session cookie missing HttpOnly flag</p>
          <p className="mt-1 font-geist-mono text-xs text-lp-faint">GET /login · curl</p>
        </div>
        <div className="grid grid-cols-3 gap-3">
          <Severity source="Tool" value="Low" />
          <Severity source="AI" value="Medium" highlight />
          <Severity source="Final" value="Medium" />
        </div>
        <div>
          <p className={label}>Assessor decision</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <StatusChip tone="confirmed" icon={Check}>Confirmed</StatusChip>
            <StatusChip active={false}>False positive</StatusChip>
            <StatusChip active={false}>Needs retest</StatusChip>
          </div>
        </div>
      </div>
    </BrowserFrame>
  )
}

export function ReportsPreview() {
  const rows = [
    ['PDF', 4, 'Dec 15, 17:03'],
    ['HTML', 3, 'Dec 15, 16:02'],
    ['PDF', 2, 'Dec 15, 15:36'],
  ]
  return (
    <BrowserFrame title="penpal / reports">
      <div className="p-5 md:p-6">
        <p className="flex items-start gap-2 text-[13px] text-lp-muted">
          <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-lp-accent" />
          Confirmed findings only. Unreviewed AI suggestions are left out.
        </p>
        <ul className="mt-4 divide-y divide-lp-border rounded-lg border border-lp-border">
          {rows.map(([fmt, n, date]) => (
            <li key={n} className="flex items-center gap-4 px-4 py-3">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm text-lp-text">app.example.test report</p>
                <p className="font-geist-mono text-xs text-lp-faint">
                  {fmt} · #{n}
                </p>
              </div>
              <StatusChip tone="confirmed">Ready</StatusChip>
              <span className="hidden font-geist-mono text-xs text-lp-faint sm:inline">{date}</span>
              <Download aria-hidden="true" className="size-4 shrink-0 text-lp-muted" />
            </li>
          ))}
        </ul>
      </div>
    </BrowserFrame>
  )
}

export function AuditPreview() {
  const rows = [
    ['17:09:33', 'finding.verified', 'finding #14'],
    ['17:04:05', 'report.generated', 'report #4'],
    ['16:58:12', 'ai.analyzed', 'finding #14'],
    ['16:41:50', 'scan.scope_denied', 'example.com'],
    ['16:40:02', 'scan.completed', 'scan #9'],
  ]
  return (
    <BrowserFrame title="penpal / audit log">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[520px] text-left text-[13px]">
          <thead>
            <tr className="border-b border-lp-border">
              {['Time', 'Action', 'By', 'Target'].map((h) => (
                <th key={h} scope="col" className="px-5 py-3 font-geist-mono text-xs font-normal text-lp-faint">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-lp-border">
            {rows.map(([time, action, target]) => (
              <tr key={time}>
                <td className="px-5 py-3 font-geist-mono text-xs text-lp-faint">{time}</td>
                <td className="px-5 py-3">
                  <span
                    className={`rounded-md border px-2 py-0.5 font-geist-mono text-xs ${
                      action === 'scan.scope_denied'
                        ? 'border-lp-blocked/30 text-lp-blocked'
                        : 'border-lp-border-strong text-lp-text'
                    }`}
                  >
                    {action}
                  </span>
                </td>
                <td className="px-5 py-3">
                  <span className="flex items-center gap-2 text-lp-muted">
                    <span aria-hidden="true" className="size-2 rounded-full bg-lp-accent" />
                    Assessor
                  </span>
                </td>
                <td className="px-5 py-3 font-geist-mono text-xs text-lp-muted">{target}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </BrowserFrame>
  )
}

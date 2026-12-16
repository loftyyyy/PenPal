import { useState } from 'react'
import { Download, ExternalLink, FileText, Info, Loader2, X } from 'lucide-react'
import Spinner from '../components/common/Spinner'
import PageHeader from '../components/common/PageHeader'
import EmptyState, { NoAssessment } from '../components/common/EmptyState'
import DataTable from '../components/common/DataTable'
import Pagination from '../components/common/Pagination'
import usePaged from '../hooks/usePaged'
import { getErrorMessage } from '../utils/errors'
import { useAssessments } from '../context/assessments'
import { penpalApi } from '../services/penpalApi'
import useRequest from '../hooks/useRequest'
import { labelize } from '../utils/findings'

const STATUS_COLOR = {
  ready: 'var(--color-success)',
  failed: 'var(--color-danger)',
  pending: 'var(--color-warning)',
  generating: 'var(--color-info)',
}

const FORMATS = [
  { value: 'pdf', label: 'PDF' },
  { value: 'html', label: 'HTML' },
]

const fmtDate = (value) => (value
  ? new Date(value).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
  : '—')

const NO_REPORTS = []

export default function Reports() {
  const { assessmentId, selectedAssessment, loading: assessmentsLoading } = useAssessments()
  const [format, setFormat] = useState('pdf')
  const [generating, setGenerating] = useState(false)
  const [actionError, setActionError] = useState('')

  const { data, loading, error, reload, setData } = useRequest(
    assessmentId ? `reports:${assessmentId}` : null,
    () => penpalApi.reports(assessmentId, { page: 1, page_size: 100 }).then((r) => r.data?.items ?? []),
  )
  const reports = data ?? NO_REPORTS

  const { page, setPage, pageItems, pageSize } = usePaged(reports, 10)

  const generate = async () => {
    setGenerating(true)
    setActionError('')
    try {
      const { data } = await penpalApi.createReport(assessmentId, format)
      setData((previous) => [data, ...(previous ?? [])])
    } catch (e) {
      setActionError(getErrorMessage(e))
    } finally {
      setGenerating(false)
    }
  }

  const fetchBlobUrl = async (report) => {
    const response = await penpalApi.downloadReport(report.id)
    return URL.createObjectURL(response.data)
  }

  const download = async (report) => {
    setActionError('')
    try {
      const url = await fetchBlobUrl(report)
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = `${selectedAssessment?.name ?? 'assessment'}.${report.format}`
      document.body.appendChild(anchor)
      anchor.click()
      anchor.remove()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch (e) {
      setActionError(getErrorMessage(e))
    }
  }

  const preview = async (report) => {
    setActionError('')
    try {
      const url = await fetchBlobUrl(report)
      const win = window.open(url, '_blank')
      if (!win) {
        URL.revokeObjectURL(url)
        setActionError('Your browser blocked the preview window. Allow pop-ups for this site and try again.')
        return
      }
      win.addEventListener('load', () => URL.revokeObjectURL(url), { once: true })
    } catch (e) {
      setActionError(getErrorMessage(e))
    }
  }

  if (assessmentsLoading) return <Spinner className="mt-16" />
  if (!assessmentId) return <NoAssessment />

  return (
    <div className="ui-page space-y-5">
      <PageHeader
        title="Reports"
        description={selectedAssessment?.name}
        actions={(
          <>
            <div className="ui-segmented" role="radiogroup" aria-label="Report format">
              {FORMATS.map((f) => (
                <button
                  key={f.value}
                  type="button"
                  role="radio"
                  aria-checked={format === f.value}
                  onClick={() => setFormat(f.value)}
                >
                  {f.label}
                </button>
              ))}
            </div>
            <button onClick={generate} disabled={generating} data-variant="primary">
              {generating && <Loader2 className="animate-spin" aria-hidden="true" />}
              {generating ? 'Generating…' : 'Generate report'}
            </button>
          </>
        )}
      />

      <p className="flex items-start gap-2 text-text-muted">
        <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        Reports include confirmed findings only. Pending items and unreviewed AI suggestions are left out.
      </p>

      {actionError && (
        <div role="alert" className="ui-alert ui-alert--danger flex items-start justify-between gap-3">
          <span className="text-text-primary">{actionError}</span>
          <button type="button" data-variant="ghost" className="ui-icon-button -my-1.5 -mr-2" aria-label="Dismiss" onClick={() => setActionError('')}>
            <X aria-hidden="true" />
          </button>
        </div>
      )}

      {loading ? <Spinner className="mt-16" /> : error ? (
        <div className="ui-card">
          <EmptyState title="Couldn’t load reports" action={<button data-variant="outline" onClick={reload}>Try again</button>}>{error}</EmptyState>
        </div>
      ) : reports.length === 0 ? (
        <div className="ui-card">
          <EmptyState icon={FileText} title="No reports yet">
            Choose a format and generate the first report for this assessment.
          </EmptyState>
        </div>
      ) : (
        <DataTable footer={<Pagination page={page} pageSize={pageSize} total={reports.length} onPageChange={setPage} />}>
          <thead>
            <tr>
              <th>Report</th>
              <th>Status</th>
              <th>Generated</th>
              <th>By</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {pageItems.map((report) => (
              <tr key={report.id}>
                <td>
                  <p className="truncate font-medium text-text-primary">{selectedAssessment?.name ?? 'Assessment'} report</p>
                  <p className="font-mono text-[12px] text-text-muted">{String(report.format).toUpperCase()} #{report.id}</p>
                </td>
                <td>
                  <span className="ui-dot whitespace-nowrap" style={{ '--dot': STATUS_COLOR[report.status] ?? 'var(--color-text-muted)' }}>
                    {labelize(report.status)}
                  </span>
                  {report.error && <p className="mt-0.5 max-w-xs text-[12px] text-danger">{report.error}</p>}
                </td>
                <td className="whitespace-nowrap tabular">{fmtDate(report.created_at)}</td>
                <td className="whitespace-nowrap">{report.generated_by || '—'}</td>
                <td>
                  {!report.has_file ? (
                    <span className="text-[12px] text-text-muted">Not ready</span>
                  ) : report.format === 'html' ? (
                    <button
                      type="button"
                      onClick={() => preview(report)}
                      className="ui-icon-button"
                      data-variant="ghost"
                      aria-label={`Open HTML report #${report.id}`}
                      title="Open in a new tab"
                    >
                      <ExternalLink aria-hidden="true" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => download(report)}
                      className="ui-icon-button"
                      data-variant="ghost"
                      aria-label={`Download PDF report #${report.id}`}
                      title="Download PDF"
                    >
                      <Download aria-hidden="true" />
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </DataTable>
      )}
    </div>
  )
}

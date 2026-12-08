
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronDown, Download, Eye } from 'lucide-react'
import Spinner from '../components/common/Spinner'
import { getErrorMessage } from '../utils/errors'
import { useAssessments } from '../context/AssessmentContext'
import { penpalApi } from '../services/penpalApi'

export default function Reports() {
  const {
    assessmentId,
    selectedAssessment,
    loading: assessmentsLoading,
  } = useAssessments()

  const [reports, setReports] = useState([])
  const [format, setFormat] = useState('pdf')
  const [loading, setLoading] = useState(true)
  const [generating, setGenerating] = useState(false)
  const [error, setError] = useState('')

  // Load reports
  const load = async () => {
    if (!assessmentId) {
      setReports([])
      setLoading(false)
      return
    }

    setLoading(true)
    setError('')

    try {
      const { data } = await penpalApi.reports(assessmentId, {
        page: 1,
        page_size: 50,
      })

      setReports(data?.items ?? [])
    } catch (e) {
      setError(getErrorMessage(e))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [assessmentId]) // eslint-disable-line react-hooks/exhaustive-deps

  // Generate report
  const generate = async () => {
    if (!assessmentId) return

    setGenerating(true)

    try {
      const { data } = await penpalApi.createReport(assessmentId, format)
      setReports((previous) => [data, ...previous])
    } catch (e) {
      alert(getErrorMessage(e))
    } finally {
      setGenerating(false)
    }
  }

  // Download report
  const download = async (report) => {
    try {
      const response = await penpalApi.downloadReport(report.id)
      const url = URL.createObjectURL(response.data)

      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = `${selectedAssessment?.name ?? 'assessment'}.${report.format}`

      document.body.appendChild(anchor)
      anchor.click()
      anchor.remove()

      setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch (e) {
      alert(getErrorMessage(e))
    }
  }

  // Preview report
  const preview = async (report) => {
    try {
      const response = await penpalApi.downloadReport(report.id)
      const url = URL.createObjectURL(response.data)

      const newWindow = window.open(url, '_blank')

      if (!newWindow) {
        URL.revokeObjectURL(url)
        alert('Please allow pop-ups to preview the report.')
        return
      }

      newWindow.addEventListener('load', () => {
        URL.revokeObjectURL(url)
      }, { once: true })
    } catch (e) {
      alert(getErrorMessage(e))
    }
  }

  // Format date
  const fmtDate = (value) => {
    if (!value) return '—'

    return new Date(value).toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
  }

  // Assessment loading
  if (assessmentsLoading) {
    return <Spinner className="mt-16" />
  }

  // No assessment selected
  if (!assessmentId) {
    return (
      <div className="ui-page ui-panel text-center text-text-secondary">
        <p>No assessment selected.</p>

        <Link
          to="/assessments"
          className="ui-button mt-3"
          data-variant="primary"
        >
          Choose an assessment
        </Link>
      </div>
    )
  }

  return (
    <div className="ui-page space-y-4">

      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1>Reports</h1>
          <p className="ui-caption mt-0.5">
            {selectedAssessment?.name}
          </p>
        </div>

        <button
          onClick={generate}
          disabled={generating}
          data-variant="primary"
        >
          {generating ? 'Generating…' : 'Generate report'}
        </button>
      </div>

      {/* Report Format Selection */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative">
          <select
            value={format}
            onChange={(event) => setFormat(event.target.value)}
            className="appearance-none pr-7"
            aria-label="Report format"
          >
            <option value="pdf">PDF</option>
            <option value="html">HTML</option>
          </select>

          <ChevronDown className="pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
        </div>
      </div>

      {/* Report Information */}
      <p className="text-xs text-accent-cyan">
        Only confirmed findings are included. Unverified AI suggestions stay out of the main report.
      </p>

      {/* Reports Table */}
      {loading ? (
        <Spinner className="mt-16" />
      ) : error ? (
        <div className="ui-panel text-center text-text-secondary">
          {error}
        </div>
      ) : (
        <div className="ui-table-container w-full overflow-x-auto">
          <table
            className="ui-table w-full table-fixed"
            style={{
              width: '100%',
              tableLayout: 'fixed',
            }}
          >
            {/* Balanced Column Widths */}
            <colgroup>
              <col style={{ width: '12%' }} />
              <col style={{ width: '12%' }} />
              <col style={{ width: '15%' }} />
              <col style={{ width: '20%' }} />
              <col style={{ width: '18%' }} />
              <col style={{ width: '23%' }} />
            </colgroup>

            {/* Table Headers */}
            <thead>
              <tr>
                <th style={{ textAlign: 'center' }}>Report</th>
                <th style={{ textAlign: 'center' }}>Format</th>
                <th style={{ textAlign: 'center' }}>Status</th>
                <th style={{ textAlign: 'center' }}>Generated</th>
                <th style={{ textAlign: 'center' }}>By</th>
                <th style={{ textAlign: 'center' }}>Action</th>
              </tr>
            </thead>

            {/* Table Body */}
            <tbody>
              {reports.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="py-10 text-text-secondary"
                    style={{ textAlign: 'center' }}
                  >
                    No reports yet. Generate one above.
                  </td>
                </tr>
              ) : (
                reports.map((report) => (
                  <tr key={report.id}>

                    {/* Report ID */}
                    <td
                      className="font-semibold text-text-primary"
                      style={{ textAlign: 'center' }}
                    >
                      #{report.id}
                    </td>

                    {/* Format */}
                    <td
                      className="uppercase text-text-secondary"
                      style={{ textAlign: 'center' }}
                    >
                      {report.format}
                    </td>

                    {/* Status */}
                    <td style={{ textAlign: 'center' }}>
                      <div className="flex flex-col items-center justify-center gap-1">
                        <span
                          className={`ui-badge ${
                            report.status === 'ready'
                              ? 'ui-badge--success'
                              : report.status === 'failed'
                                ? 'ui-badge--danger'
                                : 'ui-badge--warning'
                          }`}
                        >
                          {report.status}
                        </span>

                        {report.error && (
                          <p className="text-xs text-danger">
                            {report.error}
                          </p>
                        )}
                      </div>
                    </td>

                    {/* Generated Date */}
                    <td
                      className="text-text-secondary"
                      style={{ textAlign: 'center' }}
                    >
                      {fmtDate(report.created_at)}
                    </td>

                    {/* Generated By */}
                    <td
                      className="text-text-secondary"
                      style={{ textAlign: 'center' }}
                    >
                      {report.generated_by || '—'}
                    </td>

                    {/* Actions */}
                    <td style={{ textAlign: 'center' }}>
                      <div className="flex items-center justify-center">
                        {report.has_file ? (
                          report.format === 'html' ? (
                            <button
                              onClick={() => preview(report)}
                              data-variant="outline"
                            >
                              <Eye className="h-3.5 w-3.5" />
                              Preview
                            </button>
                          ) : (
                            <button
                              onClick={() => download(report)}
                              data-variant="outline"
                            >
                              <Download className="h-3.5 w-3.5" />
                              Download
                            </button>
                          )
                        ) : (
                          <span className="text-text-muted">
                            Not ready
                          </span>
                        )}
                      </div>
                    </td>

                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronDown, Download, Eye } from 'lucide-react'
import Spinner from '../components/common/Spinner'
import { getErrorMessage } from '../utils/errors'
import { useAssessments } from '../context/AssessmentContext'
import { penpalApi } from '../services/penpalApi'

export default function Reports() {
  const { assessmentId, selectedAssessment, loading: assessmentsLoading } = useAssessments()
  const [reports, setReports] = useState([])
  const [format, setFormat] = useState('pdf')
  const [loading, setLoading] = useState(true)
  const [generating, setGenerating] = useState(false)
  const [error, setError] = useState('')

  const load = async () => {
    if (!assessmentId) {
      setReports([])
      setLoading(false)
      return
    }
    setLoading(true)
    setError('')
    try {
      const { data } = await penpalApi.reports(assessmentId, { page: 1, page_size: 50 })
      setReports(data?.items ?? [])
    } catch (e) {
      setError(getErrorMessage(e))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [assessmentId]) // eslint-disable-line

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

  const download = async (report) => {
    try {
      const response = await penpalApi.downloadReport(report.id)
      const url = URL.createObjectURL(response.data)
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = `${selectedAssessment?.name ?? 'assessment'}.${report.format}`
      anchor.click()
      URL.revokeObjectURL(url)
    } catch (e) {
      alert(getErrorMessage(e))
    }
  }

  const preview = async (report) => {
    try {
      const response = await penpalApi.downloadReport(report.id)
      const url = URL.createObjectURL(response.data)
      window.open(url, '_blank')
    } catch (e) {
      alert(getErrorMessage(e))
    }
  }

  const fmtDate = (value) => {
    if (!value) return '—'
    return new Date(value).toLocaleString('en-US', {
      month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit',
    })
  }

  if (assessmentsLoading) return <Spinner className="mt-16" />
  if (!assessmentId) {
    return (
      <div className="ui-page ui-panel text-center text-text-secondary">
        <p>No assessment selected.</p>
        <Link to="/assessments" className="ui-button mt-3" data-variant="primary">Choose an assessment</Link>
      </div>
    )
  }

  return (
    <div className="ui-page space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1>Reports</h1>
          <p className="ui-caption mt-0.5">{selectedAssessment?.name}</p>
        </div>
        <button
          onClick={generate}
          disabled={generating}
          data-variant="primary"
        >
          {generating ? 'Generating…' : 'Generate report'}
        </button>
      </div>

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

      <p className="text-xs text-accent-cyan">
        Only confirmed findings are included. Unverified AI suggestions stay out of the main report.
      </p>

      {loading ? (
        <Spinner className="mt-16" />
      ) : error ? (
        <div className="ui-panel text-center text-text-secondary">{error}</div>
      ) : (
        <div className="ui-table-container">
          <table className="ui-table">
            <thead>
              <tr>
                <th>Report</th>
                <th>Format</th>
                <th>Status</th>
                <th>Generated</th>
                <th>By</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {reports.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-text-secondary">
                    No reports yet. Generate one above.
                  </td>
                </tr>
              ) : (
                reports.map((report) => (
                  <tr key={report.id}>
                    <td className="font-semibold text-text-primary">#{report.id}</td>
                    <td className="uppercase text-text-secondary">{report.format}</td>
                    <td>
                      <span className={`ui-badge ${report.status === 'ready' ? 'ui-badge--success' : report.status === 'failed' ? 'ui-badge--danger' : 'ui-badge--warning'}`}>
                        {report.status}
                      </span>
                      {report.error && <p className="mt-1 text-danger">{report.error}</p>}
                    </td>
                    <td className="text-text-secondary">{fmtDate(report.created_at)}</td>
                    <td className="text-text-secondary">{report.generated_by}</td>
                    <td>
                      {report.has_file ? (
                        report.format === 'html' ? (
                          <button onClick={() => preview(report)} data-variant="outline">
                            <Eye className="h-3.5 w-3.5" /> Preview
                          </button>
                        ) : (
                          <button onClick={() => download(report)} data-variant="outline">
                            <Download className="h-3.5 w-3.5" /> Download
                          </button>
                        )
                      ) : (
                        <span className="text-text-muted">Not ready</span>
                      )}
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

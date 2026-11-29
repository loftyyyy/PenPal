import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Spinner from '../components/common/Spinner'
import { getErrorMessage } from '../utils/errors'
import { useAssessments } from '../context/AssessmentContext'
import { penpalApi } from '../services/penpalApi'
import { labelize } from '../utils/findings'

export default function Recon() {
  const { assessmentId, selectedAssessment, loading: assessmentsLoading } = useAssessments()
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!assessmentId) {
      setData(null)
      setLoading(false)
      return
    }
    setLoading(true)
    setError('')
    penpalApi.recon(assessmentId)
      .then((response) => setData(response.data))
      .catch((e) => setError(getErrorMessage(e)))
      .finally(() => setLoading(false))
  }, [assessmentId])

  if (assessmentsLoading || loading) return <Spinner className="mt-16" />
  if (!assessmentId) {
    return (
      <div className="ui-page ui-panel text-center text-text-secondary">
        <p>No assessment selected.</p>
        <Link to="/assessments" className="ui-button mt-3" data-variant="primary">Choose an assessment</Link>
      </div>
    )
  }
  if (error) return <div className="ui-page ui-panel text-center text-text-secondary">{error}</div>
  if (!data) return null

  return (
    <div className="ui-page space-y-4">
      <div>
        <h1>Recon</h1>
        <p className="ui-caption mt-0.5">{selectedAssessment?.name}</p>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          ['Scans', data.totals?.scans ?? 0],
          ['Hosts', data.totals?.hosts ?? 0],
          ['Hosts up', data.totals?.hosts_up ?? 0],
          ['Open ports', data.totals?.open_ports ?? 0],
        ].map(([label, value]) => (
          <div key={label} className="ui-panel">
            <p className="ui-caption uppercase tracking-[0.4px]">{label}</p>
            <p className="ui-stat-value mt-1">{value}</p>
          </div>
        ))}
      </div>

      <div className="ui-panel">
        <p className="ui-section-heading mb-3">Hosts and services</p>
        {data.hosts?.length === 0 ? <p className="text-text-secondary">No host data yet.</p> : (
          <div className="space-y-3">
            {data.hosts.map((host) => (
              <div key={host.address}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-text-primary">{host.address}</span>
                  <span className="ui-badge ui-badge--neutral">{host.status}</span>
                </div>
                {host.hostnames?.length > 0 && <p className="ui-caption">{host.hostnames.join(', ')}</p>}
                <div className="ui-table-container mt-1">
                  <table className="ui-table">
                    <thead><tr><th>Port</th><th>State</th><th>Service</th><th>Product / version</th></tr></thead>
                    <tbody>
                      {host.ports.map((port) => (
                        <tr key={`${port.port}-${port.protocol}`}>
                          <td className="font-mono">{port.port}/{port.protocol}</td>
                          <td>{port.state}</td>
                          <td>{port.service?.name ?? '—'}</td>
                          <td>{[port.service?.product, port.service?.version].filter(Boolean).join(' ') || '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="grid gap-3 lg:grid-cols-2">
        <div className="ui-panel">
          <p className="ui-section-heading mb-2">DNS</p>
          {data.dns?.length === 0 ? <p className="text-text-secondary">No DNS scans.</p> : data.dns.map((entry) => (
            <div key={entry.scan_id} className="mb-2">
              <p className="font-mono text-text-primary">{entry.target}</p>
              {Object.entries(entry.records).map(([type, values]) => (
                <p key={type} className="ui-caption">{type}: {values.join(', ')}</p>
              ))}
            </div>
          ))}
        </div>
        <div className="ui-panel">
          <p className="ui-section-heading mb-2">Technologies</p>
          {data.technologies?.length === 0 ? <p className="text-text-secondary">No technology fingerprints.</p> : data.technologies.map((entry) => (
            <div key={entry.scan_id} className="mb-2">
              <p className="font-mono text-text-primary">{entry.target}</p>
              {Object.entries(entry.technologies).map(([name, plugins]) => (
                <p key={name} className="ui-caption">{name}: {plugins.join(', ')}</p>
              ))}
            </div>
          ))}
        </div>
      </div>

      <div className="ui-panel">
        <p className="ui-section-heading mb-2">Scans included</p>
        <div className="ui-table-container">
          <table className="ui-table">
            <thead><tr><th>ID</th><th>Target</th><th>Profile</th><th>Status</th></tr></thead>
            <tbody>
              {data.scans?.map((scan) => (
                <tr key={scan.id}>
                  <td className="font-mono">#{scan.id}</td>
                  <td className="font-mono">{scan.target}</td>
                  <td>{scan.profile}</td>
                  <td>{labelize(scan.status)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}

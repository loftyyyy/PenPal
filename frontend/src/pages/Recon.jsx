import { Link } from 'react-router-dom'
import { Activity, Globe, Layers, Network, Plug, Radar, Server } from 'lucide-react'
import Spinner from '../components/common/Spinner'
import PageHeader from '../components/common/PageHeader'
import Card from '../components/common/Card'
import StatGrid from '../components/common/StatGrid'
import EmptyState, { NoAssessment } from '../components/common/EmptyState'
import Pagination from '../components/common/Pagination'
import usePaged from '../hooks/usePaged'
import { useAssessments } from '../context/assessments'
import { penpalApi } from '../services/penpalApi'
import useRequest from '../hooks/useRequest'
import { labelize } from '../utils/findings'

const PORT_STATE_COLOR = {
  open: 'var(--color-success)',
  filtered: 'var(--color-warning)',
  closed: 'var(--color-text-muted)',
}

export default function Recon() {
  const { assessmentId, selectedAssessment, loading: assessmentsLoading } = useAssessments()
  const { data = null, loading, error } = useRequest(
    assessmentId ? `recon:${assessmentId}` : null,
    () => penpalApi.recon(assessmentId).then((r) => r.data),
  )

  const hostPaging = usePaged(data?.hosts ?? [], 5)
  const scanPaging = usePaged(data?.scans ?? [], 10)

  if (assessmentsLoading || loading) return <Spinner className="mt-16" />
  if (!assessmentId) return <NoAssessment />
  if (error) return <div className="ui-page ui-card"><EmptyState title="Couldn’t load recon data">{error}</EmptyState></div>
  if (!data) return null

  const hosts = data.hosts ?? []
  const dns = data.dns ?? []
  const tech = data.technologies ?? []
  const scans = data.scans ?? []

  return (
    <div className="ui-page space-y-6">
      <PageHeader
        title="Recon"
        description={`What scans have discovered about ${selectedAssessment?.name ?? 'this assessment'}.`}
      />

      <StatGrid
        items={[
          { label: 'Scans', value: data.totals?.scans ?? 0, icon: Radar },
          { label: 'Hosts', value: data.totals?.hosts ?? 0, icon: Server },
          { label: 'Hosts up', value: data.totals?.hosts_up ?? 0, icon: Activity },
          { label: 'Open ports', value: data.totals?.open_ports ?? 0, icon: Plug },
        ]}
      />

      <Card title="Hosts and services" icon={Server} count={hosts.length || null}>
        {hosts.length === 0 ? (
          <EmptyState icon={Network} title="No host data yet">
            Run an Nmap scan from the assessment page to map hosts and open ports.
          </EmptyState>
        ) : (
          <>
          <div className="divide-y divide-(--color-border)">
            {hostPaging.pageItems.map((host) => (
              <div key={host.address}>
                <div className="flex flex-wrap items-center justify-between gap-2 px-4.5 pb-2 pt-4">
                  <div className="min-w-0">
                    <p className="font-mono text-text-primary">{host.address}</p>
                    {host.hostnames?.length > 0 && <p className="truncate text-[12px] text-text-muted">{host.hostnames.join(', ')}</p>}
                  </div>
                  <span
                    className="ui-dot text-[12px] text-text-secondary"
                    style={{ '--dot': host.status === 'up' ? 'var(--color-success)' : 'var(--color-text-muted)' }}
                  >
                    {labelize(host.status)}
                  </span>
                </div>
                {host.ports?.length > 0 ? (
                  <div className="ui-table-centered overflow-x-auto px-2 pb-2">
                    <table className="ui-table">
                      <thead>
                        <tr><th>Port</th><th>State</th><th>Service</th><th>Product</th></tr>
                      </thead>
                      <tbody>
                        {host.ports.map((port) => (
                          <tr key={`${port.port}-${port.protocol}`}>
                            <td className="font-mono text-text-primary">{port.port}<span className="text-text-muted">/{port.protocol}</span></td>
                            <td>
                              <span className="ui-dot" style={{ '--dot': PORT_STATE_COLOR[port.state] }}>{labelize(port.state)}</span>
                            </td>
                            <td>{port.service?.name ?? '—'}</td>
                            <td>{[port.service?.product, port.service?.version].filter(Boolean).join(' ') || '—'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="px-4.5 pb-4 text-text-muted">No ports reported.</p>
                )}
              </div>
            ))}
          </div>
          <div className="ui-table-footer">
            <Pagination page={hostPaging.page} pageSize={hostPaging.pageSize} total={hostPaging.total} onPageChange={hostPaging.setPage} />
          </div>
          </>
        )}
      </Card>

      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Card title="DNS" icon={Globe} count={dns.length || null}>
          {dns.length === 0 ? (
            <p className="px-4.5 py-6 text-center text-text-muted">No DNS lookups yet.</p>
          ) : (
            <div className="divide-y divide-(--color-border)">
              {dns.map((entry) => (
                <div key={entry.scan_id} className="px-4.5 py-3">
                  <p className="mb-2 font-mono text-text-primary">{entry.target}</p>
                  <dl className="ui-meta text-[12px]">
                    {Object.entries(entry.records).map(([type, values]) => (
                      <div key={type} className="contents">
                        <dt className="font-mono">{type}</dt>
                        <dd className="font-mono">{values.join(', ')}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card title="Technologies" icon={Layers} count={tech.length || null}>
          {tech.length === 0 ? (
            <p className="px-4.5 py-6 text-center text-text-muted">No technology fingerprints yet.</p>
          ) : (
            <div className="divide-y divide-(--color-border)">
              {tech.map((entry) => (
                <div key={entry.scan_id} className="px-4.5 py-3">
                  <p className="mb-2 font-mono text-text-primary">{entry.target}</p>
                  <dl className="ui-meta text-[12px]">
                    {Object.entries(entry.technologies).map(([name, plugins]) => (
                      <div key={name} className="contents">
                        <dt>{name}</dt>
                        <dd>{plugins.join(', ')}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {scans.length > 0 && (
        <Card title="Source scans" count={scans.length}>
          <div className="ui-table-centered overflow-x-auto">
            <table className="ui-table">
              <thead>
                <tr><th>Scan</th><th>Target</th><th>Profile</th><th>Status</th></tr>
              </thead>
              <tbody>
                {scanPaging.pageItems.map((scan) => (
                  <tr key={scan.id}>
                    <td className="font-mono text-text-muted">#{scan.id}</td>
                    <td className="font-mono text-text-primary">{scan.target}</td>
                    <td>{labelize(scan.profile)}</td>
                    <td>{labelize(scan.status)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="ui-table-footer">
            <Pagination page={scanPaging.page} pageSize={scanPaging.pageSize} total={scanPaging.total} onPageChange={scanPaging.setPage} />
          </div>
        </Card>
      )}

      <p className="ui-caption">
        Need more coverage? Launch scans from the <Link className="text-primary hover:underline" to={selectedAssessment?.id ? `/assessments/${selectedAssessment.id}` : '/assessments'}>assessment page</Link>.
      </p>
    </div>
  )
}
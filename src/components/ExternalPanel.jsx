import { useState } from 'react'
import { ExternalLink, ArrowDown, Globe, TrendingUp } from 'lucide-react'
import { exportExternalCSV, downloadCSV } from '../engine/analyzer'

export default function ExternalPanel({ result }) {
  const [activeTab, setActiveTab] = useState('domains')
  const [search, setSearch] = useState('')
  const ext = result.externalAnalysis

  const handleExport = () => {
    const csv = exportExternalCSV(result)
    downloadCSV(csv, 'audit-liens-externes.csv')
  }

  const filteredDomains = ext.domainStats.filter(d =>
    !search || d.domain.toLowerCase().includes(search.toLowerCase())
  )

  const maxLinks = ext.domainStats[0]?.totalLinks || 1
  const maxAnchor = ext.topAnchors[0]?.count || 1

  return (
    <div>
      <div className="page-header" style={{ marginBottom: 20 }}>
        <div>
          <div className="page-title">Liens externes</div>
          <div className="page-desc">Analyse des liens sortants vers des domaines tiers</div>
        </div>
        <button className="btn btn-primary" onClick={handleExport}><ArrowDown size={14} /> Export CSV</button>
      </div>

      {/* KPIs */}
      <div className="metrics-row" style={{ marginBottom: 16 }}>
        <div className="metric-card">
          <div className="metric-label">Liens externes totaux</div>
          <div className="metric-value info">{ext.total.toLocaleString()}</div>
          <div className="metric-sub">toutes pages confondues</div>
        </div>
        <div className="metric-card">
          <div className="metric-label">Domaines cibles</div>
          <div className="metric-value">{ext.uniqueDomains}</div>
          <div className="metric-sub">domaines uniques</div>
        </div>
        <div className="metric-card">
          <div className="metric-label">Liens follow</div>
          <div className="metric-value ok">{ext.followCount}</div>
          <div className="metric-sub">{ext.total > 0 ? Math.round(ext.followCount / ext.total * 100) : 0}% du total</div>
        </div>
        <div className="metric-card">
          <div className="metric-label">Liens nofollow</div>
          <div className={`metric-value ${ext.nofollowCount > 0 ? 'warn' : 'ok'}`}>{ext.nofollowCount}</div>
          <div className="metric-sub">{ext.total > 0 ? Math.round(ext.nofollowCount / ext.total * 100) : 0}% du total</div>
        </div>
        <div className="metric-card">
          <div className="metric-label">Ratio ext / int</div>
          <div className="metric-value">{result.summary.totalLinks > 0 ? (ext.total / result.summary.totalLinks * 100).toFixed(1) : 0}%</div>
          <div className="metric-sub">liens ext / liens int</div>
        </div>
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: 6, marginBottom: 16 }}>
        {[
          { key: 'domains', label: 'Par domaine' },
          { key: 'sources', label: 'Pages sources' },
          { key: 'anchors', label: 'Ancres externes' },
          { key: 'detail', label: 'Tous les liens' },
        ].map(t => (
          <button key={t.key} className={`filter-pill ${activeTab === t.key ? 'active' : ''}`} onClick={() => setActiveTab(t.key)}>
            {t.label}
          </button>
        ))}
      </div>

      {activeTab === 'domains' && (
        <div className="card">
          <div className="card-header">
            <div className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Globe size={14} /> Domaines cibles ({ext.uniqueDomains})
            </div>
            <input
              type="text" value={search} onChange={e => setSearch(e.target.value)}
              placeholder="Filtrer par domaine…"
              style={{ width: 200, fontSize: 12 }}
            />
          </div>
          <div className="card-body-flush table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Domaine cible</th>
                  <th>Volume</th>
                  <th>Sources uniques</th>
                  <th>Follow</th>
                  <th>Nofollow</th>
                </tr>
              </thead>
              <tbody>
                {filteredDomains.map((d, i) => (
                  <tr key={i}>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <div style={{ width: 16, height: 16, borderRadius: 3, background: 'var(--info-light)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                          <ExternalLink size={9} style={{ color: 'var(--info)' }} />
                        </div>
                        <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--info)' }}>{d.domain}</span>
                      </div>
                    </td>
                    <td>
                      <div className="score-wrap">
                        <div className="score-bar"><div className="score-fill ok" style={{ width: `${Math.round(d.totalLinks / maxLinks * 100)}%` }} /></div>
                        <span className="score-num">{d.totalLinks}</span>
                      </div>
                    </td>
                    <td style={{ fontFamily: 'var(--font-mono)', fontSize: 12 }}>{d.uniqueSources}</td>
                    <td><span className="badge badge-ok">{d.follow}</span></td>
                    <td>{d.nofollow > 0 ? <span className="badge badge-warn">{d.nofollow}</span> : <span style={{ color: 'var(--text-3)', fontSize: 12 }}>—</span>}</td>
                  </tr>
                ))}
                {filteredDomains.length === 0 && (
                  <tr><td colSpan={5} style={{ textAlign: 'center', padding: 32, color: 'var(--text-2)' }}>Aucun domaine externe détecté</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'sources' && (
        <div className="card">
          <div className="card-header">
            <div className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <TrendingUp size={14} /> Pages qui externalisent le plus
            </div>
          </div>
          <div className="card-body-flush table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Page source</th>
                  <th>Liens externes</th>
                  <th>Domaines ciblés</th>
                </tr>
              </thead>
              <tbody>
                {ext.topSources.map((s, i) => (
                  <tr key={i}>
                    <td><div className="url-cell">{s.source}</div></td>
                    <td>
                      <div className="score-wrap">
                        <div className="score-bar"><div className="score-fill ok" style={{ width: `${Math.round(s.count / (ext.topSources[0]?.count || 1) * 100)}%` }} /></div>
                        <span className="score-num">{s.count}</span>
                      </div>
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                        {s.domains.slice(0, 4).map((d, j) => (
                          <span key={j} style={{ fontFamily: 'var(--font-mono)', fontSize: 10, background: 'var(--info-light)', color: 'var(--info)', padding: '1px 6px', borderRadius: 3 }}>{d}</span>
                        ))}
                        {s.domains.length > 4 && <span style={{ fontSize: 10, color: 'var(--text-3)' }}>+{s.domains.length - 4}</span>}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'anchors' && (
        <div className="card">
          <div className="card-header">
            <div className="card-title">Top ancres utilisées dans les liens externes</div>
          </div>
          <div className="card-body">
            {ext.topAnchors.length === 0 ? (
              <div className="empty-state"><div className="empty-title">Aucune ancre externe trouvée</div></div>
            ) : ext.topAnchors.map((a, i) => (
              <div key={i} className="anchor-row">
                <div className="anchor-text">"{a.anchor || '(vide)'}"</div>
                <div className="anchor-bar-wrap">
                  <div className="anchor-track"><div className="anchor-fill" style={{ width: `${Math.round(a.count / maxAnchor * 100)}%`, background: 'var(--info)' }} /></div>
                  <div className="anchor-count">{a.count}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'detail' && <DetailTable links={result.externalLinks} />}
    </div>
  )
}

function DetailTable({ links }) {
  const [page, setPage] = useState(0)
  const [search, setSearch] = useState('')
  const PER_PAGE = 100
  const filtered = search
    ? links.filter(l => l.destination.toLowerCase().includes(search.toLowerCase()) || l.source.toLowerCase().includes(search.toLowerCase()))
    : links
  const paginated = filtered.slice(page * PER_PAGE, (page + 1) * PER_PAGE)

  return (
    <div className="card">
      <div className="card-header">
        <div className="card-title">Tous les liens externes ({filtered.length})</div>
        <input type="text" value={search} onChange={e => { setSearch(e.target.value); setPage(0) }} placeholder="Filtrer…" style={{ width: 200, fontSize: 12 }} />
      </div>
      <div className="card-body-flush table-wrap">
        <table>
          <thead>
            <tr>
              <th>Source</th>
              <th>Destination</th>
              <th>Domaine</th>
              <th>Ancre</th>
              <th>Follow</th>
            </tr>
          </thead>
          <tbody>
            {paginated.map((l, i) => (
              <tr key={i}>
                <td><div className="url-cell">{l.source}</div></td>
                <td><div className="url-cell" style={{ color: 'var(--accent)' }}>{l.destination}</div></td>
                <td style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--info)' }}>{l.destDomain}</td>
                <td style={{ fontStyle: 'italic', fontSize: 12 }}>{l.anchor || '—'}</td>
                <td>{l.follow ? <span className="badge badge-ok">follow</span> : <span className="badge badge-warn">nofollow</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {filtered.length > PER_PAGE && (
        <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 12, padding: '12px 16px', borderTop: '0.5px solid var(--border)' }}>
          <button className="btn" onClick={() => setPage(p => Math.max(0, p - 1))} disabled={page === 0}>← Précédent</button>
          <span style={{ fontSize: 12, color: 'var(--text-2)' }}>{page * PER_PAGE + 1}–{Math.min((page + 1) * PER_PAGE, filtered.length)} / {filtered.length}</span>
          <button className="btn" onClick={() => setPage(p => p + 1)} disabled={(page + 1) * PER_PAGE >= filtered.length}>Suivant →</button>
        </div>
      )}
    </div>
  )
}

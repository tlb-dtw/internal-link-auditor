import { AlertTriangle, TrendingUp, RotateCcw, Repeat, Type, GitBranch, ArrowDown, ExternalLink } from 'lucide-react'
import { exportDashboardCSV, downloadCSV } from '../engine/analyzer'

const DEPTH_COLORS = ['#1D9E75','#2BB885','#3FD197','#5ADBA7','#78E8BC','#9DF0CE','#C1F5E0','#D6F8EC','#E8FCF3','#F2FDF8','#94a3b8']

export default function DashboardPanel({ result }) {
  const { summary, depths, issues, orphans, anchorAnalysis } = result

  const handleExport = () => {
    const csv = exportDashboardCSV(result)
    downloadCSV(csv, 'audit-maillage-dashboard.csv')
  }

  const depthEntries = []
  const maxDepth = 8
  for (let i = 0; i <= maxDepth; i++) {
    const key = String(i)
    const count = depths.distribution.get(key) || 0
    if (count > 0) depthEntries.push({ level: key === '10+' ? '10+' : `N${i}`, count, key })
  }
  const plus = depths.distribution.get('10+') || 0
  if (plus > 0) depthEntries.push({ level: 'N10+', count: plus, key: '10+' })
  const maxCount = Math.max(...depthEntries.map(d => d.count), 1)

  const totalLinks = summary.totalLinks
  const healthScore = Math.max(0, Math.round(
    100
    - (summary.brokenLinks / Math.max(totalLinks, 1)) * 40
    - (summary.orphanCount / Math.max(summary.totalPages, 1)) * 30
    - (summary.genericAnchors / Math.max(totalLinks, 1)) * 15
    - (summary.cannibalisedAnchors / Math.max(summary.totalPages, 1)) * 15
  ))

  const scoreColor = healthScore >= 75 ? 'ok' : healthScore >= 50 ? 'warn' : 'danger'

  return (
    <div>
      <div className="page-header" style={{ marginBottom: 20 }}>
        <div>
          <div className="page-title">Dashboard</div>
          <div className="page-desc">Vue d'ensemble du maillage interne</div>
        </div>
        <button className="btn btn-primary" onClick={handleExport}>
          <ArrowDown size={14} /> Exporter CSV complet
        </button>
      </div>

      {/* Health score + KPIs */}
      <div style={{ display: 'grid', gridTemplateColumns: '180px 1fr', gap: 12, marginBottom: 16 }}>
        <div className="card" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '20px 16px', textAlign: 'center' }}>
          <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-3)', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 10 }}>Score de santé</div>
          <div style={{ fontSize: 52, fontWeight: 700, fontFamily: 'var(--font-mono)', color: `var(--${scoreColor === 'ok' ? 'accent' : scoreColor})`, lineHeight: 1 }}>
            {healthScore}
          </div>
          <div style={{ fontSize: 12, color: 'var(--text-2)', marginTop: 6 }}>/100</div>
          <div style={{ width: '100%', height: 4, background: 'var(--bg-3)', borderRadius: 2, marginTop: 12, overflow: 'hidden' }}>
            <div style={{ width: `${healthScore}%`, height: '100%', background: healthScore >= 75 ? 'var(--accent)' : healthScore >= 50 ? 'var(--warn)' : 'var(--danger)', borderRadius: 2 }} />
          </div>
        </div>

        <div className="metrics-row">
          <div className="metric-card">
            <div className="metric-label">Pages indexées</div>
            <div className="metric-value">{summary.totalPages.toLocaleString()}</div>
            <div className="metric-sub">URLs uniques</div>
          </div>
          <div className="metric-card">
            <div className="metric-label">Liens internes</div>
            <div className="metric-value info">{summary.totalLinks.toLocaleString()}</div>
            <div className="metric-sub">~{summary.avgInLinks} par page</div>
          </div>
          <div className="metric-card">
            <div className="metric-label">Liens cassés</div>
            <div className={`metric-value ${summary.brokenLinks > 0 ? 'danger' : 'ok'}`}>{summary.brokenLinks}</div>
            <div className="metric-sub">Codes 4xx</div>
          </div>
          <div className="metric-card">
            <div className="metric-label">Redirections</div>
            <div className={`metric-value ${summary.redirects > 0 ? 'warn' : 'ok'}`}>{summary.redirects}</div>
            <div className="metric-sub">Codes 3xx</div>
          </div>
          <div className="metric-card">
            <div className="metric-label">Orphelines</div>
            <div className={`metric-value ${summary.orphanCount > 0 ? 'warn' : 'ok'}`}>{summary.orphanCount}</div>
            <div className="metric-sub">Aucun lien entrant</div>
          </div>
          <div className="metric-card">
            <div className="metric-label">Prof. moyenne</div>
            <div className={`metric-value ${summary.avgDepth <= 3 ? 'ok' : summary.avgDepth <= 5 ? 'warn' : 'danger'}`}>{summary.avgDepth}</div>
            <div className="metric-sub">Clics depuis home</div>
          </div>
          <div className="metric-card">
            <div className="metric-label">Liens externes</div>
            <div className={`metric-value info`}>{(summary.externalTotal || 0).toLocaleString()}</div>
            <div className="metric-sub">{summary.externalDomains || 0} domaines</div>
          </div>
        </div>
      </div>

      {/* Issues summary */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 16 }}>
        <div className="card">
          <div className="card-header">
            <div className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <AlertTriangle size={14} /> Problèmes détectés
            </div>
          </div>
          <div className="card-body-flush">
            <IssueRow type="danger" label="Liens cassés (4xx)" count={summary.brokenLinks} detail="Liens pointant vers des pages introuvables" />
            <IssueRow type="warn" label="Redirections (3xx)" count={summary.redirects} detail="Liens pointant vers des pages qui redirigent" />
            <IssueRow type="danger" label="Boucles de redirection" count={summary.loops} detail="Pages qui se lient mutuellement en boucle" />
            <IssueRow type="warn" label="Pages orphelines" count={summary.orphanCount} detail="Pages sans aucun lien entrant interne" />
            <IssueRow type="warn" label="Ancres génériques" count={summary.genericAnchors} detail='"cliquez ici", "en savoir plus"…' />
            <IssueRow type="warn" label="Ancres cannibalisées" count={summary.cannibalisedAnchors} detail="Même ancre → plusieurs destinations" />
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <div className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <TrendingUp size={14} /> Top pages par PageRank interne
            </div>
          </div>
          <div className="card-body-flush">
            {summary.topPages.slice(0, 8).map((p, i) => (
              <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '7px 14px', borderBottom: '0.5px solid var(--border)' }}>
                <div style={{ fontSize: 10, fontFamily: 'var(--font-mono)', color: 'var(--text-3)', width: 16, flexShrink: 0 }}>#{i + 1}</div>
                <div className="url-cell" style={{ flex: 1 }}>{p.url}</div>
                <div className="score-wrap">
                  <div className="score-bar"><div className="score-fill ok" style={{ width: `${p.score}%` }} /></div>
                  <span className="score-num">{p.score}</span>
                </div>
                <div style={{ fontSize: 10, color: 'var(--text-3)', fontFamily: 'var(--font-mono)', width: 40, textAlign: 'right' }}>{p.inLinks}L</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Depth distribution + Top anchors */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
        <div className="card">
          <div className="card-header">
            <div className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <GitBranch size={14} /> Distribution par profondeur
            </div>
          </div>
          <div className="card-body">
            {depthEntries.map((d, i) => (
              <div key={d.key} className="depth-row">
                <div className="depth-label">{d.level}</div>
                <div className="depth-track">
                  <div
                    className="depth-fill"
                    style={{
                      width: `${Math.round((d.count / maxCount) * 100)}%`,
                      background: DEPTH_COLORS[Math.min(i, DEPTH_COLORS.length - 1)]
                    }}
                  >
                    {d.count > maxCount * 0.15 ? d.count : ''}
                  </div>
                </div>
                <div className="depth-count">{d.count}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <div className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Type size={14} /> Top 15 ancres globales
            </div>
          </div>
          <div className="card-body">
            {anchorAnalysis.topAnchors.slice(0, 15).map((a, i) => {
              const maxC = anchorAnalysis.topAnchors[0]?.count || 1
              return (
                <div key={i} className="anchor-row">
                  <div className="anchor-text">"{a.anchor || '(vide)'}"</div>
                  <div className="anchor-bar-wrap">
                    <div className="anchor-track"><div className="anchor-fill" style={{ width: `${Math.round((a.count / maxC) * 100)}%` }} /></div>
                    <div className="anchor-count">{a.count}</div>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </div>
    </div>
  )
}

function IssueRow({ type, label, count, detail }) {
  return (
    <div className="issue-item">
      <div className={`issue-dot ${count > 0 ? type : 'ok'}`} />
      <div style={{ flex: 1 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div className="issue-label">{label}</div>
          <div style={{ fontFamily: 'var(--font-mono)', fontSize: 13, fontWeight: 600, color: count > 0 ? `var(--${type})` : 'var(--accent)' }}>{count}</div>
        </div>
        <div className="issue-detail">{detail}</div>
      </div>
    </div>
  )
}

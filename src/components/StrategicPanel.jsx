import { ArrowDown, CheckCircle, AlertCircle, Info } from 'lucide-react'
import { exportStrategicCSV, downloadCSV } from '../engine/analyzer'

export default function StrategicPanel({ result, strategicPages, setStrategicPages, onReanalyze }) {
  const stats = result.strategicStats

  const handleExport = () => {
    if (!stats.length) return
    const csv = exportStrategicCSV(stats)
    downloadCSV(csv, 'audit-pages-strategiques.csv')
  }

  return (
    <div>
      <div className="page-header" style={{ marginBottom: 20 }}>
        <div>
          <div className="page-title">Pages stratégiques</div>
          <div className="page-desc">
            {stats.length > 0
              ? `Analyse détaillée de ${stats.length} page${stats.length > 1 ? 's' : ''} prioritaire${stats.length > 1 ? 's' : ''}`
              : 'Renseignez vos pages stratégiques lors du chargement du fichier pour obtenir une analyse dédiée'
            }
          </div>
        </div>
        {stats.length > 0 && (
          <button className="btn btn-primary" onClick={handleExport}>
            <ArrowDown size={14} /> Exporter rapport
          </button>
        )}
      </div>

      {stats.length === 0 && (
        <div>
          <div className="alert alert-info" style={{ marginBottom: 20 }}>
            <Info size={14} style={{ flexShrink: 0, marginTop: 2 }} />
            <div>
              <strong>Aucune page stratégique configurée.</strong><br />
              <span style={{ fontSize: 12 }}>Pour analyser des pages prioritaires, cliquez sur "Nouvelle analyse" et renseignez vos URLs à l'étape 2.</span>
            </div>
          </div>
          <div style={{ display: 'flex', justifyContent: 'center' }}>
            <button className="btn btn-primary" onClick={onReanalyze} style={{ gap: 8 }}>
              Démarrer une nouvelle analyse avec des pages stratégiques
            </button>
          </div>
        </div>
      )}

      {stats.map((page, i) => (
        <StrategicPageCard key={i} page={page} />
      ))}
    </div>
  )
}

function StrategicPageCard({ page }) {
  const scoreColor = page.coherenceScore >= 70 ? 'var(--accent)' : page.coherenceScore >= 40 ? 'var(--warn)' : 'var(--danger)'
  const maxAnchor = page.topAnchors[0]?.count || 1
  const keywordCoverage = page.keyword
    ? Math.round((page.keywordAnchors / Math.max(page.incomingCount, 1)) * 100)
    : null

  return (
    <div className="strat-card">
      <div className="strat-header">
        <div style={{ flex: 1, overflow: 'hidden' }}>
          <div className="strat-url">{page.url}</div>
          {page.keyword
            ? <div className="strat-kw">🎯 {page.keyword}</div>
            : <div className="strat-kw" style={{ color: 'var(--text-2)', fontWeight: 400 }}>Pas de mot-clé défini</div>
          }
        </div>
        <div className="strat-score-block">
          <div className="strat-score-val" style={{ color: scoreColor }}>{page.coherenceScore}</div>
          <div className="strat-score-lbl">cohérence ancres /100</div>
        </div>
      </div>

      <div className="strat-body">
        {/* KPI grid */}
        <div className="strat-section">
          <div className="strat-section-title">Métriques de maillage</div>
          <div className="strat-mini-row">
            <div className="strat-mini">
              <div className="strat-mini-val" style={{ color: page.incomingCount > 0 ? 'var(--accent)' : 'var(--danger)' }}>{page.incomingCount}</div>
              <div className="strat-mini-lbl">Liens entrants</div>
            </div>
            <div className="strat-mini">
              <div className="strat-mini-val">{page.uniqueSources}</div>
              <div className="strat-mini-lbl">Sources uniques</div>
            </div>
            <div className="strat-mini">
              <div className="strat-mini-val" style={{ color: 'var(--info)' }}>{page.outgoingCount}</div>
              <div className="strat-mini-lbl">Liens sortants</div>
            </div>
            <div className="strat-mini">
              <div className="strat-mini-val" style={{ color: 'var(--accent)' }}>{page.pageRank}</div>
              <div className="strat-mini-lbl">PageRank interne</div>
            </div>
            {page.keyword && (
              <div className="strat-mini">
                <div className="strat-mini-val" style={{ color: keywordCoverage > 30 ? 'var(--accent)' : 'var(--warn)' }}>{keywordCoverage}%</div>
                <div className="strat-mini-lbl">Ancres mot-clé</div>
              </div>
            )}
            <div className="strat-mini">
              <div className="strat-mini-val" style={{ color: page.genericAnchors > 0 ? 'var(--warn)' : 'var(--accent)' }}>{page.genericAnchors}</div>
              <div className="strat-mini-lbl">Ancres génériques</div>
            </div>
          </div>
        </div>

        {/* Alerts */}
        {page.incomingCount === 0 && (
          <div className="alert alert-danger" style={{ marginBottom: 16 }}>
            <AlertCircle size={14} style={{ flexShrink: 0 }} />
            <span>Page orpheline — aucun lien interne entrant. Priorité maximale pour le maillage.</span>
          </div>
        )}
        {page.genericAnchors > 0 && (
          <div className="alert alert-warn" style={{ marginBottom: 16 }}>
            <AlertCircle size={14} style={{ flexShrink: 0 }} />
            <span>{page.genericAnchors} ancre(s) générique(s) vers cette page ("cliquez ici", "en savoir plus"…). Remplacez-les par des ancres optimisées.</span>
          </div>
        )}
        {page.keyword && keywordCoverage < 20 && page.incomingCount > 0 && (
          <div className="alert alert-warn" style={{ marginBottom: 16 }}>
            <AlertCircle size={14} style={{ flexShrink: 0 }} />
            <span>Seulement {keywordCoverage}% des ancres contiennent "{page.keyword}". Augmentez la proportion d'ancres optimisées.</span>
          </div>
        )}

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
          {/* Anchors */}
          <div className="strat-section">
            <div className="strat-section-title">Distribution des ancres entrantes</div>
            {page.topAnchors.length > 0 ? page.topAnchors.map((a, i) => {
              const isKw = page.keyword && a.anchor.toLowerCase().includes(page.keyword.toLowerCase())
              return (
                <div key={i} className="anchor-row">
                  <div className="anchor-text" style={{ color: isKw ? 'var(--accent-dark)' : 'inherit' }}>
                    {isKw && '★ '}"{a.anchor || '(vide)'}"
                  </div>
                  <div className="anchor-bar-wrap">
                    <div className="anchor-track"><div className="anchor-fill" style={{ width: `${Math.round(a.count / maxAnchor * 100)}%`, background: isKw ? 'var(--accent)' : 'var(--info)' }} /></div>
                    <div className="anchor-count">{a.count}</div>
                  </div>
                </div>
              )
            }) : <div style={{ fontSize: 12, color: 'var(--text-3)' }}>Aucune ancre trouvée</div>}
          </div>

          {/* Sources */}
          <div className="strat-section">
            <div className="strat-section-title">Pages sources ({page.uniqueSources})</div>
            {page.linkingSources.length > 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                {page.linkingSources.map((src, i) => (
                  <div key={i} style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--info)', padding: '4px 8px', background: 'var(--bg-2)', borderRadius: 'var(--radius-sm)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{src}</div>
                ))}
                {page.uniqueSources > page.linkingSources.length && (
                  <div style={{ fontSize: 11, color: 'var(--text-3)' }}>+{page.uniqueSources - page.linkingSources.length} autres sources</div>
                )}
              </div>
            ) : <div style={{ fontSize: 12, color: 'var(--text-3)' }}>Aucune source</div>}
          </div>
        </div>

        {/* Recommendations */}
        {page.semanticRecos.length > 0 && (
          <div className="strat-section" style={{ marginTop: 16 }}>
            <div className="strat-section-title" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <CheckCircle size={11} /> Opportunités de nouveaux liens ({page.semanticRecos.length})
            </div>
            {page.semanticRecos.map((r, i) => (
              <div key={i} className="reco-item">
                <div className="reco-from">{r.from}</div>
                <div className="reco-anchor">Ajouter un lien avec l'ancre : <em>"{r.suggestedAnchor}"</em></div>
              </div>
            ))}
            <div style={{ fontSize: 11, color: 'var(--text-2)', marginTop: 6 }}>
              Suggestions basées sur la proximité thématique (même silo) sans lien existant vers cette page.
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

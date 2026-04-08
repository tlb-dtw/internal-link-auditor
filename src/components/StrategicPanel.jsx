import { useState } from 'react'
import { ArrowDown, Plus, Trash2, Star, CheckCircle, AlertCircle } from 'lucide-react'
import { exportStrategicCSV, downloadCSV } from '../engine/analyzer'

export default function StrategicPanel({ result, strategicPages, setStrategicPages, onReanalyze }) {
  const [newUrl, setNewUrl] = useState('')
  const [newKw, setNewKw] = useState('')
  const [bulkText, setBulkText] = useState('')
  const [showBulk, setShowBulk] = useState(false)

  const stats = result.strategicStats

  const handleAdd = () => {
    if (!newUrl.trim()) return
    setStrategicPages(prev => [...prev, { url: newUrl.trim(), keyword: newKw.trim() }])
    setNewUrl('')
    setNewKw('')
  }

  const handleRemove = (i) => setStrategicPages(prev => prev.filter((_, idx) => idx !== i))

  const handleBulkAdd = () => {
    const lines = bulkText.trim().split('\n').filter(Boolean)
    const parsed = lines.map(l => {
      const parts = l.split(',')
      return { url: (parts[0] || '').trim(), keyword: (parts[1] || '').trim() }
    }).filter(p => p.url)
    setStrategicPages(prev => [...prev, ...parsed])
    setBulkText('')
    setShowBulk(false)
  }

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
          <div className="page-desc">Focus maillage, ancres et recommandations pour vos pages prioritaires</div>
        </div>
        <div className="btn-row">
          {stats.length > 0 && (
            <button className="btn btn-primary" onClick={handleExport}>
              <ArrowDown size={14} /> Exporter rapport
            </button>
          )}
        </div>
      </div>

      {/* Input zone */}
      <div className="card" style={{ marginBottom: 20 }}>
        <div className="card-header">
          <div className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Star size={14} /> Configurer les pages stratégiques
          </div>
          <button className="btn" style={{ fontSize: 11 }} onClick={() => setShowBulk(v => !v)}>
            {showBulk ? 'Saisie individuelle' : 'Import en masse'}
          </button>
        </div>
        <div className="card-body">
          {!showBulk ? (
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
              <input
                type="text"
                value={newUrl}
                onChange={e => setNewUrl(e.target.value)}
                placeholder="/url-de-la-page ou https://…"
                style={{ flex: '2 1 200px' }}
                onKeyDown={e => e.key === 'Enter' && handleAdd()}
              />
              <input
                type="text"
                value={newKw}
                onChange={e => setNewKw(e.target.value)}
                placeholder="Mot-clé cible (optionnel)"
                style={{ flex: '1 1 150px' }}
                onKeyDown={e => e.key === 'Enter' && handleAdd()}
              />
              <button className="btn btn-primary" onClick={handleAdd} style={{ flexShrink: 0 }}>
                <Plus size={14} /> Ajouter
              </button>
            </div>
          ) : (
            <div style={{ marginBottom: 12 }}>
              <div className="form-label">Format : une page par ligne, "URL,mot-clé" (le mot-clé est optionnel)</div>
              <textarea
                value={bulkText}
                onChange={e => setBulkText(e.target.value)}
                placeholder={`/services/seo,référencement naturel\n/blog/guide-maillage-interne,maillage interne\n/contact`}
                style={{ minHeight: 100, marginBottom: 8 }}
              />
              <button className="btn btn-primary" onClick={handleBulkAdd}>Importer</button>
            </div>
          )}

          {strategicPages.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              {strategicPages.map((p, i) => (
                <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 10px', background: 'var(--bg-2)', borderRadius: 'var(--radius-md)', border: '0.5px solid var(--border)' }}>
                  <div style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--info)', flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.url}</div>
                  {p.keyword && <span className="badge badge-ok">{p.keyword}</span>}
                  <button style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-3)', padding: 4, display: 'flex' }} onClick={() => handleRemove(i)}>
                    <Trash2 size={12} />
                  </button>
                </div>
              ))}
              <button className="btn btn-primary" style={{ marginTop: 8, alignSelf: 'flex-start' }} onClick={onReanalyze}>
                Analyser {strategicPages.length} page(s) →
              </button>
            </div>
          )}

          {strategicPages.length === 0 && (
            <div style={{ fontSize: 13, color: 'var(--text-2)', textAlign: 'center', padding: '16px 0' }}>
              Ajoutez des URLs pour obtenir une analyse approfondie du maillage vers ces pages.
            </div>
          )}
        </div>
      </div>

      {/* Results */}
      {stats.length > 0 && stats.map((page, i) => (
        <StrategicPageCard key={i} page={page} />
      ))}

      {stats.length === 0 && strategicPages.length > 0 && (
        <div className="alert alert-info">
          <AlertCircle size={14} style={{ flexShrink: 0 }} />
          <span>Cliquez sur "Analyser" pour lancer l'analyse des pages stratégiques.</span>
        </div>
      )}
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
          {page.keyword && <div className="strat-kw">🎯 {page.keyword}</div>}
          {!page.keyword && <div className="strat-kw" style={{ color: 'var(--text-2)', fontWeight: 400 }}>Pas de mot-clé défini</div>}
        </div>
        <div className="strat-score-block">
          <div className="strat-score-val" style={{ color: scoreColor }}>{page.coherenceScore}</div>
          <div className="strat-score-lbl">score ancres /100</div>
        </div>
      </div>

      <div className="strat-body">
        {/* KPI mini grid */}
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
                <div className="strat-mini-lbl">Ancres avec mot-clé</div>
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
            <span>Cette page ne reçoit aucun lien interne — elle est orpheline ! Priorité haute pour le maillage.</span>
          </div>
        )}
        {page.genericAnchors > 0 && (
          <div className="alert alert-warn" style={{ marginBottom: 16 }}>
            <AlertCircle size={14} style={{ flexShrink: 0 }} />
            <span>{page.genericAnchors} lien(s) utilisent des ancres génériques vers cette page. Remplacez-les par des ancres contenant le mot-clé cible.</span>
          </div>
        )}
        {page.keyword && keywordCoverage < 20 && page.incomingCount > 0 && (
          <div className="alert alert-warn" style={{ marginBottom: 16 }}>
            <AlertCircle size={14} style={{ flexShrink: 0 }} />
            <span>Seulement {keywordCoverage}% des ancres contiennent "{page.keyword}". Augmentez la proportion d'ancres optimisées.</span>
          </div>
        )}

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
          {/* Top anchors */}
          <div className="strat-section">
            <div className="strat-section-title">Distribution des ancres</div>
            {page.topAnchors.length > 0 ? page.topAnchors.map((a, i) => (
              <div key={i} className="anchor-row">
                <div className="anchor-text">"{a.anchor || '(vide)'}"</div>
                <div className="anchor-bar-wrap">
                  <div className="anchor-track"><div className="anchor-fill" style={{ width: `${Math.round((a.count / maxAnchor) * 100)}%`, background: page.keyword && a.anchor.toLowerCase().includes(page.keyword.toLowerCase()) ? 'var(--accent)' : 'var(--info)' }} /></div>
                  <div className="anchor-count">{a.count}</div>
                </div>
              </div>
            )) : <div style={{ fontSize: 12, color: 'var(--text-3)' }}>Aucune ancre trouvée</div>}
          </div>

          {/* Linking sources */}
          <div className="strat-section">
            <div className="strat-section-title">Pages sources ({page.uniqueSources})</div>
            {page.linkingSources.length > 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                {page.linkingSources.map((src, i) => (
                  <div key={i} style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--info)', padding: '4px 8px', background: 'var(--bg-2)', borderRadius: 'var(--radius-sm)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{src}</div>
                ))}
                {page.uniqueSources > page.linkingSources.length && (
                  <div style={{ fontSize: 11, color: 'var(--text-3)' }}>+{page.uniqueSources - page.linkingSources.length} autres</div>
                )}
              </div>
            ) : <div style={{ fontSize: 12, color: 'var(--text-3)' }}>Aucune source</div>}
          </div>
        </div>

        {/* Semantic recommendations */}
        {page.semanticRecos.length > 0 && (
          <div className="strat-section" style={{ marginTop: 16 }}>
            <div className="strat-section-title" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <CheckCircle size={11} /> Opportunités de nouveaux liens internes
            </div>
            {page.semanticRecos.map((r, i) => (
              <div key={i} className="reco-item">
                <div className="reco-from">{r.from}</div>
                <div className="reco-anchor">
                  Ajouter un lien avec l'ancre : <em>"{r.suggestedAnchor}"</em>
                </div>
              </div>
            ))}
            <div style={{ fontSize: 11, color: 'var(--text-2)', marginTop: 8 }}>
              * Suggestions basées sur la proximité thématique (même silo) et l'absence de lien existant.
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

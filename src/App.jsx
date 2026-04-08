import { useState, useCallback, useRef } from 'react'
import Papa from 'papaparse'
import {
  LayoutDashboard, FileSearch, AlertTriangle, Network,
  Star, Upload, Link2, ChevronRight, ExternalLink,
  Plus, Trash2, Globe, ArrowRight
} from 'lucide-react'
import './styles.css'
import { analyzeLinks } from './engine/analyzer'
import DashboardPanel from './components/DashboardPanel'
import PagesPanel from './components/PagesPanel'
import IssuesPanel from './components/IssuesPanel'
import SilosPanel from './components/SilosPanel'
import StrategicPanel from './components/StrategicPanel'
import ExternalPanel from './components/ExternalPanel'

const NAV = [
  { key: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { key: 'pages', label: 'Toutes les pages', icon: FileSearch },
  { key: 'issues', label: 'Problèmes', icon: AlertTriangle, variant: 'issue' },
  { key: 'silos', label: 'Silos thématiques', icon: Network },
  { key: 'external', label: 'Liens externes', icon: ExternalLink },
  { key: 'strategic', label: 'Pages stratégiques', icon: Star },
]

export default function App() {
  const [activePanel, setActivePanel] = useState('dashboard')
  const [result, setResult] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [dragging, setDragging] = useState(false)
  const [fileName, setFileName] = useState(null)
  const [parsedRows, setParsedRows] = useState(null)

  // Setup state (step 1 screen)
  const [domain, setDomain] = useState('')
  const [strategicPages, setStrategicPages] = useState([])
  const [newUrl, setNewUrl] = useState('')
  const [newKw, setNewKw] = useState('')

  const fileRef = useRef()

  const processFile = useCallback((file) => {
    if (!file) return
    setLoading(true)
    setError(null)
    setFileName(file.name)
    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      encoding: 'UTF-8',
      complete: (parsed) => {
        try {
          const rows = parsed.data
          if (!rows.length) throw new Error('Le fichier CSV est vide ou mal formaté.')
          const keys = Object.keys(rows[0])
          const hasSource = keys.some(k => ['Source','source','From'].includes(k))
          const hasDest = keys.some(k => ['Destination','destination','To'].includes(k))
          if (!hasSource || !hasDest)
            throw new Error(`Colonnes Source/Destination non trouvées. Colonnes : ${keys.join(', ')}`)
          setParsedRows(rows)
          const res = analyzeLinks(rows, strategicPages, domain)
          setResult(res)
          setActivePanel('dashboard')
        } catch (e) {
          setError(e.message)
        } finally {
          setLoading(false)
        }
      },
      error: (err) => { setError('Erreur : ' + err.message); setLoading(false) }
    })
  }, [strategicPages, domain])

  const handleReanalyze = useCallback(() => {
    if (!parsedRows) return
    setLoading(true)
    setTimeout(() => {
      const res = analyzeLinks(parsedRows, strategicPages, domain)
      setResult(res)
      setActivePanel('strategic')
      setLoading(false)
    }, 50)
  }, [parsedRows, strategicPages, domain])

  const handleDrop = useCallback((e) => {
    e.preventDefault(); setDragging(false)
    processFile(e.dataTransfer.files[0])
  }, [processFile])

  const handleReset = () => {
    setResult(null); setFileName(null); setParsedRows(null); setError(null)
    setActivePanel('dashboard')
  }

  const addStrategicPage = () => {
    if (!newUrl.trim()) return
    setStrategicPages(prev => [...prev, { url: newUrl.trim(), keyword: newKw.trim() }])
    setNewUrl(''); setNewKw('')
  }

  const removeStrategicPage = (i) => setStrategicPages(prev => prev.filter((_, idx) => idx !== i))

  const totalIssues = result
    ? result.issues.broken.length + result.issues.redirectChain.length + result.issues.loops.length
    : 0

  const healthScore = result ? Math.max(0, Math.round(
    100
    - (result.summary.brokenLinks / Math.max(result.summary.totalLinks, 1)) * 40
    - (result.summary.orphanCount / Math.max(result.summary.totalPages, 1)) * 30
    - (result.summary.genericAnchors / Math.max(result.summary.totalLinks, 1)) * 15
    - (result.summary.cannibalisedAnchors / Math.max(result.summary.totalPages, 1)) * 15
  )) : 0

  // ─── Upload / Setup screen ────────────────────────────────────────────────────
  if (!result) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
        <div className="app-topbar" style={{ position: 'sticky', top: 0, zIndex: 20 }}>
          <div className="app-logo">
            <div className="app-logo-icon"><Link2 size={14} color="white" /></div>
            LinkAudit
          </div>
          <div className="topbar-sep" />
          <span className="topbar-badge">Audit maillage interne SEO</span>
        </div>

        <div style={{ flex: 1, display: 'flex', alignItems: 'flex-start', justifyContent: 'center', padding: '40px 24px' }}>
          <div style={{ maxWidth: 680, width: '100%' }}>
            {/* Hero */}
            <div style={{ textAlign: 'center', marginBottom: 36 }}>
              <div style={{ fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.1em', color: 'var(--accent)', marginBottom: 10 }}>
                Screaming Frog → Insights SEO
              </div>
              <h1 style={{ fontSize: 28, fontWeight: 700, color: 'var(--text-1)', lineHeight: 1.25, marginBottom: 10 }}>
                Auditez votre maillage interne
              </h1>
              <p style={{ fontSize: 14, color: 'var(--text-2)', lineHeight: 1.6 }}>
                Configurez votre analyse en 3 étapes, puis importez le fichier "All Inlinks" de Screaming Frog.
              </p>
            </div>

            {/* Steps */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>

              {/* Step 1 — Domain */}
              <div className="card">
                <div className="card-header">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <StepBadge n={1} />
                    <div>
                      <div className="card-title">Domaine à analyser</div>
                      <div style={{ fontSize: 11, color: 'var(--text-2)', marginTop: 1 }}>Permet de distinguer les liens internes des liens externes</div>
                    </div>
                  </div>
                </div>
                <div className="card-body">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <div style={{ position: 'relative', flex: 1 }}>
                      <Globe size={13} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-3)' }} />
                      <input
                        type="text"
                        value={domain}
                        onChange={e => setDomain(e.target.value)}
                        placeholder="exemple.fr ou https://www.exemple.fr"
                        style={{ paddingLeft: 30 }}
                      />
                    </div>
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--text-3)', marginTop: 6 }}>
                    Optionnel — sans domaine, tous les liens relatifs sont considérés comme internes.
                  </div>
                </div>
              </div>

              {/* Step 2 — Strategic pages */}
              <div className="card">
                <div className="card-header">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <StepBadge n={2} />
                    <div>
                      <div className="card-title">Pages stratégiques <span style={{ fontWeight: 400, color: 'var(--text-2)' }}>— optionnel</span></div>
                      <div style={{ fontSize: 11, color: 'var(--text-2)', marginTop: 1 }}>Renseignez les URLs prioritaires et leurs mots-clés pour une analyse dédiée</div>
                    </div>
                  </div>
                  {strategicPages.length > 0 && (
                    <span className="badge badge-ok">{strategicPages.length} page{strategicPages.length > 1 ? 's' : ''}</span>
                  )}
                </div>
                <div className="card-body">
                  <div style={{ display: 'flex', gap: 8, marginBottom: 12, flexWrap: 'wrap' }}>
                    <input
                      type="text"
                      value={newUrl}
                      onChange={e => setNewUrl(e.target.value)}
                      placeholder="/url-de-la-page ou URL complète"
                      style={{ flex: '2 1 200px' }}
                      onKeyDown={e => e.key === 'Enter' && addStrategicPage()}
                    />
                    <input
                      type="text"
                      value={newKw}
                      onChange={e => setNewKw(e.target.value)}
                      placeholder="Mot-clé cible principal"
                      style={{ flex: '1 1 160px' }}
                      onKeyDown={e => e.key === 'Enter' && addStrategicPage()}
                    />
                    <button className="btn btn-primary" onClick={addStrategicPage} style={{ flexShrink: 0 }}>
                      <Plus size={13} /> Ajouter
                    </button>
                  </div>

                  {strategicPages.length > 0 ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                      {strategicPages.map((p, i) => (
                        <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 10px', background: 'var(--bg-2)', borderRadius: 'var(--radius-md)', border: '0.5px solid var(--border)' }}>
                          <div style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--info)', flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.url}</div>
                          {p.keyword
                            ? <span className="badge badge-ok">{p.keyword}</span>
                            : <span style={{ fontSize: 11, color: 'var(--text-3)' }}>sans mot-clé</span>
                          }
                          <button onClick={() => removeStrategicPage(i)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-3)', padding: 4, display: 'flex', flexShrink: 0 }}>
                            <Trash2 size={12} />
                          </button>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div style={{ fontSize: 12, color: 'var(--text-3)', fontStyle: 'italic' }}>
                      Aucune page stratégique ajoutée — vous pourrez en ajouter après l'analyse.
                    </div>
                  )}
                </div>
              </div>

              {/* Step 3 — Upload */}
              <div className="card">
                <div className="card-header">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <StepBadge n={3} active />
                    <div>
                      <div className="card-title">Importer le fichier Screaming Frog</div>
                      <div style={{ fontSize: 11, color: 'var(--text-2)', marginTop: 1 }}>Export "All Inlinks" (Bulk Export → All Inlinks)</div>
                    </div>
                  </div>
                </div>
                <div className="card-body">
                  <div
                    className={`upload-zone ${dragging ? 'dragging' : ''}`}
                    style={{ padding: '28px 20px' }}
                    onClick={() => fileRef.current?.click()}
                    onDragOver={e => { e.preventDefault(); setDragging(true) }}
                    onDragLeave={() => setDragging(false)}
                    onDrop={handleDrop}
                  >
                    <input ref={fileRef} type="file" accept=".csv" style={{ display: 'none' }} onChange={e => processFile(e.target.files[0])} />
                    <div className="upload-icon-wrap" style={{ width: 40, height: 40, marginBottom: 12 }}>
                      {loading ? <div className="spinner" /> : <Upload size={18} />}
                    </div>
                    <div className="upload-title" style={{ fontSize: 14 }}>
                      {loading ? 'Analyse en cours…' : 'Déposez votre fichier CSV ici'}
                    </div>
                    <div className="upload-sub" style={{ marginBottom: 14 }}>ou cliquez pour sélectionner</div>
                    {!loading && <button className="upload-cta" style={{ fontSize: 12, padding: '7px 18px' }} onClick={e => { e.stopPropagation(); fileRef.current?.click() }}>
                      Choisir le fichier
                    </button>}
                    <div className="upload-hint">Colonnes requises : Source, Destination</div>
                  </div>

                  {error && (
                    <div className="alert alert-danger" style={{ marginTop: 12 }}>
                      <AlertTriangle size={14} style={{ flexShrink: 0, marginTop: 2 }} />
                      <div><strong>Erreur</strong><br /><span style={{ fontSize: 12 }}>{error}</span></div>
                    </div>
                  )}

                  {/* How-to */}
                  <div style={{ marginTop: 14, padding: '12px 14px', background: 'var(--bg-2)', borderRadius: 'var(--radius-md)', border: '0.5px solid var(--border)' }}>
                    <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-1)', marginBottom: 8 }}>Comment exporter depuis Screaming Frog ?</div>
                    {['Lancez le crawl complet du site', 'Menu : Bulk Export → All Inlinks', 'Exportez au format CSV (UTF-8)'].map((step, i) => (
                      <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 7, marginBottom: 5, fontSize: 12, color: 'var(--text-2)' }}>
                        <div style={{ width: 16, height: 16, borderRadius: '50%', background: 'var(--accent-light)', color: 'var(--accent-dark)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 9, fontWeight: 700, flexShrink: 0 }}>{i + 1}</div>
                        {step}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Features reminder */}
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', justifyContent: 'center', marginTop: 24 }}>
              {['PageRank interne','Orphelines','Liens cassés','Silos','Liens externes','Ancres cannibalisées','Profondeur N+X','Recommandations'].map(f => (
                <div key={f} style={{ background: 'var(--bg)', border: '0.5px solid var(--border)', borderRadius: 'var(--radius-md)', padding: '4px 10px', fontSize: 11, color: 'var(--text-2)', display: 'flex', alignItems: 'center', gap: 5 }}>
                  <div style={{ width: 4, height: 4, borderRadius: '50%', background: 'var(--accent)', flexShrink: 0 }} />{f}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    )
  }

  // ─── Main app shell ───────────────────────────────────────────────────────────
  return (
    <div className="app-shell">
      <div className="app-topbar">
        <div className="app-logo">
          <div className="app-logo-icon"><Link2 size={14} color="white" /></div>
          LinkAudit
        </div>
        {result.domain && (
          <>
            <ChevronRight size={14} style={{ color: 'var(--text-3)' }} />
            <span style={{ fontSize: 12, color: 'var(--text-2)', fontFamily: 'var(--font-mono)' }}>{result.domain}</span>
          </>
        )}
        {fileName && (
          <>
            <ChevronRight size={14} style={{ color: 'var(--text-3)' }} />
            <span style={{ fontSize: 12, color: 'var(--text-2)', fontFamily: 'var(--font-mono)' }}>{fileName}</span>
            <span style={{ fontSize: 11, color: 'var(--text-3)', fontFamily: 'var(--font-mono)' }}>
              &nbsp;— {result.summary.totalPages.toLocaleString()} pages &middot; {result.summary.totalLinks.toLocaleString()} liens int. &middot; {result.summary.externalTotal.toLocaleString()} liens ext.
            </span>
          </>
        )}
        <div className="topbar-sep" />
        <button className="btn" onClick={handleReset} style={{ fontSize: 12 }}>
          <Upload size={13} /> Nouvelle analyse
        </button>
      </div>

      <aside className="app-sidebar">
        <div className="sidebar-section">
          <span className="sidebar-label">Analyse</span>
          {NAV.map(item => {
            const Icon = item.icon
            let badge = null
            if (item.key === 'issues' && totalIssues > 0) badge = totalIssues
            if (item.key === 'strategic' && result.strategicStats.length > 0) badge = result.strategicStats.length
            if (item.key === 'external' && result.summary.externalTotal > 0) badge = result.externalAnalysis.uniqueDomains
            return (
              <button
                key={item.key}
                className={`nav-item ${item.variant || ''} ${activePanel === item.key ? 'active' : ''}`}
                onClick={() => setActivePanel(item.key)}
              >
                <Icon size={14} />
                {item.label}
                {badge !== null && <span className="nav-badge">{badge}</span>}
              </button>
            )
          })}
        </div>

        <div className="sidebar-sep" />

        <div className="sidebar-section">
          <span className="sidebar-label">Score de santé</span>
          <div style={{ padding: '8px 10px 4px' }}>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 4, marginBottom: 6 }}>
              <span style={{ fontSize: 32, fontWeight: 700, fontFamily: 'var(--font-mono)', color: healthScore >= 75 ? 'var(--accent)' : healthScore >= 50 ? 'var(--warn)' : 'var(--danger)', lineHeight: 1 }}>{healthScore}</span>
              <span style={{ fontSize: 12, color: 'var(--text-3)' }}>/100</span>
            </div>
            <div style={{ height: 4, background: 'var(--bg-3)', borderRadius: 2, overflow: 'hidden', marginBottom: 12 }}>
              <div style={{ width: `${healthScore}%`, height: '100%', background: healthScore >= 75 ? 'var(--accent)' : healthScore >= 50 ? 'var(--warn)' : 'var(--danger)', borderRadius: 2 }} />
            </div>
            {[
              { label: 'Pages', value: result.summary.totalPages.toLocaleString() },
              { label: 'Liens int.', value: result.summary.totalLinks.toLocaleString() },
              { label: 'Liens ext.', value: result.summary.externalTotal.toLocaleString() },
              { label: 'Orphelines', value: result.summary.orphanCount, danger: result.summary.orphanCount > 0 },
              { label: 'Cassés', value: result.summary.brokenLinks, danger: result.summary.brokenLinks > 0 },
              { label: 'Prof. moy.', value: result.summary.avgDepth },
            ].map(({ label, value, danger }) => (
              <div key={label} style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 5 }}>
                <span style={{ fontSize: 11, color: 'var(--text-3)' }}>{label}</span>
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12, fontWeight: 600, color: danger ? 'var(--danger)' : 'var(--text-1)' }}>{value}</span>
              </div>
            ))}
          </div>
        </div>

        {loading && (
          <div style={{ padding: '8px 20px', display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, color: 'var(--text-2)' }}>
            <div className="spinner" style={{ width: 14, height: 14 }} /> Analyse…
          </div>
        )}
      </aside>

      <main className="app-main">
        {activePanel === 'dashboard' && <DashboardPanel result={result} />}
        {activePanel === 'pages' && <PagesPanel result={result} />}
        {activePanel === 'issues' && <IssuesPanel result={result} />}
        {activePanel === 'silos' && <SilosPanel result={result} />}
        {activePanel === 'external' && <ExternalPanel result={result} />}
        {activePanel === 'strategic' && (
          <StrategicPanel
            result={result}
            strategicPages={strategicPages}
            setStrategicPages={setStrategicPages}
            onReanalyze={handleReanalyze}
          />
        )}
      </main>
    </div>
  )
}

function StepBadge({ n, active }) {
  return (
    <div style={{
      width: 26, height: 26, borderRadius: '50%', flexShrink: 0,
      background: active ? 'var(--accent)' : 'var(--bg-3)',
      color: active ? 'white' : 'var(--text-2)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      fontSize: 12, fontWeight: 700, fontFamily: 'var(--font-mono)'
    }}>{n}</div>
  )
}

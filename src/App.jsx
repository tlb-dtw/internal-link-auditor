import { useState, useCallback, useRef } from 'react'
import Papa from 'papaparse'
import {
  LayoutDashboard, FileSearch, AlertTriangle, GitBranch,
  Network, Star, Upload, Link2, ChevronRight
} from 'lucide-react'
import './styles.css'
import { analyzeLinks } from './engine/analyzer'
import DashboardPanel from './components/DashboardPanel'
import PagesPanel from './components/PagesPanel'
import IssuesPanel from './components/IssuesPanel'
import SilosPanel from './components/SilosPanel'
import StrategicPanel from './components/StrategicPanel'

const NAV = [
  { key: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { key: 'pages', label: 'Toutes les pages', icon: FileSearch },
  { key: 'issues', label: 'Problèmes', icon: AlertTriangle, variant: 'issue' },
  { key: 'silos', label: 'Silos thématiques', icon: Network },
  { key: 'strategic', label: 'Pages stratégiques', icon: Star },
]

export default function App() {
  const [activePanel, setActivePanel] = useState('dashboard')
  const [result, setResult] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [strategicPages, setStrategicPages] = useState([])
  const [fileName, setFileName] = useState(null)
  const [parsedRows, setParsedRows] = useState(null)
  const [dragging, setDragging] = useState(false)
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
          if (!hasSource || !hasDest) {
            throw new Error(`Colonnes Source/Destination non trouvées. Colonnes disponibles : ${keys.join(', ')}`)
          }
          setParsedRows(rows)
          const res = analyzeLinks(rows, strategicPages)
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
  }, [strategicPages])

  const handleReanalyze = useCallback(() => {
    if (!parsedRows) return
    setLoading(true)
    setTimeout(() => {
      const res = analyzeLinks(parsedRows, strategicPages)
      setResult(res)
      setActivePanel('strategic')
      setLoading(false)
    }, 50)
  }, [parsedRows, strategicPages])

  const handleDrop = useCallback((e) => {
    e.preventDefault(); setDragging(false)
    const file = e.dataTransfer.files[0]
    if (file) processFile(file)
  }, [processFile])

  const handleReset = () => {
    setResult(null); setFileName(null); setParsedRows(null)
    setError(null); setActivePanel('dashboard')
  }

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

        <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '40px 24px' }}>
          <div style={{ maxWidth: 640, width: '100%', textAlign: 'center' }}>
            <div style={{ fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.1em', color: 'var(--accent)', marginBottom: 12 }}>
              Screaming Frog → Insights SEO
            </div>
            <h1 style={{ fontSize: 32, fontWeight: 700, color: 'var(--text-1)', lineHeight: 1.2, marginBottom: 12 }}>
              Auditez votre maillage interne<br />en quelques secondes
            </h1>
            <p style={{ fontSize: 15, color: 'var(--text-2)', lineHeight: 1.6, marginBottom: 32 }}>
              Importez le fichier "All Inlinks" de Screaming Frog pour un audit complet : PageRank interne, pages orphelines, silos, ancres cannibalisées et recommandations.
            </p>

            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center', marginBottom: 32 }}>
              {['PageRank interne','Pages orphelines','Liens cassés 4xx','Silos thématiques','Ancres cannibalisées','Profondeur N+X','Boucles de liens','Pages stratégiques','Recommandations sémantiques','Export CSV'].map(f => (
                <div key={f} style={{ background: 'var(--bg)', border: '0.5px solid var(--border)', borderRadius: 'var(--radius-md)', padding: '5px 11px', fontSize: 12, color: 'var(--text-2)', display: 'flex', alignItems: 'center', gap: 5 }}>
                  <div style={{ width: 5, height: 5, borderRadius: '50%', background: 'var(--accent)', flexShrink: 0 }} />{f}
                </div>
              ))}
            </div>

            <div
              className={`upload-zone ${dragging ? 'dragging' : ''}`}
              onClick={() => fileRef.current?.click()}
              onDragOver={e => { e.preventDefault(); setDragging(true) }}
              onDragLeave={() => setDragging(false)}
              onDrop={handleDrop}
              style={{ maxWidth: 480, margin: '0 auto' }}
            >
              <input ref={fileRef} type="file" accept=".csv" style={{ display: 'none' }}
                onChange={e => processFile(e.target.files[0])} />
              <div className="upload-icon-wrap">
                {loading ? <div className="spinner" /> : <Upload size={22} />}
              </div>
              <div className="upload-title">{loading ? 'Analyse en cours…' : 'Déposez votre fichier CSV'}</div>
              <div className="upload-sub">Fichier "All Inlinks" — Screaming Frog SEO Spider</div>
              {!loading && <button className="upload-cta" onClick={e => { e.stopPropagation(); fileRef.current?.click() }}>Sélectionner le fichier</button>}
              <div className="upload-hint">CSV uniquement • Colonnes requises : Source, Destination</div>
            </div>

            {error && (
              <div className="alert alert-danger" style={{ marginTop: 16, textAlign: 'left', maxWidth: 480, margin: '16px auto 0' }}>
                <AlertTriangle size={14} style={{ flexShrink: 0, marginTop: 2 }} />
                <div><strong>Erreur de lecture</strong><br /><span style={{ fontSize: 12 }}>{error}</span></div>
              </div>
            )}

            <div style={{ marginTop: 28, padding: '16px 20px', background: 'var(--bg)', border: '0.5px solid var(--border)', borderRadius: 'var(--radius-lg)', textAlign: 'left', maxWidth: 480, margin: '28px auto 0' }}>
              <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-1)', marginBottom: 10 }}>Comment exporter depuis Screaming Frog ?</div>
              {[
                'Lancez le crawl complet de votre site',
                'Menu : Bulk Export → All Inlinks',
                'Exportez au format CSV (UTF-8)',
                'Importez le fichier ci-dessus'
              ].map((step, i) => (
                <div key={i} style={{ display: 'flex', alignItems: 'flex-start', gap: 8, marginBottom: 6, fontSize: 12, color: 'var(--text-2)' }}>
                  <div style={{ width: 18, height: 18, borderRadius: '50%', background: 'var(--accent-light)', color: 'var(--accent-dark)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 10, fontWeight: 700, flexShrink: 0, marginTop: 1 }}>{i + 1}</div>
                  {step}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="app-shell">
      <div className="app-topbar">
        <div className="app-logo">
          <div className="app-logo-icon"><Link2 size={14} color="white" /></div>
          LinkAudit
        </div>
        <ChevronRight size={14} style={{ color: 'var(--text-3)' }} />
        <span style={{ fontSize: 12, color: 'var(--text-2)', fontFamily: 'var(--font-mono)' }}>{fileName}</span>
        <span style={{ fontSize: 11, color: 'var(--text-3)', fontFamily: 'var(--font-mono)' }}>
          &nbsp;— {result.summary.totalPages.toLocaleString()} pages &middot; {result.summary.totalLinks.toLocaleString()} liens
        </span>
        <div className="topbar-sep" />
        <button className="btn" onClick={handleReset} style={{ fontSize: 12 }}>
          <Upload size={13} /> Nouveau fichier
        </button>
      </div>

      <aside className="app-sidebar">
        <div className="sidebar-section">
          <span className="sidebar-label">Analyse</span>
          {NAV.map(item => {
            const Icon = item.icon
            let badge = null
            if (item.key === 'issues' && totalIssues > 0) badge = totalIssues
            if (item.key === 'strategic' && strategicPages.length > 0) badge = strategicPages.length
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
              { label: 'Liens', value: result.summary.totalLinks.toLocaleString() },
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

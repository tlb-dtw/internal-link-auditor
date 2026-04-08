import { useState } from 'react'
import { AlertTriangle, RotateCcw, Repeat, Link2Off, Type, Filter } from 'lucide-react'

const TABS = [
  { key: 'broken', label: 'Liens cassés', icon: Link2Off },
  { key: 'redirects', label: 'Redirections', icon: RotateCcw },
  { key: 'loops', label: 'Boucles', icon: Repeat },
  { key: 'generic', label: 'Ancres génériques', icon: Type },
  { key: 'cannibal', label: 'Cannibalisation', icon: AlertTriangle },
]

export default function IssuesPanel({ result }) {
  const [activeTab, setActiveTab] = useState('broken')
  const { issues } = result

  const counts = {
    broken: issues.broken.length,
    redirects: issues.redirectChain.length,
    loops: issues.loops.length,
    generic: issues.genericAnchors.length,
    cannibal: issues.cannibalisedAnchors.size,
  }

  return (
    <div>
      <div className="page-header" style={{ marginBottom: 20 }}>
        <div>
          <div className="page-title">Problèmes de maillage</div>
          <div className="page-desc">Liens cassés, redirections, boucles et problèmes d'ancres</div>
        </div>
      </div>

      <div style={{ display: 'flex', gap: 6, marginBottom: 16, flexWrap: 'wrap' }}>
        {TABS.map(t => (
          <button
            key={t.key}
            className={`filter-pill ${activeTab === t.key ? 'active' : ''}`}
            onClick={() => setActiveTab(t.key)}
          >
            {t.label}
            {counts[t.key] > 0 && (
              <span style={{ marginLeft: 6, fontFamily: 'var(--font-mono)', fontWeight: 700 }}>
                {counts[t.key]}
              </span>
            )}
          </button>
        ))}
      </div>

      {activeTab === 'broken' && <LinkTable
        rows={issues.broken}
        title="Liens cassés (4xx)"
        emptyMsg="Aucun lien cassé détecté — bravo !"
        alertType="danger"
        alertMsg={`${issues.broken.length} lien(s) pointent vers des pages introuvables. Ces liens transmettent du link juice vers des pages sans valeur et dégradent l'expérience utilisateur.`}
      />}

      {activeTab === 'redirects' && <LinkTable
        rows={issues.redirectChain}
        title="Liens en redirection (3xx)"
        emptyMsg="Aucune redirection détectée dans les liens internes."
        alertType="warn"
        alertMsg={`${issues.redirectChain.length} lien(s) passent par une redirection. Mettez à jour ces liens pour pointer directement vers la destination finale.`}
      />}

      {activeTab === 'loops' && <LinkTable
        rows={issues.loops}
        title="Boucles de liens (A→B et B→A)"
        emptyMsg="Aucune boucle détectée."
        alertType="warn"
        alertMsg={`${issues.loops.length} paire(s) de pages se lient mutuellement. Ce n'est pas forcément problématique mais mérite une vérification.`}
      />}

      {activeTab === 'generic' && <LinkTable
        rows={issues.genericAnchors}
        title="Ancres génériques sans valeur sémantique"
        emptyMsg="Aucune ancre générique détectée — excellent travail !"
        alertType="warn"
        alertMsg={`${issues.genericAnchors.length} lien(s) utilisent des ancres génériques ("cliquez ici", "en savoir plus"…). Ces ancres ne transmettent aucune information sémantique à Google.`}
        showAnchor
      />}

      {activeTab === 'cannibal' && <CannibalisationTable anchors={issues.cannibalisedAnchors} />}
    </div>
  )
}

function LinkTable({ rows, title, emptyMsg, alertType, alertMsg, showAnchor }) {
  const [page, setPage] = useState(0)
  const PER_PAGE = 50
  const total = rows.length
  const paginated = rows.slice(page * PER_PAGE, (page + 1) * PER_PAGE)

  return (
    <div>
      {total > 0 && (
        <div className={`alert alert-${alertType}`} style={{ marginBottom: 16 }}>
          <AlertTriangle size={14} style={{ flexShrink: 0, marginTop: 2 }} />
          <span>{alertMsg}</span>
        </div>
      )}

      <div className="card">
        <div className="card-header">
          <div className="card-title">{title}</div>
          <div style={{ fontSize: 11, color: 'var(--text-2)', fontFamily: 'var(--font-mono)' }}>{total} entrée(s)</div>
        </div>
        {total === 0 ? (
          <div className="empty-state">
            <div className="empty-title">{emptyMsg}</div>
          </div>
        ) : (
          <div className="card-body-flush table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Page source</th>
                  <th>Page destination</th>
                  {showAnchor && <th>Ancre</th>}
                  <th>Code</th>
                </tr>
              </thead>
              <tbody>
                {paginated.map((l, i) => (
                  <tr key={i}>
                    <td><div className="url-cell">{l.source}</div></td>
                    <td><div className="url-cell">{l.destination}</div></td>
                    {showAnchor && <td style={{ fontStyle: 'italic', fontSize: 12 }}>"{l.anchor}"</td>}
                    <td>
                      <span className={`badge ${l.statusCode >= 400 ? 'badge-danger' : l.statusCode >= 300 ? 'badge-warn' : 'badge-ok'}`}>
                        {l.statusCode || '—'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {total > PER_PAGE && (
              <div style={{ display: 'flex', justifyContent: 'center', gap: 8, padding: '12px 16px', borderTop: '0.5px solid var(--border)' }}>
                <button className="btn" onClick={() => setPage(p => Math.max(0, p - 1))} disabled={page === 0}>← Précédent</button>
                <span style={{ fontSize: 12, color: 'var(--text-2)', alignSelf: 'center' }}>Page {page + 1} / {Math.ceil(total / PER_PAGE)}</span>
                <button className="btn" onClick={() => setPage(p => Math.min(Math.ceil(total / PER_PAGE) - 1, p + 1))} disabled={(page + 1) * PER_PAGE >= total}>Suivant →</button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

function CannibalisationTable({ anchors }) {
  const entries = [...anchors.entries()]

  return (
    <div>
      {entries.length > 0 && (
        <div className="alert alert-warn" style={{ marginBottom: 16 }}>
          <AlertTriangle size={14} style={{ flexShrink: 0, marginTop: 2 }} />
          <span>{entries.length} ancre(s) pointent vers plusieurs destinations différentes. Google peut avoir du mal à déterminer quelle page cibler pour ces mots-clés.</span>
        </div>
      )}

      <div className="card">
        <div className="card-header">
          <div className="card-title">Ancres cannibalisées</div>
          <div style={{ fontSize: 11, color: 'var(--text-2)', fontFamily: 'var(--font-mono)' }}>{entries.length} ancre(s)</div>
        </div>
        {entries.length === 0 ? (
          <div className="empty-state">
            <div className="empty-title">Aucune cannibalisation d'ancres détectée — parfait !</div>
          </div>
        ) : (
          <div className="card-body-flush table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Ancre</th>
                  <th>Pages cibles concurrentes</th>
                  <th>Nb pages</th>
                </tr>
              </thead>
              <tbody>
                {entries.map(([anchor, dests], i) => (
                  <tr key={i}>
                    <td style={{ fontStyle: 'italic', fontSize: 12, fontWeight: 500 }}>"{anchor}"</td>
                    <td>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                        {dests.slice(0, 4).map((d, j) => (
                          <div key={j} className="url-cell">{d}</div>
                        ))}
                        {dests.length > 4 && <div style={{ fontSize: 10, color: 'var(--text-3)' }}>+{dests.length - 4} autres</div>}
                      </div>
                    </td>
                    <td><span className="badge badge-warn">{dests.length}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}

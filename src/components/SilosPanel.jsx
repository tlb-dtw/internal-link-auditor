import { Network, TrendingUp } from 'lucide-react'

export default function SilosPanel({ result }) {
  const { silos } = result
  const maxUrls = Math.max(...silos.map(s => s.urls.length), 1)

  return (
    <div>
      <div className="page-header" style={{ marginBottom: 20 }}>
        <div>
          <div className="page-title">Silos thématiques</div>
          <div className="page-desc">Distribution des liens au sein de chaque section du site</div>
        </div>
      </div>

      <div className="alert alert-info" style={{ marginBottom: 16 }}>
        <TrendingUp size={14} style={{ flexShrink: 0, marginTop: 2 }} />
        <span>Un bon silo SEO présente un ratio de liens internes élevé (les pages de la même thématique se lient entre elles). Un ratio faible indique un manque de maillage intra-thématique.</span>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 10, marginBottom: 24 }}>
        {silos.map((silo, i) => {
          const total = silo.internalLinks + silo.externalLinks
          const ratio = total > 0 ? Math.round((silo.internalLinks / total) * 100) : 0
          const ratioColor = ratio >= 60 ? 'var(--accent)' : ratio >= 30 ? 'var(--warn)' : 'var(--danger)'
          return (
            <div key={i} className="silo-card">
              <div className="silo-name" title={silo.name}>{silo.name}</div>
              <div style={{ display: 'flex', gap: 10, marginBottom: 8 }}>
                <div>
                  <div style={{ fontSize: 10, color: 'var(--text-3)' }}>Pages</div>
                  <div style={{ fontSize: 16, fontWeight: 600, fontFamily: 'var(--font-mono)' }}>{silo.urls.length}</div>
                </div>
                <div>
                  <div style={{ fontSize: 10, color: 'var(--text-3)' }}>Liens internes</div>
                  <div style={{ fontSize: 16, fontWeight: 600, fontFamily: 'var(--font-mono)', color: 'var(--accent)' }}>{silo.internalLinks}</div>
                </div>
                <div>
                  <div style={{ fontSize: 10, color: 'var(--text-3)' }}>Cross-silos</div>
                  <div style={{ fontSize: 16, fontWeight: 600, fontFamily: 'var(--font-mono)', color: 'var(--info)' }}>{silo.externalLinks}</div>
                </div>
              </div>
              <div style={{ marginBottom: 4, display: 'flex', justifyContent: 'space-between' }}>
                <div style={{ fontSize: 10, color: 'var(--text-3)' }}>Ratio intra-silo</div>
                <div style={{ fontSize: 10, fontWeight: 600, fontFamily: 'var(--font-mono)', color: ratioColor }}>{ratio}%</div>
              </div>
              <div className="silo-ratio">
                <div className="silo-ratio-fill" style={{ width: `${ratio}%`, background: ratioColor }} />
              </div>
            </div>
          )
        })}
      </div>

      <div className="card">
        <div className="card-header">
          <div className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Network size={14} /> Détail des silos
          </div>
        </div>
        <div className="card-body-flush table-wrap">
          <table>
            <thead>
              <tr>
                <th>Silo / Section</th>
                <th>Nb pages</th>
                <th>Liens intra-silo</th>
                <th>Liens cross-silos</th>
                <th>Ratio interne</th>
                <th>Densité maillage</th>
              </tr>
            </thead>
            <tbody>
              {silos.map((silo, i) => {
                const total = silo.internalLinks + silo.externalLinks
                const ratio = total > 0 ? Math.round((silo.internalLinks / total) * 100) : 0
                const density = silo.urls.length > 1
                  ? Math.round((silo.internalLinks / (silo.urls.length * (silo.urls.length - 1))) * 100) / 100
                  : 0
                return (
                  <tr key={i}>
                    <td style={{ fontWeight: 500 }}>{silo.name}</td>
                    <td style={{ fontFamily: 'var(--font-mono)', fontSize: 12 }}>{silo.urls.length}</td>
                    <td style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--accent)' }}>{silo.internalLinks}</td>
                    <td style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--info)' }}>{silo.externalLinks}</td>
                    <td>
                      <div className="score-wrap">
                        <div className="score-bar">
                          <div className="score-fill" style={{
                            width: `${ratio}%`,
                            background: ratio >= 60 ? 'var(--accent)' : ratio >= 30 ? 'var(--warn)' : 'var(--danger)'
                          }} />
                        </div>
                        <span className="score-num">{ratio}%</span>
                      </div>
                    </td>
                    <td>
                      <span className={`badge ${density >= 1 ? 'badge-ok' : density >= 0.3 ? 'badge-warn' : 'badge-danger'}`}>
                        {density.toFixed(2)}
                      </span>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}

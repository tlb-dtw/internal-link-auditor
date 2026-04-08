import { useState, useMemo } from 'react'
import { Search, ArrowUpDown, ArrowDown } from 'lucide-react'
import { downloadCSV } from '../engine/analyzer'

export default function PagesPanel({ result }) {
  const [search, setSearch] = useState('')
  const [sortKey, setSortKey] = useState('pageRank')
  const [sortDir, setSortDir] = useState('desc')
  const [filter, setFilter] = useState('all')
  const [page, setPage] = useState(0)
  const PER_PAGE = 100

  const rows = useMemo(() => {
    const arr = []
    result.allUrls.forEach((info, url) => {
      arr.push({
        url,
        inLinks: info.inLinks,
        outLinks: info.outLinks,
        depth: result.depths.depths.get(url) ?? 99,
        pageRank: result.pageRank.get(url) ?? 0,
        statusCode: info.statusCode,
      })
    })
    return arr
  }, [result])

  const filtered = useMemo(() => {
    let arr = rows
    if (search) arr = arr.filter(r => r.url.toLowerCase().includes(search.toLowerCase()))
    if (filter === 'orphan') arr = arr.filter(r => r.inLinks === 0)
    if (filter === 'deep') arr = arr.filter(r => r.depth >= 4)
    if (filter === 'broken') arr = arr.filter(r => r.statusCode >= 400)
    if (filter === 'redirect') arr = arr.filter(r => r.statusCode >= 300 && r.statusCode < 400)
    if (filter === 'noout') arr = arr.filter(r => r.outLinks === 0)
    arr = [...arr].sort((a, b) => {
      const v = sortDir === 'asc' ? 1 : -1
      if (a[sortKey] < b[sortKey]) return -v
      if (a[sortKey] > b[sortKey]) return v
      return 0
    })
    return arr
  }, [rows, search, filter, sortKey, sortDir])

  const paginated = filtered.slice(page * PER_PAGE, (page + 1) * PER_PAGE)

  const handleSort = key => {
    if (sortKey === key) setSortDir(d => d === 'asc' ? 'desc' : 'asc')
    else { setSortKey(key); setSortDir('desc') }
  }

  const handleExport = () => {
    const csvRows = [
      ['URL', 'Liens entrants', 'Liens sortants', 'Profondeur', 'PageRank interne (0-100)', 'Status code'],
      ...filtered.map(r => [r.url, r.inLinks, r.outLinks, r.depth === 99 ? 'N/A' : r.depth, r.pageRank, r.statusCode])
    ]
    const csv = csvRows.map(r => r.map(c => `"${String(c).replace(/"/g,'""')}"`).join(',')).join('\n')
    downloadCSV(csv, 'audit-maillage-pages.csv')
  }

  return (
    <div>
      <div className="page-header" style={{ marginBottom: 20 }}>
        <div>
          <div className="page-title">Toutes les pages</div>
          <div className="page-desc">{result.allUrls.size} URLs analysées</div>
        </div>
        <button className="btn" onClick={handleExport}><ArrowDown size={14} /> Export CSV</button>
      </div>

      {/* Filters */}
      <div className="card" style={{ marginBottom: 16 }}>
        <div className="card-body" style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
          <div style={{ position: 'relative', flex: '1 1 220px' }}>
            <Search size={13} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-3)' }} />
            <input
              type="text"
              value={search}
              onChange={e => { setSearch(e.target.value); setPage(0) }}
              placeholder="Filtrer par URL…"
              style={{ paddingLeft: 30, width: '100%' }}
            />
          </div>
          <div className="filter-row" style={{ marginBottom: 0 }}>
            {[
              { key: 'all', label: 'Toutes' },
              { key: 'orphan', label: `Orphelines (${result.orphans.length})` },
              { key: 'deep', label: 'Profondeur ≥4' },
              { key: 'broken', label: 'Erreurs 4xx' },
              { key: 'redirect', label: 'Redirections' },
              { key: 'noout', label: 'Sans liens sortants' },
            ].map(f => (
              <button key={f.key} className={`filter-pill ${filter === f.key ? 'active' : ''}`} onClick={() => { setFilter(f.key); setPage(0) }}>
                {f.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <div className="card-title">Pages ({filtered.length} résultats)</div>
        </div>
        <div className="card-body-flush table-wrap">
          <table>
            <thead>
              <tr>
                <th>URL</th>
                <SortHeader label="Liens entrants" sortKey="inLinks" current={sortKey} dir={sortDir} onSort={handleSort} />
                <SortHeader label="Liens sortants" sortKey="outLinks" current={sortKey} dir={sortDir} onSort={handleSort} />
                <SortHeader label="Profondeur" sortKey="depth" current={sortKey} dir={sortDir} onSort={handleSort} />
                <SortHeader label="PageRank" sortKey="pageRank" current={sortKey} dir={sortDir} onSort={handleSort} />
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {paginated.map((r, i) => (
                <tr key={i}>
                  <td><div className="url-cell" title={r.url}>{r.url}</div></td>
                  <td>
                    <div className="score-wrap">
                      <div className="score-bar"><div className="score-fill ok" style={{ width: `${Math.min(100, r.inLinks * 2)}%` }} /></div>
                      <span className="score-num">{r.inLinks}</span>
                    </div>
                  </td>
                  <td><span style={{ fontFamily: 'var(--font-mono)', fontSize: 12 }}>{r.outLinks}</span></td>
                  <td>
                    <span className={`badge ${r.depth <= 2 ? 'badge-ok' : r.depth <= 4 ? 'badge-info' : r.depth <= 6 ? 'badge-warn' : 'badge-danger'}`}>
                      {r.depth === 99 ? 'N/A' : `N${r.depth}`}
                    </span>
                  </td>
                  <td>
                    <div className="score-wrap">
                      <div className="score-bar"><div className="score-fill ok" style={{ width: `${r.pageRank}%` }} /></div>
                      <span className="score-num">{r.pageRank}</span>
                    </div>
                  </td>
                  <td>
                    <span className={`badge ${r.statusCode >= 400 ? 'badge-danger' : r.statusCode >= 300 ? 'badge-warn' : 'badge-ok'}`}>
                      {r.statusCode}
                    </span>
                  </td>
                </tr>
              ))}
              {paginated.length === 0 && (
                <tr><td colSpan={6} style={{ textAlign: 'center', padding: 32, color: 'var(--text-2)' }}>Aucun résultat pour ces filtres</td></tr>
              )}
            </tbody>
          </table>
        </div>
        {filtered.length > PER_PAGE && (
          <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 12, padding: '12px 16px', borderTop: '0.5px solid var(--border)' }}>
            <button className="btn" onClick={() => setPage(p => Math.max(0, p - 1))} disabled={page === 0}>← Précédent</button>
            <span style={{ fontSize: 12, color: 'var(--text-2)' }}>
              {page * PER_PAGE + 1}–{Math.min((page + 1) * PER_PAGE, filtered.length)} / {filtered.length}
            </span>
            <button className="btn" onClick={() => setPage(p => Math.min(Math.ceil(filtered.length / PER_PAGE) - 1, p + 1))} disabled={(page + 1) * PER_PAGE >= filtered.length}>Suivant →</button>
          </div>
        )}
      </div>
    </div>
  )
}

function SortHeader({ label, sortKey, current, dir, onSort }) {
  const active = current === sortKey
  return (
    <th style={{ cursor: 'pointer', userSelect: 'none' }} onClick={() => onSort(sortKey)}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
        {label}
        <ArrowUpDown size={11} style={{ opacity: active ? 1 : 0.4, color: active ? 'var(--accent)' : 'inherit' }} />
      </div>
    </th>
  )
}

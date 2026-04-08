// ─── Internal Link Audit Engine ───────────────────────────────────────────────
// Parses Screaming Frog "All Inlinks" CSV and computes all SEO metrics

export function analyzeLinks(rows, strategicPages = []) {
  const links = parseRows(rows)
  if (!links.length) return null

  const allUrls = buildUrlIndex(links)
  const graph = buildGraph(links, allUrls)
  const depths = computeDepths(graph, allUrls)
  const pageRank = computePageRank(graph, allUrls)
  const issues = detectIssues(links, allUrls)
  const orphans = detectOrphans(allUrls, graph)
  const silos = detectSilos(allUrls, graph)
  const anchorAnalysis = analyzeAnchors(links, allUrls)
  const strategicStats = strategicPages.length
    ? analyzeStrategicPages(links, strategicPages, allUrls, pageRank, anchorAnalysis)
    : []

  return {
    links,
    allUrls,
    graph,
    depths,
    pageRank,
    issues,
    orphans,
    silos,
    anchorAnalysis,
    strategicStats,
    summary: buildSummary(links, allUrls, issues, orphans, depths, pageRank),
  }
}

// ─── Parsing ──────────────────────────────────────────────────────────────────

function parseRows(rows) {
  return rows
    .filter(r => r['Source'] && r['Destination'])
    .map(r => ({
      source: normalizeUrl(r['Source'] || r['source'] || r['From'] || ''),
      destination: normalizeUrl(r['Destination'] || r['destination'] || r['To'] || ''),
      anchor: r['Anchor'] || r['anchor'] || r['Anchor Text'] || '',
      statusCode: parseInt(r['Status Code'] || r['status_code'] || r['Status'] || '200', 10) || 200,
      type: r['Type'] || r['type'] || 'hyperlink',
      follow: (r['Follow'] || r['follow'] || 'true').toString().toLowerCase() !== 'false',
      linkPosition: r['Link Position'] || r['link_position'] || r['Alt Text'] || '',
    }))
    .filter(r => r.source && r.destination)
}

function normalizeUrl(url) {
  return url.trim().replace(/\/$/, '') || '/'
}

// ─── URL Index ────────────────────────────────────────────────────────────────

function buildUrlIndex(links) {
  const map = new Map()
  links.forEach(l => {
    if (!map.has(l.source)) map.set(l.source, { url: l.source, outLinks: 0, inLinks: 0, statusCode: 200 })
    if (!map.has(l.destination)) map.set(l.destination, { url: l.destination, outLinks: 0, inLinks: 0, statusCode: l.statusCode })
    map.get(l.source).outLinks++
    map.get(l.destination).inLinks++
    if (l.statusCode !== 200) map.get(l.destination).statusCode = l.statusCode
  })
  return map
}

// ─── Graph ────────────────────────────────────────────────────────────────────

function buildGraph(links, allUrls) {
  const outEdges = new Map()  // source → [destinations]
  const inEdges = new Map()   // dest → [sources]
  allUrls.forEach((_, url) => { outEdges.set(url, []); inEdges.set(url, []) })
  links.forEach(l => {
    if (outEdges.has(l.source)) outEdges.get(l.source).push(l.destination)
    if (inEdges.has(l.destination)) inEdges.get(l.destination).push(l.source)
  })
  return { outEdges, inEdges }
}

// ─── Depth (BFS from root) ────────────────────────────────────────────────────

function computeDepths(graph, allUrls) {
  const depths = new Map()
  const roots = findRoots(allUrls)

  roots.forEach(root => {
    if (depths.has(root)) return
    const queue = [{ url: root, d: 0 }]
    while (queue.length) {
      const { url, d } = queue.shift()
      if (depths.has(url)) continue
      depths.set(url, d)
      const children = graph.outEdges.get(url) || []
      children.forEach(child => {
        if (!depths.has(child)) queue.push({ url: child, d: d + 1 })
      })
    }
  })

  // fallback for unreachable urls
  allUrls.forEach((_, url) => { if (!depths.has(url)) depths.set(url, 99) })

  // build distribution
  const dist = new Map()
  depths.forEach(d => {
    const key = d >= 10 ? '10+' : String(d)
    dist.set(key, (dist.get(key) || 0) + 1)
  })

  return { depths, distribution: dist }
}

function findRoots(allUrls) {
  const candidates = ['/', '/index', '/home', '/accueil']
  for (const c of candidates) {
    if (allUrls.has(c)) return [c]
  }
  // fallback: url with most out links
  let best = null, bestOut = -1
  allUrls.forEach((info, url) => {
    if (info.outLinks > bestOut) { best = url; bestOut = info.outLinks }
  })
  return best ? [best] : [allUrls.keys().next().value]
}

// ─── PageRank (simplified iterative) ─────────────────────────────────────────

function computePageRank(graph, allUrls) {
  const n = allUrls.size
  const d = 0.85
  const iterations = 30
  const pr = new Map()
  allUrls.forEach((_, url) => pr.set(url, 1 / n))

  for (let i = 0; i < iterations; i++) {
    const newPr = new Map()
    allUrls.forEach((_, url) => {
      let rank = (1 - d) / n
      const inLinks = graph.inEdges.get(url) || []
      inLinks.forEach(src => {
        const srcOut = (graph.outEdges.get(src) || []).length
        if (srcOut > 0) rank += d * (pr.get(src) / srcOut)
      })
      newPr.set(url, rank)
    })
    newPr.forEach((v, k) => pr.set(k, v))
  }

  // normalize to 0–100
  const max = Math.max(...pr.values())
  const normalized = new Map()
  pr.forEach((v, k) => normalized.set(k, max > 0 ? Math.round((v / max) * 100) : 0))
  return normalized
}

// ─── Issues ───────────────────────────────────────────────────────────────────

function detectIssues(links, allUrls) {
  const issues = {
    broken: [],          // 4xx
    redirectChain: [],   // 3xx destination chains
    loops: [],           // A→B→A
    genericAnchors: [],  // "cliquez ici", "en savoir plus", etc.
    cannibalisedAnchors: new Map(), // same anchor → multiple destinations
    nofollow: [],
  }

  const GENERIC = ['cliquez ici', 'click here', 'en savoir plus', 'read more', 'lire la suite',
    'ici', 'here', 'voir plus', 'plus d\'infos', 'more info', 'learn more', 'voir', 'link', 'lien']

  const anchorMap = new Map() // anchor → Set(destinations)

  links.forEach(l => {
    if (l.statusCode >= 400) issues.broken.push(l)
    if (l.statusCode >= 300 && l.statusCode < 400) issues.redirectChain.push(l)
    if (!l.follow) issues.nofollow.push(l)

    const anc = l.anchor.toLowerCase().trim()
    if (anc && GENERIC.some(g => anc === g || anc.startsWith(g))) {
      issues.genericAnchors.push(l)
    }

    if (anc) {
      if (!anchorMap.has(anc)) anchorMap.set(anc, new Set())
      anchorMap.get(anc).add(l.destination)
    }
  })

  // cannibalisation: same anchor → 2+ different pages
  anchorMap.forEach((dests, anchor) => {
    if (dests.size > 1) {
      issues.cannibalisedAnchors.set(anchor, [...dests])
    }
  })

  // loops detection (simple: A→B and B→A)
  const edgeSet = new Set(links.map(l => `${l.source}|||${l.destination}`))
  links.forEach(l => {
    const reverse = `${l.destination}|||${l.source}`
    if (edgeSet.has(reverse) && l.source !== l.destination) {
      const key = [l.source, l.destination].sort().join('|||')
      if (!issues.loops.find(x => [x.source, x.destination].sort().join('|||') === key)) {
        issues.loops.push(l)
      }
    }
  })

  return issues
}

// ─── Orphans ──────────────────────────────────────────────────────────────────

function detectOrphans(allUrls, graph) {
  const orphans = []
  allUrls.forEach((info, url) => {
    const inLinks = graph.inEdges.get(url) || []
    if (inLinks.length === 0) {
      orphans.push({ url, outLinks: info.outLinks, statusCode: info.statusCode })
    }
  })
  return orphans
}

// ─── Silos ────────────────────────────────────────────────────────────────────

function detectSilos(allUrls, graph) {
  // Group by first path segment
  const siloMap = new Map()
  allUrls.forEach((_, url) => {
    const seg = getSilo(url)
    if (!siloMap.has(seg)) siloMap.set(seg, { name: seg, urls: [], internalLinks: 0, externalLinks: 0 })
    siloMap.get(seg).urls.push(url)
  })

  // Count cross-silo vs intra-silo links
  graph.outEdges.forEach((dests, src) => {
    const srcSilo = getSilo(src)
    dests.forEach(dest => {
      const destSilo = getSilo(dest)
      const s = siloMap.get(srcSilo)
      if (!s) return
      if (srcSilo === destSilo) s.internalLinks++
      else s.externalLinks++
    })
  })

  return [...siloMap.values()]
    .filter(s => s.urls.length > 1)
    .sort((a, b) => b.urls.length - a.urls.length)
    .slice(0, 20)
}

function getSilo(url) {
  const parts = url.replace(/^https?:\/\/[^/]+/, '').split('/').filter(Boolean)
  return parts.length > 0 ? '/' + parts[0] : '/'
}

// ─── Anchor analysis ──────────────────────────────────────────────────────────

function analyzeAnchors(links, allUrls) {
  const byDestination = new Map()
  links.forEach(l => {
    if (!byDestination.has(l.destination)) byDestination.set(l.destination, [])
    byDestination.get(l.destination).push({ anchor: l.anchor, source: l.source, position: l.linkPosition })
  })

  const global = new Map()
  links.forEach(l => {
    const a = l.anchor.trim()
    if (a) global.set(a, (global.get(a) || 0) + 1)
  })

  const topAnchors = [...global.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 20)
    .map(([anchor, count]) => ({ anchor, count }))

  return { byDestination, topAnchors }
}

// ─── Strategic pages analysis ─────────────────────────────────────────────────

function analyzeStrategicPages(links, strategicPages, allUrls, pageRank, anchorAnalysis) {
  return strategicPages.map(page => {
    const url = normalizeUrl(page.url)
    const keyword = page.keyword || ''
    const incomingLinks = links.filter(l => l.destination === url)
    const outgoingLinks = links.filter(l => l.source === url)

    const anchors = anchorAnalysis.byDestination.get(url) || []
    const anchorFreq = new Map()
    anchors.forEach(a => {
      const k = a.anchor.trim().toLowerCase()
      if (k) anchorFreq.set(k, (anchorFreq.get(k) || 0) + 1)
    })

    const topAnchors = [...anchorFreq.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([anchor, count]) => ({ anchor, count }))

    const keywordAnchors = keyword
      ? anchors.filter(a => a.anchor.toLowerCase().includes(keyword.toLowerCase())).length
      : 0

    const genericAnchors = anchors.filter(a => {
      const GENERIC = ['cliquez ici', 'click here', 'en savoir plus', 'read more', 'ici', 'here', 'lire la suite', 'voir plus']
      return GENERIC.some(g => a.anchor.toLowerCase().includes(g))
    }).length

    const linkingSources = [...new Set(incomingLinks.map(l => l.source))]
    const pr = pageRank.get(url) || 0
    const urlInfo = allUrls.get(url)

    // anchor coherence score (0–100)
    const totalAnchors = anchors.length
    const coherenceScore = totalAnchors === 0 ? 0
      : Math.round(((keywordAnchors + (totalAnchors - genericAnchors)) / (totalAnchors * 2)) * 100)

    // semantic reco: find pages with similar path/silo that don't already link here
    const siloName = getSilo(url)
    const siloPages = [...allUrls.keys()].filter(u => getSilo(u) === siloName && u !== url)
    const alreadyLinking = new Set(incomingLinks.map(l => l.source))
    const semanticRecos = siloPages
      .filter(u => !alreadyLinking.has(u))
      .slice(0, 5)
      .map(u => ({ from: u, suggestedAnchor: keyword || url.split('/').filter(Boolean).pop() || '' }))

    return {
      url,
      keyword,
      incomingCount: incomingLinks.length,
      outgoingCount: outgoingLinks.length,
      uniqueSources: linkingSources.length,
      pageRank: pr,
      topAnchors,
      keywordAnchors,
      genericAnchors,
      coherenceScore,
      semanticRecos,
      linkingSources: linkingSources.slice(0, 10),
      statusCode: urlInfo?.statusCode || 200,
    }
  })
}

// ─── Summary ──────────────────────────────────────────────────────────────────

function buildSummary(links, allUrls, issues, orphans, depths, pageRank) {
  const totalPages = allUrls.size
  const totalLinks = links.length
  const brokenLinks = issues.broken.length
  const redirects = issues.redirectChain.length
  const orphanCount = orphans.length
  const avgDepth = depths.depths.size > 0
    ? Math.round([...depths.depths.values()].reduce((a, b) => a + (b === 99 ? 0 : b), 0) / totalPages * 10) / 10
    : 0

  const avgInLinks = totalPages > 0 ? Math.round(totalLinks / totalPages) : 0
  const maxPR = Math.max(...pageRank.values())
  const topPages = [...pageRank.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([url, score]) => ({ url, score, inLinks: allUrls.get(url)?.inLinks || 0 }))

  return {
    totalPages,
    totalLinks,
    brokenLinks,
    redirects,
    orphanCount,
    avgDepth,
    avgInLinks,
    cannibalisedAnchors: issues.cannibalisedAnchors.size,
    genericAnchors: issues.genericAnchors.length,
    loops: issues.loops.length,
    topPages,
  }
}

// ─── CSV Export helpers ───────────────────────────────────────────────────────

export function exportDashboardCSV(result) {
  const rows = []

  // Summary
  rows.push(['=== RÉSUMÉ GLOBAL ==='])
  rows.push(['Métrique', 'Valeur'])
  rows.push(['Total pages', result.summary.totalPages])
  rows.push(['Total liens internes', result.summary.totalLinks])
  rows.push(['Liens cassés (4xx)', result.summary.brokenLinks])
  rows.push(['Redirections (3xx)', result.summary.redirects])
  rows.push(['Pages orphelines', result.summary.orphanCount])
  rows.push(['Profondeur moyenne', result.summary.avgDepth])
  rows.push(['Ancres cannibalises', result.summary.cannibalisedAnchors])
  rows.push(['Ancres génériques', result.summary.genericAnchors])
  rows.push(['Boucles détectées', result.summary.loops])
  rows.push([])

  // Top pages by PageRank
  rows.push(['=== TOP PAGES PAR PAGERANK INTERNE ==='])
  rows.push(['URL', 'Score PageRank (0-100)', 'Liens entrants'])
  result.summary.topPages.forEach(p => rows.push([p.url, p.score, p.inLinks]))
  rows.push([])

  // All pages
  rows.push(['=== TOUTES LES PAGES ==='])
  rows.push(['URL', 'Liens entrants', 'Liens sortants', 'Profondeur', 'PageRank', 'Status'])
  result.allUrls.forEach((info, url) => {
    rows.push([
      url,
      info.inLinks,
      info.outLinks,
      result.depths.depths.get(url) ?? 99,
      result.pageRank.get(url) ?? 0,
      info.statusCode,
    ])
  })
  rows.push([])

  // Orphans
  rows.push(['=== PAGES ORPHELINES ==='])
  rows.push(['URL', 'Liens sortants', 'Status'])
  result.orphans.forEach(o => rows.push([o.url, o.outLinks, o.statusCode]))
  rows.push([])

  // Broken links
  rows.push(['=== LIENS CASSÉS ==='])
  rows.push(['Source', 'Destination', 'Ancre', 'Status Code'])
  result.issues.broken.forEach(l => rows.push([l.source, l.destination, l.anchor, l.statusCode]))
  rows.push([])

  // Cannibalised anchors
  rows.push(['=== ANCRES CANNIBALISÉES ==='])
  rows.push(['Ancre', 'Pages cibles'])
  result.issues.cannibalisedAnchors.forEach((dests, anchor) => {
    rows.push([anchor, dests.join(' | ')])
  })
  rows.push([])

  // Generic anchors
  rows.push(['=== ANCRES GÉNÉRIQUES ==='])
  rows.push(['Source', 'Destination', 'Ancre'])
  result.issues.genericAnchors.forEach(l => rows.push([l.source, l.destination, l.anchor]))

  return toCSV(rows)
}

export function exportStrategicCSV(strategicStats) {
  const rows = []
  rows.push(['=== RAPPORT PAGES STRATÉGIQUES ==='])
  rows.push([])

  strategicStats.forEach(page => {
    rows.push([`Page : ${page.url}`])
    rows.push(['Mot-clé cible', page.keyword])
    rows.push(['Liens entrants', page.incomingCount])
    rows.push(['Sources uniques', page.uniqueSources])
    rows.push(['Liens sortants', page.outgoingCount])
    rows.push(['Score PageRank interne', page.pageRank])
    rows.push(['Score cohérence ancres', page.coherenceScore + '/100'])
    rows.push(['Ancres contenant le mot-clé', page.keywordAnchors])
    rows.push(['Ancres génériques', page.genericAnchors])
    rows.push([])
    rows.push(['Top ancres utilisées :'])
    rows.push(['Ancre', 'Occurrences'])
    page.topAnchors.forEach(a => rows.push([a.anchor, a.count]))
    rows.push([])
    rows.push(['Sources liantes :'])
    page.linkingSources.forEach(s => rows.push([s]))
    rows.push([])
    rows.push(['Recommandations de nouveaux liens :'])
    rows.push(['Page source suggérée', 'Ancre suggérée'])
    page.semanticRecos.forEach(r => rows.push([r.from, r.suggestedAnchor]))
    rows.push(['---'])
    rows.push([])
  })

  return toCSV(rows)
}

function toCSV(rows) {
  return rows
    .map(row => row.map(cell => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(','))
    .join('\n')
}

export function downloadCSV(content, filename) {
  const blob = new Blob(['\uFEFF' + content], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}

# LinkAudit — Outil d'audit de maillage interne SEO

Analysez votre maillage interne à partir d'un export Screaming Frog en quelques secondes.

## Fonctionnalités

- **Dashboard** : score de santé, KPIs, PageRank interne, distribution des profondeurs
- **Problèmes** : liens cassés (4xx), redirections (3xx), boucles, ancres génériques, cannibalisation
- **Toutes les pages** : tableau filtrable et exportable de toutes les URLs
- **Silos thématiques** : détection des clusters, ratio intra/cross-silos
- **Pages stratégiques** : focus maillage, ancres, recommandations sémantiques

## Export

- Export CSV du dashboard complet
- Export CSV du rapport pages stratégiques

## Usage

1. Exportez le fichier **"All Inlinks"** depuis Screaming Frog SEO Spider (Bulk Export → All Inlinks)
2. Importez le CSV dans l'outil
3. Optionnel : renseignez vos pages stratégiques et leurs mots-clés cibles

## Déploiement

### Local
\`\`\`bash
npm install
npm run dev
\`\`\`

### Production (Vercel)
\`\`\`bash
npm run build
npx vercel --prod
\`\`\`
Ou importez le repo GitHub directement dans [vercel.com](https://vercel.com).

## Stack

- React + Vite
- PapaParse (CSV parsing)
- Lucide React (icônes)
- Algorithme PageRank simplifié (30 itérations, d=0.85)
- BFS pour le calcul de profondeur depuis la racine

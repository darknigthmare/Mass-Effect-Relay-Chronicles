// Rerun after build:universe. The 28 source files, registry and reports must agree.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { loadProductionCatalogs } from './catalog-progress.mjs';
import { UNIVERSE_RECORDS, UNIVERSE_WORKS, UNIVERSE_SUMMARY } from '../src/universe-data.js';
import {
  productionBreakdown,
  productionTracks,
  productionRate,
  countProduction,
  PRODUCTION_STATUSES,
} from '../src/production-progress.js';

const catalogs = await loadProductionCatalogs();
const digestOf = Object.fromEntries(catalogs.map((c) => [c.path, c.sha256]));
assert.deepEqual(
  digestOf,
  UNIVERSE_SUMMARY.catalogDigests,
  'Relancer npm run build:universe après modification des catalogues.',
);
const sources = catalogs.flatMap((c) => c.book.sources);
const records = catalogs.flatMap((c) =>
  c.book.entries.map(({ id, status, category, priority }) => ({ id, catalogWorkId: c.id, status, category, priority })),
);
const registry = new Map(
  UNIVERSE_RECORDS.map(({ id, catalogWorkId, status, priority, category }) => [
    id,
    { id, catalogWorkId, status, priority, category },
  ]),
);
assert.equal(registry.size, records.length);
assert.equal(UNIVERSE_RECORDS.length, records.length);
for (const row of records) assert.deepEqual(registry.get(row.id), row, row.id);
assert.equal(sources.length, UNIVERSE_SUMMARY.sourceCount);
const report = {
  schema: 1,
  unit: 'Une fiche par identifiant dans son catalogue source. Une validation porte sur son critère propre.',
  sources: sources.length,
  urls: new Set(sources.map((s) => s.url).filter(Boolean)).size,
  ...productionBreakdown(records, UNIVERSE_WORKS),
  supplementary: countProduction(records.filter((r) => r.catalogWorkId !== 'ME1')),
  principalAssets: {},
  digests: digestOf,
};
for (const row of catalogs.find((c) => c.id === 'ME1').book.entries) {
  report.principalAssets[row.assetStatus] = (report.principalAssets[row.assetStatus] ?? 0) + 1;
}
const { overall, byCatalogue, byCategory, supplementary, principalAssets } = report;
const main = byCatalogue.find((c) => c.id === 'ME1');
const fmt = new Intl.NumberFormat('fr-FR').format;
function table(rows) {
  return [
    '| Périmètre | Total | Défini | Prototype | Intégré | Validé | Taux validé | Ouvert | P0 ouverts |',
    '| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |',
    ...rows.map(
      (r) =>
        `| ${r.title} | ${[r.total, ...PRODUCTION_STATUSES.map((k) => r.statuses[k])].map(fmt).join(' | ')} | ${productionRate(r)} | ${fmt(r.open)} | ${fmt(r.priorities.P0.open)} |`,
    ),
  ].join('\n');
}
const output = `# Avancement de la production de Relay Chronicles

Sur **${fmt(overall.total)} critères**, **${fmt(overall.validated)} sont validés (${productionRate(overall)})**. Il reste **${fmt(overall.open)} fiches ouvertes**, dont **${fmt(overall.priorities.P0.open)} P0**. Les ${fmt(report.sources)} références incluent ${fmt(report.urls)} URL distinctes non vides.

${table([
  { ...main, title: 'Principal' },
  { ...supplementary, title: 'Compléments' },
  { ...overall, title: 'Ensemble' },
])}

## Priorités

| Priorité | Total | Validé | Taux validé | Ouvert |
| --- | ---: | ---: | ---: | ---: |
${Object.entries(overall.priorities)
  .map(([p, v]) => `| ${p} | ${fmt(v.total)} | ${fmt(v.validated)} | ${productionRate(v)} | ${fmt(v.open)} |`)
  .join('\n')}

## Ce que mesure ce taux

- ${report.unit} Le taux divise les critères validés par tous les critères sans pondération. Il inclut QA, documentation, hypothèses et contenus coupés. Les temps de travail et la fidélité artistique restent à évaluer séparément.
- « Défini » indique une demande décrite. Certaines ont déjà une implémentation partielle. « Prototype » indique un travail partiel. « Intégré » indique un raccord vérifié. Seul « Validé » ferme le critère concerné.
- Chaque ligne appartient à son catalogue source, même si elle cite un autre opus. Le principal comprend aussi des fiches ME2, ME3 et transverses. Les ventilations ci-dessous reprennent les mêmes lignes.
- Les [périmètres jouables et registres annexes](perimetre.md) détaillent les expériences de Simulation, les Chroniques, Armax et les ressources visuelles. Le [classeur filtrable](Progression_Relay_Chronicles.xlsx) permet de retrouver chaque identifiant.
- Les [preuves du lot](README.md) détaillent les choix de Shepard, les missions de Tali et Wrex, la persuasion et le sauvetage sur X57. Une modification du moteur seule ne certifie aucun critère.

## Domaines les plus avancés

Chaque domaine réunit les fiches d’une catégorie dans un catalogue. Les dix premiers domaines encore ouverts sont classés par taux exact de validation, puis par taille décroissante en cas d’égalité.

${table(
  productionTracks(records)
    .filter((t) => t.open)
    .slice(0, 10),
)}

### Domaines entièrement validés

${table(productionTracks(records).filter((t) => !t.open))}

## Les ${byCatalogue.length} catalogues

${table(byCatalogue.map((r) => ({ ...r, title: r.id + ' · ' + r.title })))}

## Les ${byCategory.length} catégories

${table(byCategory.slice().sort((a, b) => b.priorities.P0.open - a.priorities.P0.open || b.open - a.open))}

## Ressources visuelles du registre principal

Le champ de suivi des assets est renseigné dans le principal. Plusieurs fiches peuvent partager un fichier.

| État de l’asset | Fiches |
| --- | ---: |
${Object.entries({ Validé: 0, ...principalAssets })
  .map(([name, n]) => `| ${name} | ${fmt(n)} |`)
  .join('\n')}

## Recalcul

Exécuter \`npm run build:universe\` puis \`npm run progress\` pour régénérer ce tableau et ses [données détaillées](statistiques.json). Le contrôle \`npm run progress -- --check\` compare les identifiants, les priorités, les statuts, les catégories et les empreintes des JSON sources avec le registre du jeu et vérifie les deux rapports sans les réécrire.
`;
const dir = new URL('../docs/lot36/', import.meta.url);
const check = process.argv.includes('--check');
if (!check) await mkdir(dir, { recursive: true });
for (const [file, data] of [
  ['statistiques.json', JSON.stringify(report, null, 2) + '\n'],
  ['avancement.md', output],
]) {
  const path = new URL(file, dir);
  if (check) assert.ok((await readFile(path, 'utf8')) === data, 'Bilan périmé, relancer npm run progress pour ' + file);
  else await writeFile(path, data);
}
console.log(JSON.stringify({ check, ...overall }));

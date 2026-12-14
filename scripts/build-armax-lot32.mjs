// Reconcile the immutable lot22 inventory, subsequent runtime deltas and real lot32 PNGs.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = 'docs/armax/lot32';
const BASE = 'docs/armax/lot22/production-catalog.json';
const BASE_COMMIT = '6086de7af19dcafcad543b8046b612151f79a544';
const DATE = '2026-12-14';
const check = process.argv.includes('--check');
assert.ok(process.argv.slice(2).every(arg => arg === '--check'));
const read = path => readFileSync(resolve(ROOT, path));
const json = path => JSON.parse(read(path).toString('utf8'));
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const encode = data => JSON.stringify(data, null, 2) + '\n';
const save = (path, data) => {
  const text = typeof data === 'string' ? data : encode(data);
  if (check) assert.equal(read(path).toString('utf8'), text, 'Regenerate ' + path);
  else writeFileSync(resolve(ROOT, path), text);
};
const baseline = json(BASE);
const entries = structuredClone(baseline.entries);
const byId = new Map(entries.map(entry => [entry.id, entry]));
assert.equal(byId.size, 326);
const inheritedDeltas = [];
let runtimeCounts;
for (let lot = 23; lot <= 27; lot++) {
  const path = `docs/armax/lot${lot}/production-catalog-delta.json`;
  const delta = json(path);
  inheritedDeltas.push({ path, sha256: sha(read(path)) });
  for (const [id, change] of Object.entries(delta.changes || {})) {
    assert.ok(byId.has(id), 'Unknown historical identity: ' + id);
    Object.assign(byId.get(id), change);
  }
  runtimeCounts = delta.currentCounts;
}
assert.equal(entries.filter(entry => entry.assetFiles.length).length, 281,
  'The inherited Nacre boss from lot23 must not become missing again');
assert.equal(entries.filter(entry => entry.id.startsWith('nacre_') && entry.assetFiles.length).length, 110);
const originalIdentities = entries.map(entry => entry.id);
const sources = structuredClone(baseline.sources);
const contributions = readdirSync(resolve(ROOT, OUT, 'contributions')).filter(file => file.endsWith('.json')).sort();
const seen = new Set();
const manifestEntries = [];
const contributedFiles = [];

for (const name of contributions) {
  const path = `${OUT}/contributions/${name}`;
  const contribution = json(path);
  contributedFiles.push({ path, sha256: sha(read(path)) });
  assert.equal(contribution.globalFidelityCertified, false);
  for (const result of contribution.entries) {
    assert.ok(byId.has(result.id), 'Unknown lot32 identity: ' + result.id);
    assert.ok(!seen.has(result.id), 'Duplicate contribution: ' + result.id);
    seen.add(result.id);
    const entry = byId.get(result.id);
    assert.ok(!result.id.startsWith('nacre_'), 'Lot32 only adds canonical art');
    assert.equal(result.fidelity1to1Validated, false);
    const reservations = result.review?.reservations?.length ? result.review.reservations
      : result.blockers?.length ? result.blockers
      : [result.referenceGap || entry.referenceGap || entry.productionNote].filter(Boolean);
    const references = result.referenceImages || [];
    const urls = [...new Set([...(result.sourceURLs || result.sourceUrls || []),
      ...references.flatMap(ref => [ref.sourcePage, ref.directImageUrl, ref.discoveredVia].filter(Boolean))])];
    for (const url of urls) assert.ok(/^https?:\/\//.test(url), 'Invalid reference URL');
    entry.sourceUrls = [...new Set([...(entry.sourceUrls || []), ...urls])];
    entry.sourceIds = [...new Set([...(entry.sourceIds || []), ...urls.map(url => {
      const id = 'lot32_ref_' + sha(url).slice(0, 12);
      sources[id] = { title: references.find(ref => ref.sourcePage === url || ref.directImageUrl === url)?.kind
        || 'Référence visuelle consignée au lot32', url, checkedOn: DATE,
        retrievalStatus: 'reference_documented_in_contribution', manifest: path };
      return id;
    })])];
    entry.historicalVisualState = { source: BASE, status: entry.status,
      assetPresence: entry.assetPresence, referenceGap: entry.referenceGap,
      latestGenerationAttempt: entry.latestGenerationAttempt };
    entry.latestReferenceReview = { lot: 'lot32', manifestRef: path, sourceUrls: urls,
      outcome: result.assetPath ? 'generated_candidate_unvalidated' : 'no_image_produced',
      reason: reservations.join('\n') };
    entry.archiveNote = result.archiveNote || reservations.slice(0, 2).join(' ')
      || (result.assetPath ? 'Comparaison détaillée au modèle source encore requise.' : 'Référence complète encore requise.');
    entry.referenceGap = reservations.join('\n');
    entry.referenceReadiness = result.assetPath ? 'reference_visuelle_inspectee_comparaison_detaillee_restante'
      : 'voir_contribution_lot32';
    entry.canonicalArchiveIntegrated = true;
    entry.canonicalArchiveScope = 'Consultation du visuel, des variantes et des réserves ; aucun profil de combat ajouté.';
    const record = { ...result, contribution: path, sourceUrls: urls,
      archiveIntegrated: true, combatIntegrated: false, animationComplete: false };
    if (result.assetPath) {
      assert.equal(entry.assetFiles.length, 0, 'This batch must not overwrite previously selected art');
      assert.ok(/^public\/assets\/armax\/lot32\/(characters|costumes|weapons|props)\/[a-z0-9_]+\.png$/.test(result.assetPath));
      const bytes = read(result.assetPath);
      assert.equal(bytes.subarray(0, 8).toString('hex'), '89504e470d0a1a0a', 'Not a PNG');
      assert.equal(bytes[25], 6, 'The independent sprite must retain RGBA');
      const dimensions = [bytes.readUInt32BE(16), bytes.readUInt32BE(20)];
      assert.deepEqual(dimensions, result.dimensions, 'Native dimensions mismatch');
      assert.equal(sha(bytes), result.sha256, 'Sprite pixels changed: ' + result.id);
      assert.equal(bytes.length, result.byteSize);
      assert.ok(result.transparentPixels > 0);
      assert.ok(result.alphaBoundsAbove128?.length === 4, 'Opaque silhouette not measured');
      const [left, top, right, bottom] = result.alphaBoundsAbove128;
      assert.ok(left > 0 && top > 0 && right < dimensions[0] && bottom < dimensions[1],
        'Opaque silhouette touches the canvas edge: ' + result.id);
      entry.assetFiles = [result.assetPath];
      entry.status = 'Prototype';
      entry.assetPresence = 'candidat_genere_fichier_present';
      entry.latestGenerationAttempt = 'generated';
      entry.imageLot = 'lot32';
      entry.fidelity1to1Validated = false;
      entry.engineIntegrated = false;
      entry.generatedPngCountLot32 = 1;
      entry.selectedPngCountLot32 = 1;
      entry.productionNote = 'Lot32 : sprite individuel PNG RGBA natif, relié aux Archives canoniques. '
        + 'Pose fixe ; géométrie, texture et édition décrites dans la contribution. '
        + 'Aucune certification 1:1, animation ou jouabilité nouvelle revendiquée.';
      if (result.id === 'chr_me1_geth_rocket_trooper') entry.variant = 'Geth lance-roquettes — modèle ME1 Legendary Edition (2021)';
      if (result.id === 'cst_me2_shepard_female_blood_dragon') entry.variant = 'Blood Dragon féminine — candidat ME2, gabarit référencé dans LE2';
      if (result.catalogueVariant) entry.variant = result.catalogueVariant;
    } else {
      assert.equal(entry.assetFiles.length, 0);
      entry.latestGenerationAttempt = result.result || 'not_generated_reference_gap';
      entry.status = 'Défini';
      if (result.generationFailure) entry.latestGenerationFailure = result.generationFailure;
    }
    manifestEntries.push(record);
  }
}

const canonical = entries.filter(entry => !entry.id.startsWith('nacre_'));
for (const entry of canonical) {
  entry.canonicalArchiveIntegrated = true;
  entry.canonicalArchiveScope = 'Consultation uniquement ; aucun nouveau profil de combat.';
}
for (const entry of entries) for (const asset of entry.assetFiles) {
  assert.ok(asset.startsWith('public/assets/') && !asset.split('/').includes('..'));
  assert.ok(existsSync(resolve(ROOT, asset)) && statSync(resolve(ROOT, asset)).size > 0,
    'Missing selected PNG: ' + asset);
}
assert.deepEqual(entries.map(entry => entry.id), originalIdentities);
const added = manifestEntries.filter(entry => entry.assetPath);
const missing = entries.filter(entry => !entry.assetFiles.length);
const exclusions = new Set(baseline.policy.automaticRetryExcludedIds);
const counts = {
  total: entries.length,
  withImage: entries.length - missing.length,
  withoutImage: missing.length,
  certified1to1: entries.filter(entry => entry.fidelity1to1Validated === true).length,
  canonicalTotal: canonical.length,
  canonicalWithImage: canonical.filter(entry => entry.assetFiles.length).length,
  canonicalWithoutImage: canonical.filter(entry => !entry.assetFiles.length).length,
  originalTotal: 110, originalWithImage: 110, originalWithoutImage: 0,
  newPngFiles: added.length,
  canonicalArchiveItems: canonical.length,
  canonicalArchiveImageFiles: canonical.reduce((sum, entry) => sum + entry.assetFiles.length, 0),
  originalArchiveItems: 110, playableNacreFighters: 10, newPlayableFighters: 0,
  remainingHistoricalRetryExclusions: missing.filter(entry => exclusions.has(entry.id)).length,
  remainingOutsideHistoricalExclusions: missing.filter(entry => !exclusions.has(entry.id)).length,
  unresolvedGenerationRejections: manifestEntries.filter(entry => entry.generationFailure && !entry.assetPath).length,
};
assert.equal(counts.withImage, 281 + counts.newPngFiles);
assert.equal(counts.certified1to1, 0);
assert.equal(counts.canonicalTotal, 216);
const catalogue = {
  schemaVersion: 2, project: baseline.project, mode: baseline.mode,
  catalogId: 'armax-canonical-lot32', createdOn: baseline.createdOn,
  updatedOn: DATE, timezone: 'Europe/Paris', revisionLot: 'lot32', baseCommit: BASE_COMMIT,
  parentCatalog: BASE, parentCatalogSha256: sha(read(BASE)), inheritedRuntimeDeltas: inheritedDeltas,
  scope: 'Inventaire complet des 326 identités existantes, enrichi de sprites canoniques individuels et d’une galerie de consultation.',
  statusVocabulary: baseline.statusVocabulary,
  policy: { ...baseline.policy,
    missingDefinition: 'Entrée sans assetFiles dans ce catalogue ; les chemins sélectionnés ont été vérifiés localement.',
    canonicalArchiveIsNotPlayableRoster: true,
    editionsRemainExplicit: true,
    originalPixelsPreserved: true },
  globalFidelityCertified: false, fullGameImplemented: false, engineImplementationClaimed: false,
  engineImplementationScope: 'Galerie des 216 fiches canoniques ; contenu de combat Nacre existant conservé.',
  browserGameplayValidated: false,
  verificationFile: `${OUT}/verification.json`,
  baselineCounts: { total: 326, withImage: 281, withoutImage: 45, canonicalWithImage: 171, originalWithImage: 110 },
  currentCounts: counts, counts, totalEntries: entries.length,
  inheritedRuntimeCounts: runtimeCounts,
  manifest: `${OUT}/asset-manifest.json`, contributions: contributedFiles,
  sources, entries,
};
const manifest = { schemaVersion: 1, lot: 'lot32', producedOn: DATE, baseCommit: BASE_COMMIT,
  scope: 'Candidats canoniques individuels et tentatives sans fichier, séparés des originaux Nacre.',
  globalFidelityCertified: false, integrationScope: 'Archives canoniques accessibles depuis Armax.',
  originalPixelsPreserved: true, counts, contributions: contributedFiles,
  entries: manifestEntries };
const remaining = { schemaVersion: 1, lot: 'lot32', updatedOn: DATE, counts,
  definition: 'Absence d’un PNG sélectionné ; ne décrit pas à lui seul les animations, le gameplay ou la validation visuelle restant à faire.',
  entries: missing.map(entry => ({ id: entry.id, name: entry.name, category: entry.category,
    work: entry.work, variant: entry.variant, priority: entry.priority,
    historicalAutomaticRetryExcluded: exclusions.has(entry.id),
    latestGenerationAttempt: entry.latestGenerationAttempt,
    reason: entry.archiveNote || entry.referenceGap || entry.productionNote,
    sourceUrls: entry.sourceUrls || [] })) };
save(`${OUT}/production-catalog.json`, catalogue);
save(`${OUT}/asset-manifest.json`, manifest);
save(`${OUT}/remaining-assets.json`, remaining);
const line = value => String(value || '').replaceAll('|', '\\|').replaceAll('\n', ' ');
save(`${OUT}/REMAINING.md`, '# Armax — illustrations encore manquantes après le lot32\n\n'
  + `État du ${DATE}. **${counts.withoutImage} fiches sans image sur 326** ; `
  + `${counts.remainingHistoricalRetryExclusions} exclusions de relance héritées et `
  + `${counts.remainingOutsideHistoricalExclusions} autres manques.\n\n`
  + 'Ce tableau suit les PNG sélectionnés. Les fichiers présents restent candidats ; les animations, les profils de combat et la fidélité exacte sont des validations distinctes.\n\n'
  + '| Identité | Opus / variante | Priorité | Situation |\n|---|---|---|---|\n'
  + remaining.entries.map(entry => `| ${line(entry.name)} (${entry.id}) | ${line(entry.work)} · ${line(entry.variant)} | ${entry.priority} | `
    + `${entry.historicalAutomaticRetryExcluded ? 'Exclusion historique de relance. ' : ''}${line(entry.reason)} |`).join('\n') + '\n');
console.log(JSON.stringify({ checked: check, ...counts }));

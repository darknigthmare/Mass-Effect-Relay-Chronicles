import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { UNIVERSE_WORKS, UNIVERSE_RECORDS } from '../src/universe-data.js';
import { loadProductionCatalogs } from '../scripts/catalog-progress.mjs';
import {
  productionBreakdown,
  productionTracks,
  countProduction,
  productionRate,
  PRODUCTION_PRIORITIES,
  PRODUCTION_STATUSES,
} from '../src/production-progress.js';
import {
  getProductionCatalogueView as view,
  productionShortcut as shortcut,
  renderProductionCatalogue,
} from '../src/continuation-catalogue.js';

test('le bilan du jeu et le suivi exporté comptent chaque identifiant source une fois, dans son propre catalogue', async () => {
  const books = await loadProductionCatalogs();
  const rows = books.flatMap((c) => c.book.entries.map((entry) => ({ ...entry, catalogWorkId: c.id })));
  const report = productionBreakdown(UNIVERSE_RECORDS, UNIVERSE_WORKS);
  assert.deepEqual(report, productionBreakdown(rows, UNIVERSE_WORKS));
  const file = JSON.parse(await readFile(new URL('../docs/lot34/statistiques.json', import.meta.url), 'utf8'));
  for (const key of Object.keys(report)) assert.deepEqual(file[key], report[key]);
  assert.deepEqual(file.digests, Object.fromEntries(books.map((c) => [c.path, c.sha256])));
  for (const key of ['byCatalogue', 'byCategory']) {
    for (const field of ['total', 'validated', 'open'])
      assert.equal(
        report[key].reduce((n, row) => n + row[field], 0),
        report.overall[field],
      );
    for (const p of PRODUCTION_PRIORITIES)
      assert.equal(
        report[key].reduce((n, r) => n + r.priorities[p].open, 0),
        rows.filter((r) => r.status !== 'Validé' && r.priority === p).length,
      );
  }
  assert.equal(
    report.byCatalogue.find((w) => w.id === 'ME1').total,
    books.find((c) => c.id === 'ME1').book.entries.length,
  );
  assert.ok(UNIVERSE_RECORDS.some((r) => r.catalogWorkId === 'ME1' && r.mediaId === 'ME2'));
});
test('raccourcis et filtres permettent d’isoler les restes sans modifier le taux de référence', () => {
  for (const id of PRODUCTION_PRIORITIES) {
    const f = shortcut('production-priority', id);
    const expected = UNIVERSE_RECORDS.filter((r) => r.priority === id);
    assert.deepEqual(
      view(f).records,
      expected.filter((r) => r.status !== 'Validé'),
    );
    for (const status of PRODUCTION_STATUSES) {
      assert.deepEqual(view({ ...f, status, query: 'introuvable 12871111' }).scope, countProduction(expected));
    }
  }
  const f = {
    ...shortcut('production-work', 'ME1'),
    ...{ category: 'main_quests', priority: 'P0', status: 'Validé', query: 'route-de-noveria' },
  };
  assert.deepEqual(
    view(f).records.map((r) => r.id),
    ['QST-route-de-noveria'],
  );
  assert.equal(view({ ...f, status: 'open' }).records.length, 0);
  assert.deepEqual(
    view({ ...f, query: 'ENC-noveria-1' }).records.map((r) => r.id),
    ['ENC-noveria-1'],
  );
  const encounters = view({ ...f, query: 'ENC-' }).records.filter((r) => r.id.startsWith('ENC-'));
  assert.equal(encounters.length, 21);
  assert.equal(view({ ...f, query: '', status: 'open' }).records.length, 0);
  assert.equal(view({ ...f, query: '' }).records.length, 63);
  const quests = UNIVERSE_RECORDS.filter((r) => r.catalogWorkId === 'ME1' && r.id.startsWith('QST-'));
  assert.equal(quests.length, 42);
  assert.ok(quests.every((r) => r.status === 'Validé'));
  assert.equal(view({ ...f, category: 'powers' }).scope.total, 0);
  const html = renderProductionCatalogue({ ...f, category: 'powers' });
  assert.ok(!html.includes('NaN'));
  assert.match(html, /Périmètre sans fiche/);
  assert.equal(shortcut('production-category', 'qa').category, 'qa');
  assert.deepEqual(shortcut('production-reset'), shortcut('production-category', '__proto__'));
  assert.deepEqual(view({ priority: 'P8', category: 'constructor' }).scope, view().scope);
});
test('un statut intermédiaire reste ouvert, un périmètre vide ne certifie rien, les clés inconnues échouent', () => {
  const sample = PRODUCTION_STATUSES.map((status) => ({ id: status, status, category: 'qa', priority: 'P0' }));
  assert.equal(countProduction(sample).open, 3);
  assert.equal(productionRate(countProduction(sample)), '25,0 %');
  assert.equal(productionRate(countProduction([])), '—');
  assert.equal(productionRate({ validated: 9999, total: 10000 }), '> 99,9 %');
  for (const bad of [{ priority: 'constructor' }, { status: 'Presque' }, { category: '__proto__' }])
    assert.throws(() => countProduction([{ ...sample[0], ...bad }]), /inconnue/);
  assert.throws(() => productionBreakdown(sample, []), /Groupe inconnu/);
});
test('classement exact par catalogue et catégorie, accès direct aux manquants et aux domaines clos', () => {
  const tracks = productionTracks(UNIVERSE_RECORDS);
  assert.ok(tracks.some((t) => t.open > 0) && tracks.some((t) => !t.open));
  assert.equal(
    tracks.reduce((n, t) => n + t.validated, 0),
    countProduction(UNIVERSE_RECORDS).validated,
  );
  for (const [i, t] of tracks.entries()) {
    if (i) assert.ok(tracks[i - 1].validated * t.total >= t.validated * tracks[i - 1].total);
    const f = shortcut('production-track', t.id);
    assert.equal(f.status, t.open ? 'open' : 'Validé');
    assert.equal(view(f).records.length, t.open || t.total);
    assert.equal(view(f).scope.total, t.total);
  }
  assert.deepEqual(shortcut('production-track', 'ME1/__proto__'), shortcut('production-reset'));
});

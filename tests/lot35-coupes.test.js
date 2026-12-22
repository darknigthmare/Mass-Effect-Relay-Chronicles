import test from 'node:test';
import assert from 'node:assert/strict';
import { copyFile, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { buildUniverseRuntime } from '../scripts/build-universe-runtime.mjs';
import { checkCutClaims } from '../scripts/lot35-coupes-integrity.mjs';
import { cutCases, renderCutArchive } from '../src/cut-archive.js';
import {
  getProductionCatalogueView,
  productionSourceURL,
  renderProductionCredits,
  renderProductionResults,
} from '../src/continuation-catalogue.js';
import { evaluateContinuity, MEDIA_PERIODS } from '../src/continuity-data.js';
import { getUniverseRecord, getUniverseWork, UNIVERSE_RECORDS } from '../src/universe-data.js';

const path = 'docs/universe/catalogs/CUT.json';
const read = async (file) => JSON.parse(await readFile(new URL('../' + file, import.meta.url)));
const book = await read(path);
const cases = book.entries.filter((e) => e.id.startsWith('CUT-CASE-'));
const find = (book, id) => book.entries.find((e) => e.id === 'CUT-' + id);

test('chaque proposition reste liée à sa piste, au contrôle associé et à une seule citation exacte', () => {
  checkCutClaims(book);
  assert.equal(cases.length, 31);
  assert.equal(book.sources.length, 12);
  assert.equal(new Set(Object.values(cutCases).map((item) => item.limit)).size, 31);
  assert.deepEqual(
    UNIVERSE_RECORDS.filter((entry) => entry.proposal).map((entry) => entry.id),
    cases.map((e) => e.id),
  );
  for (const entry of cases) {
    const ref = book.sources.find((s) => s.id === entry.sourceIds[0]);
    const record = getUniverseRecord(entry.id);
    const info = cutCases[entry.id.slice(9)];
    assert.equal(record.proposal, entry.adaptation);
    assert.equal(record.nature, entry.nature);
    assert.equal(record.nature, info.nature);
    assert.deepEqual(record.sourceIds, [info.source]);
    for (const query of [entry.id, entry.id.replace('CASE', 'QA')]) {
      const html = renderProductionResults({ workId: 'CUT', query });
      assert.ok(html.includes(`data-cut-case="${entry.id}"`), query);
      assert.ok(html.includes(`data-cut-proposal>${entry.adaptation}</p>`), query);
      assert.ok(html.includes(`data-cut-limit>${info.limit}</p>`), query);
      assert.ok(html.includes(`href="${ref.url}" target="_blank" rel="noopener noreferrer"`), query);
      assert.match(html, /Proposition du projet · non officielle/);
      assert.doesNotMatch(html, /Activation facultative/);
      if (info.nature === 'À vérifier') assert.match(html, /Piste à vérifier[\s\S]*Source secondaire/);
    }
  }
});

test('édition omise, allégation, source redirigée et classement litigieux gardent des limites distinctes', () => {
  const view = (key) => renderProductionResults({ workId: 'CUT', query: 'CUT-CASE-' + key });
  assert.match(view('PINNACLE'), /Différence entre éditions[\s\S]*édition d’origine/);
  assert.match(view('INDOC'), /Théorie de fans[\s\S]*exclue/);
  assert.match(view('ARK'), /redirige vers un autre communiqué/);
  assert.match(view('ME4'), /Classement contesté[\s\S]*ME4 laisse cette annonce à vérifier/);
  assert.match(view('MARS'), /distincte de la mission de Mars publiée dans ME3/);
  const credits = renderProductionCredits('CUT');
  assert.equal((credits.match(/data-cut-alert/g) || []).length, 7);
  assert.match(credits, /Campagne de référence · ME1/);
  for (const item of cases) assert.equal(credits.includes(item.adaptation), false, item.id);
  assert.doesNotMatch(renderProductionCredits('ME1'), /data-cut-/);
  assert.doesNotMatch(renderProductionResults({ workId: 'ME1' }), /data-cut-/);
});

test('la recherche accepte le statut historique, le nom de l’intervenant et la proposition', () => {
  const ids = (query) => getProductionCatalogueView({ workId: 'CUT', query }).records.map((e) => e.id);
  assert.deepEqual(ids('concept abandonne'), ['CUT-CASE-JACK', 'CUT-CASE-DARK', 'CUT-CASE-TIM', 'CUT-CASE-TEAM']);
  assert.deepEqual(ids('KARPYSHYN'), ['CUT-CASE-DARK', 'CUT-QA-DARK']);
  assert.deepEqual(ids('petit avant-poste'), ['CUT-CASE-MISERY']);
  assert.deepEqual(ids('confrontation a distance'), ['CUT-CASE-CHANDANA']);
});

test('l’archive ne propose aucune activation ni période, même avec le classement historique Établi', () => {
  const work = getUniverseWork('CUT');
  assert.ok(work.locked);
  assert.deepEqual(work.periods, []);
  for (const entry of book.entries) {
    const record = getUniverseRecord(entry.id);
    assert.equal(record.lockReason, 'cut-content');
    assert.equal(record.playable, false);
    assert.deepEqual(record.availability, []);
    for (const media of MEDIA_PERIODS)
      for (const period of media.periods)
        assert.equal(evaluateContinuity(record, { mediaId: media.id, periodId: period.id }), false, entry.id);
  }
  for (const query of ['CUT-CNT-SCOPE', 'CUT-CNT-FLAGS']) {
    const html = renderProductionResults({ workId: 'CUT', query });
    assert.match(html, /Campagne de référence · ME1[\s\S]*Aucune variante active/);
    assert.doesNotMatch(html, /data-cut-proposal/);
  }
  const record = getUniverseRecord('CUT-CASE-CHANDANA');
  for (const invalid of [
    { ...record, sourceIds: ['CUT-ME1'] },
    { ...record, proposal: '' },
  ])
    assert.doesNotMatch(
      renderCutArchive(work, invalid, getUniverseRecord, productionSourceURL, String),
      /data-cut-case/,
    );
});

test('la validation de production ne peut reclasser une piste, permuter une pièce ou altérer une citation', () => {
  const mutate = [
    (b) => {
      find(b, 'CASE-MISERY').nature = 'Établi';
    },
    (b) => {
      find(b, 'CASE-CHANDANA').nature = 'Coupé attesté';
    },
    (b) => {
      find(b, 'CASE-CHANDANA').sourceIds = ['CUT-ME1'];
    },
    (b) => {
      find(b, 'CASE-INDOC').description = 'Fin officielle.';
    },
    (b) => {
      find(b, 'CASE-ME4').notes = 'Dossier vérifié.';
    },
    (b) => {
      find(b, 'CASE-PINNACLE').adaptation = 'Prototype original.';
    },
    (b) => {
      find(b, 'CASE-DARK').canonLevel = 'Établi';
    },
    (b) => {
      find(b, 'CASE-TIM').sourceId = 'CUT-JACK';
    },
    (b) => {
      find(b, 'CASE-TEAM').sourceUrl = 'https://example.org';
    },
    (b) => {
      find(b, 'CASE-MARS').sourceIds.push('CUT-ME2');
    },
    (b) => {
      find(b, 'QA-MISERY').dependencies = ['CUT-CASE-GLOBAL1'];
    },
    (b) => {
      find(b, 'QA-TIM').sourceIds = ['CUT-ME2'];
    },
    (b) => {
      find(b, 'CNT-FLAGS').nature = 'Établi';
    },
    (b) => {
      b.sources[0].url = 'https://example.org';
    },
    (b) => {
      b.sources[1].kind = 'Source officielle';
    },
    (b) => {
      b.sources.push(b.sources[0]);
    },
    (b) => {
      b.entries.push({ ...b.entries[0], id: 'CUT-CASE-NEW' });
    },
    (b) => {
      b.entries = b.entries.filter((e) => e.id !== 'CUT-CASE-MISERY');
    },
    (b) => {
      b.entries = b.entries.filter((e) => e.id !== 'CUT-QA-MISERY');
    },
    (b) => {
      b.entries.push(b.entries[0]);
    },
  ];
  for (const change of mutate) {
    const copy = structuredClone(book);
    change(copy);
    assert.throws(() => checkCutClaims(copy), /CUT/, change.toString());
  }
  const copy = structuredClone(book);
  find(copy, 'CASE-MISERY').status = 'Prototype';
  copy.entries.reverse();
  copy.sources.reverse();
  checkCutClaims(copy);
});

test('le générateur interrompt la compilation sur un catalogue CUT altéré', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'cut-provenance-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const file = 'docs/universe/manifest.json';
  const manifest = await read(file);
  for (const input of [file, 'docs/content-catalog.json', ...manifest.workbooks.map((w) => w.catalogPath)]) {
    await mkdir(dirname(join(root, input)), { recursive: true });
    await copyFile(new URL('../' + input, import.meta.url), join(root, input));
  }
  const copy = structuredClone(book);
  find(copy, 'CASE-CHANDANA').reference = 'Attribution sans preuve';
  await writeFile(join(root, path), JSON.stringify(copy));
  await assert.rejects(buildUniverseRuntime(root), /CUT-CASE-CHANDANA/);
});

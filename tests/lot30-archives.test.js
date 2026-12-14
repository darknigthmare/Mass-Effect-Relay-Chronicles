import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { getComicLibraryIndex, renderComicLibrary } from '../src/comic-library.js';
import { hardcoverDates } from '../src/comic-library-dates.js';
import { libraryMarker, renderLibraryMarker } from '../src/comic-library-markers.js';
import { getUniverseRecord } from '../src/universe-data.js';
import { listComicBriefings, getComicBriefing, actOnComicBriefing } from '../src/comic-briefings.js';
import { listComicFields, getComicField, actOnComicField } from '../src/comic-field.js';
import { renderComicReading } from '../src/comic-briefing-ui.js';
import { renderComicFieldWorkspace } from '../src/comic-field-ui.js';
import {
  createChronicle,
  decodeChronicle,
  encodeChronicle,
  runChronicleFieldAction,
  runChronicleComicAction,
} from '../src/chronicles.js';
const evidence = JSON.parse(readFileSync(new URL('../docs/lot30/qa/sources-archives.json', import.meta.url)));
const index = getComicLibraryIndex();
const contexts = new Map();
for (const work of index.volumes.flatMap((vol) => vol.works)) {
  for (const unit of work.units)
    for (const { id } of unit.periods) contexts.set(work.id + '/' + id, { mediaId: work.id, periodId: id });
}

test('LIB-QA-DATES · les dates conservent le format, le marché et l’ISBN liés à chaque notice, à la précision disponible', () => {
  const html = renderComicLibrary();
  assert.equal(evidence.length, 15);
  for (const ref of evidence) {
    assert.equal(ref.code, 200);
    assert.match(ref.sha256, /^[a-f0-9]{64}$/);
    assert.ok(ref.scope);
  }
  assert.equal(hardcoverDates('1'), null);
  assert.equal(hardcoverDates(3), null);
  for (const vol of index.volumes) {
    const card = hardcoverDates(vol.number);
    assert.equal(card.isbn, vol.isbn);
    assert.equal(card.editionFormat, vol.format);
    assert.match(card.market, /américaine/);
    assert.equal(card.entries.length, 6);
    assert.equal(card.entries[0].date, vol.number === 1 ? '2013-05-15' : '2015-05-13');
    assert.equal(card.entries[1].date, vol.number === 1 ? null : '2015-05-19');
    for (const row of card.entries) {
      if (!row.date) {
        assert.equal(row.url, null);
        assert.equal(row.name, null);
        assert.ok(['copy', 'distribution'].includes(row.id) || (row.id === 'announcement' && vol.number === 1));
        continue;
      }
      const ref = evidence.find((e) => e.url === row.url);
      assert.equal(ref.isbn, card.isbn);
      assert.equal(ref.date, row.date);
      assert.equal(ref.editionFormat, card.editionFormat);
      assert.equal(ref.volume, vol.number);
      assert.ok(html.includes(`datetime="${row.date}"`));
    }
  }
  assert.ok(html.includes('Daryl Mandryk'));
});

for (const id of [
  'RED-SC-CONTACT-REF',
  'RED-SC-AFTERLIFE-REF',
  'BLA-SC-TIME-REF',
  'INV-SC-BREACH-REF',
  'INV-SC-AVERNUS-REF',
  'HWB-SC-DECISION-REF',
  'CON-SC-NEWS-REF',
  'CON-SC-BAR-REF',
]) {
  test(id + ' · le segment est rattaché à un autre relevé du récit, avec une réserve explicite', () => {
    const m = libraryMarker(id);
    const row = getUniverseRecord(id);
    assert.ok(row.description.length < 120);
    assert.equal(row.nature, 'À vérifier');
    assert.ok(m.label && m.limit && m.anchors.length);
    const html = renderLibraryMarker(id, String);
    assert.ok(html.includes(m.label) && html.includes(m.limit) && html.includes('À vérifier'));
    for (const a of m.anchors) {
      assert.notEqual(a.id, id);
      assert.equal(getUniverseRecord(a.id).catalogWorkId, row.catalogWorkId);
      assert.ok(a.sources.length && a.sources.every((source) => source.url.startsWith('https://')));
      assert.ok(html.includes(a.id) && html.includes(a.nature));
    }
    for (const source of m.sources)
      assert.ok(
        evidence.some((e) => e.url === source.url),
        source.url,
      );
  });
}

test('les cinq repères sans recoupement demeurent hors des comparaisons', () => {
  for (const id of [
    'RED-SC-DOCKS-REF',
    'BLA-SC-ESCAPE-REF',
    'INV-SC-TRAP-REF',
    'INV-SC-ALLIANCE-REF',
    'HWB-SC-ARRIVAL-REF',
    '__proto__',
  ]) {
    assert.equal(libraryMarker(id), null);
    assert.equal(renderLibraryMarker(id, String), '');
  }
});

test('LIB-QA-NARRATIVE · chaque méthode des 37 dossiers admet les deux fins et restitue les mêmes repères après reprise', () => {
  let count = 0;
  assert.equal(index.unitCount, 34);
  assert.equal(contexts.size, 27);
  assert.equal(createChronicle({ mediaId: 'LIB', periodId: 'red' }), null);
  assert.equal(createChronicle({ mediaId: 'BLA', periodId: 'red' }), null);
  for (const ctx of contexts.values()) {
    const start = createChronicle(ctx);
    for (const { id } of listComicBriefings(ctx)) {
      count++;
      const base = getComicBriefing(ctx, id);
      for (const method of ['trace', 'review'])
        for (const extra of [true, false]) {
          let session = runChronicleComicAction(start, id, 'method', method).session;
          if (extra) session = runChronicleComicAction(session, id, 'optional').session;
          for (const index of method === 'trace' ? [0, 1, 2] : [base.review.answer]) {
            for (let i = 0; i < 3; i++)
              if (i !== index)
                assert.equal(actOnComicBriefing(ctx, id, session.comicProgress[id], 'pick', i).ok, false);
            session = runChronicleComicAction(session, id, 'pick', index).session;
          }
          const end = runChronicleComicAction(session, id, 'finish', 'archive').session;
          assert.deepEqual(runChronicleComicAction(session, id, 'finish', 'skip').session, end);
          const saved = decodeChronicle(encodeChronicle(end));
          const b = getComicBriefing(ctx, id, saved.comicProgress[id]);
          assert.equal(b.phase, 'resolved');
          assert.equal(b.state.extra, extra);
          assert.ok(base.resolution && base.anchors.length);
          assert.equal(b.resolution, base.resolution);
          assert.deepEqual(b.anchors, base.anchors);
          const { comicProgress, ...rest } = saved;
          assert.deepEqual(Object.keys(comicProgress), [id]);
          assert.deepEqual(rest, start);
          const html = renderComicReading(
            { session: saved, context: saved.context },
            { mediaId: ctx.mediaId, comicId: id },
            String,
          );
          assert.match(html, /data-comic-origin="Adaptation"/);
        }
    }
  }
  assert.equal(count, 37);
});

// Finite-state traversal covers return trips, waits and interruption recovery
// without inventing a maximum number of turns. Every reached state must have
// a path to a conclusion. All paths share the same documentary anchors.
function walk(field, stats) {
  const { id, context: ctx } = field;
  const settled = new Set(),
    states = [undefined],
    keys = new Map([['start', 0]]),
    parents = [],
    summaries = new Set();
  const pos = new Map(field.nodes.map((node, i) => [node.id, i + 1]));
  const compass = new Set();
  let first;
  for (let n = 0; n < states.length; n++) {
    const state = states[n];
    const view = getComicField(ctx, id, state);
    const step = (cmd, value) => {
      const out = actOnComicField(ctx, id, state, cmd, value);
      assert.ok(out.ok, id + ' ' + cmd + ' ' + value + ' ' + out.reason);
      const key = JSON.stringify(out.state);
      if (!keys.has(key)) {
        keys.set(key, states.length);
        states.push(out.state);
      }
      const dest = keys.get(key);
      (parents[dest] ??= []).push(n);
      return out.state;
    };
    if (view.phase === 'plan') {
      for (const route of field.routes) step('route', route.id);
      continue;
    }
    if (view.phase === 'resolved') {
      settled.add(n);
      assert.deepEqual(actOnComicField(ctx, id, state, 'restart'), { ok: true, state: undefined });
      assert.deepEqual(view.anchors, field.anchors);
      assert.deepEqual(view.result, first);
      continue;
    }
    const { route, currentNodeId, watch } = view;
    const key = [currentNodeId, watch?.station, watch?.occupied, state.watch?.interrupted].join('/');
    if (!compass.has(key)) {
      compass.add(key);
      const html = renderComicFieldWorkspace(ctx, id, { [id]: state }, { esc: String, journal: () => '' });
      assert.ok(html.includes('data-field-here>Vous <b>' + pos.get(currentNodeId) + ' ·'));
      assert.ok(html.includes('data-field-exit>Sortie <b>' + pos.get(route.path.at(-1)) + ' ·'));
      assert.equal(html.includes('data-field-alert'), !!watch?.station);
      assert.equal((html.match(/data-field-destination/g) || []).length, 1);
      assert.equal((html.match(/aria-current="location"/g) || []).length, 1);
      if (watch?.station)
        assert.match(html, new RegExp('data-comic-node="' + watch.station + '"[^>]*data-field-station'));
    }
    if (view.phase === 'summary') {
      assert.ok(view.result?.title && view.result.text);
      first ??= view.result;
      assert.deepEqual(view.result, first);
      assert.deepEqual(view.anchors, field.anchors);
      assert.deepEqual(step('finish', 'skip'), step('finish', 'archive'));
      const flag = route.id + '-' + state.extra;
      if (!summaries.has(flag)) {
        summaries.add(flag);
        const initial = createChronicle(ctx);
        const session = decodeChronicle(encodeChronicle({ ...initial, comicFields: { [id]: state } }));
        const end = runChronicleFieldAction(session, id, 'finish', 'skip').session;
        assert.deepEqual(end, runChronicleFieldAction(session, id, 'finish', 'archive').session);
        const saved = decodeChronicle(encodeChronicle(end));
        const after = getComicField(ctx, id, saved.comicFields[id]);
        assert.deepEqual(after.result, first);
        assert.deepEqual(after.team, field.team);
        const { comicFields, ...rest } = saved;
        assert.deepEqual(Object.keys(comicFields), [id]);
        assert.deepEqual(rest, initial);
        const html = renderComicReading(
          { context: saved.context, session: saved },
          { mediaId: ctx.mediaId, comicFieldId: id },
          String,
        );
        assert.match(html, /data-comic-origin="Adaptation"/);
      }
    }
    for (const order of watch?.commands || []) step('guard', order);
    if (state.watch?.interrupted) continue;
    const node = field.nodes[pos.get(currentNodeId) - 1];
    if (field.optional.nodeId === currentNodeId && !state.extra) step('optional');
    if (state.cleared === state.position) {
      for (const r of node.replies ?? [])
        if (!r.correct) assert.equal(actOnComicField(ctx, id, state, 'work', r.id).ok, false);
      step('work', node.replies?.find((r) => r.correct)?.id ?? node.id);
    }
    for (const i of [state.position - 1, state.position + 1]) {
      if (i < 0 || i >= route.path.length || i > state.cleared) continue;
      step('move', route.path[i]);
    }
  }
  const queue = [...settled];
  for (const id of queue)
    for (const parent of parents[id] ?? [])
      if (!settled.has(parent)) {
        queue.push(parent);
        settled.add(parent);
      }
  assert.equal(summaries.size, 4, id);
  assert.equal(settled.size, states.length, id);
  stats.states += states.length;
  stats.views += compass.size;
  stats.fields++;
}

test('LIB-QA-VISIBILITY et LIB-QA-NARRATIVE · toutes les positions des dix interventions ont une issue, une provenance et une légende lisible', (t) => {
  const stats = { fields: 0, states: 0, views: 0 };
  for (const ctx of contexts.values()) for (const { id } of listComicFields(ctx)) walk(getComicField(ctx, id), stats);
  assert.equal(stats.fields, 10);
  t.diagnostic(JSON.stringify(stats));
});

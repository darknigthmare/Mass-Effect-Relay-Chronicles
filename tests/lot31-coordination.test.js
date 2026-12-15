import assert from 'node:assert/strict';
import test from 'node:test';
import {
  chargeOrder,
  commitOrder,
  drillOrders,
  drillOutcome,
  drillsFor,
  loadDrill,
  localStudio,
  newDrill,
  signal,
  storeDrill,
  studioKey,
  studioCues,
  lockStudioEdit,
  tempos,
  validDrillProgress,
} from '../src/comic-atb.js';
import { drillRoster, studioDrill } from '../src/comic-atb-roster.js';
import { listMediaPeriods } from '../src/continuity.js';
import {
  chronicleStorageKey,
  createChronicle,
  decodeChronicle,
  encodeChronicle,
  getComicField,
  listComicBriefings,
  loadChronicle,
  normalizeChronicle,
  runChronicleComicAction,
  runChronicleFieldAction,
  saveChronicle,
  selectChronicleScenario,
  setChronicleParty,
} from '../src/chronicles.js';

// Independent expectations keyed by dossier, including reversed pairs and dossiers
// where the person named in the title is not a playable member of the exercise.
const cast = {
  'RED/red': {
    'red-1-choix-anterieurs': ['Liara'],
    'red-dossier-duo': ['Liara', 'Feron'],
    'red-3-organisation-des-acces': ['Liara', 'Feron'],
    'red-4-portee-du-dossier': ['Liara'],
    'red-approche-de-liaison': ['Liara', 'Feron'],
  },
  'EVO/evo-contact': { 'evo-1-hostilites': ['Jack Harper', 'Eva'] },
  'EVO/evo-aftermath': {
    'evo-2-apres-hostilites': ['Jack Harper', 'Eva'],
    'evo-3-patrimoine-palaven': ['Eva', 'Jack Harper'],
    'evo-4-role-artefact': ['Jack Harper', 'Eva'],
  },
  'INV/inv': {
    'inv-portee-omega': ['Aria', 'Garde locale'],
    'inv-4-raccord-omega': ['Aria', 'Garde locale'],
    'inv-briefing-commun': ['Aria', 'Appui temporaire'],
  },
  'HOM/hom-1-youth': { 'hom-vega-depot': ['James Vega'] },
  'HOM/hom-1-present': { 'hom-vega-guichet': ['James Vega'] },
  'HOM/hom-2-tali': { 'hom-tali-copie': ['Tali'] },
  'HOM/hom-3-past': { 'hom-garrus-souvenirs': ['Garrus'] },
  'HOM/hom-3-omega': { 'hom-garrus-perimetre': ['Garrus'] },
  'HOM/hom-4-liara': { 'hom-liara-inventaire': ['Liara'], 'hom-liara-archive-access': ['Liara', 'Quoyle'] },
  'FOU/fou-1': { 'fou-themis-releves': ['Rasa'] },
  'FOU/fou-2': { 'fou-wrex-contact': ['Rasa'] },
  'FOU/fou-3': { 'fou-ashley-temoignage': ['Ashley'] },
  'FOU/fou-4': { 'fou-kaidan-formation': ['Kaidan'] },
  'FOU/fou-5': { 'fou-duo-triage': ['Miranda', 'Jacob'] },
  'FOU/fou-6': { 'fou-releve-repli': ['Miranda', 'Jacob'] },
  'FOU/fou-7': { 'fou-jack-consentement': ['Jack'] },
  'FOU/fou-8': { 'fou-thane-fenetres': ['Thane'] },
  'FOU/fou-9': { 'fou-mordin-versions': ['Mordin'] },
  'FOU/fou-10': { 'fou-kasumi-provenance': ['Rasa', 'Kasumi'] },
  'FOU/fou-11': { 'fou-zaeed-journal-bord': ['Zaeed'] },
  'FOU/fou-12': { 'fou-thane-famille': ['Thane'] },
  'FOU/fou-13': { 'fou-rasa-transfert': ['Rasa'] },
  'INC/inc': { 'inc-journal-des-quais': ['Aria', 'Garde locale'] },
  'INQ/inq': { 'inq-recevoir-les-accusations': ['Bailey'], 'inq-contre-signature': ['Bailey'] },
  'CON/con': { 'con-registre-affectations': ['Vega'] },
  'HWB/hwb': { 'hwb-telemetrie-de-banc': ['Joker'] },
  'DIS/dis': {
    'dis-index-notices': ['Tiran'],
    'dis-repere-avant-voyage': ['Tiran', 'Luna Shanks'],
    'dis-verifier-numero': ['Tiran', 'Luna Shanks'],
    'dis-fiche-de-couverture': ['Tiran', 'Luna Shanks'],
  },
};
const red = { mediaId: 'RED', periodId: 'red' };
const [solo, duo, swap] = drillsFor(red);
const studio = localStudio();
const periods = listMediaPeriods().flatMap((work) =>
  work.periods.map(({ id }) => ({ mediaId: work.mediaId, periodId: id })),
);
const definitions = periods.flatMap((context) => drillsFor(context).map((def) => ({ def, context })));
const record = (state) => ({ [state.id]: storeDrill(state) });
const roundTrip = (state) => decodeChronicle(encodeChronicle(state));
function storage() {
  const entries = new Map();
  return { entries, getItem: (key) => entries.get(key) ?? null, setItem: (key, value) => entries.set(key, value) };
}

test('41 dossiers répartis sur 28 périodes exactes, sans équipe empruntée à un autre volume', () => {
  assert.equal(Object.keys(cast).length, 28);
  assert.equal(definitions.length, 41);
  assert.ok(Object.isFrozen(drillRoster));
  const ids = definitions.map(({ def }) => def.id);
  assert.deepEqual(ids.toSorted(), Object.keys(drillRoster).sort());
  assert.equal(new Set(ids).size, 41);
  for (const context of periods) {
    const key = context.mediaId + '/' + context.periodId;
    const options = drillsFor(context);
    assert.deepEqual(Object.fromEntries(options.map((d) => [d.id, d.crew.map((c) => c.name)])), cast[key] ?? {}, key);
    assert.deepEqual(
      options.map(({ id, title }) => ({ id, title })),
      listComicBriefings(context).map(({ id, title }) => ({ id, title })),
    );
  }
  for (const def of [...Object.values(drillRoster), studioDrill]) {
    assert.match(def.pattern, /^[012]{5}$/);
    assert.equal(new Set(def.lanes).size, 3);
    assert.equal(new Set(def.alerts).size, 3);
    assert.ok(def.goal.length > 0);
    for (const value of [def, def.lanes, def.alerts, def.crew, ...def.crew]) assert.ok(Object.isFrozen(value), def.id);
    for (const actor of def.crew) {
      assert.ok([0, 1, 2].includes(actor.kind));
      assert.ok(actor.skill.length > 0);
    }
  }
});

function queue(def, state, index, action) {
  const next = commitOrder(def, state, index, action);
  assert.ok(next, def.id + ' · ' + action);
  return next;
}
function play(def, state, index, action) {
  const next = queue(def, state, index, action);
  return chargeOrder(def, next, next.pending.duration);
}
const bestMove = (def, state) =>
  drillOrders(def, state)
    .filter((m) => m.enabled)
    .sort((a, b) => b.secured - a.secured || a.cost - b.cost || a.ticks - b.ticks)[0];

for (const { def, context } of [...definitions, { def: studio, context: null }]) {
  test(def.id + ' · cinq signaux, reprise en cours et bilan indépendant', () => {
    const initial = newDrill(def);
    assert.deepEqual(initial.positions, def.crew.length === 1 ? [1] : [0, 2]);
    const base = context && createChronicle(context);
    const disk = storage();
    let state = initial;
    for (const [index, limit] of [22, 18, 19, 17, 20].entries()) {
      assert.equal(drillOutcome(state), null);
      const pulse = signal(def, state);
      assert.equal(pulse.round, index);
      assert.equal(pulse.limit, limit);
      assert.equal(pulse.lane, Number(def.pattern[index]));
      assert.equal(pulse.alert, def.alerts[pulse.type]);
      const move = bestMove(def, state);
      assert.equal(move.secured, true);
      const intent = queue(def, state, move.index, move.action);
      const paused = chargeOrder(def, intent, move.duration - 1);
      assert.deepEqual(paused.history, state.history);
      assert.equal(paused.charge, move.duration - 1);
      assert.deepEqual(paused.positions, state.positions);
      assert.equal(paused.reserve, state.reserve);
      assert.deepEqual(drillOrders(def, paused), []);
      assert.equal(commitOrder(def, paused, move.index, move.action), null);
      const packet = storeDrill(paused);
      assert.deepEqual(packet.pending, { index: move.index, action: move.action });
      assert.deepEqual(loadDrill(def, JSON.parse(JSON.stringify(packet))), paused);
      if (context) {
        const recovered = roundTrip({ ...base, comicDrills: record(paused) });
        assert.deepEqual(loadDrill(def, recovered.comicDrills[def.id]), paused);
      }
      state = chargeOrder(def, paused, 1);
      assert.equal(state.success, index + 1);
      assert.equal(state.pending, null);
      assert.equal(state.charge, 0);
      assert.equal(new Set(state.positions).size, def.crew.length);
      assert.equal(state.positions[move.index], pulse.lane);
      assert.deepEqual(state, chargeOrder(def, intent, 1000), 'Un long délai doit valider un seul ordre.');
    }
    assert.equal(drillOutcome(state), 'perfect');
    assert.equal(signal(def, state), null);
    assert.deepEqual(drillOrders(def, state), []);
    assert.deepEqual(loadDrill(def, storeDrill(state)), state);
    assert.deepEqual(initial, newDrill(def));
    if (context) {
      const session = { ...base, comicDrills: record(state) };
      assert.ok(saveChronicle(disk, session).ok);
      const restored = loadChronicle(disk, context);
      assert.equal(restored.fresh, false);
      assert.deepEqual(restored.session, session);
      assert.deepEqual([...disk.entries.keys()], [chronicleStorageKey(context)]);
      assert.equal(Object.hasOwn(base, 'comicDrills'), false);
    }
  });
}

test('Partenaire déplacé, fatigue personnelle, réserve consommée et rétablie avec trois ticks d’avance', () => {
  const s = play(swap, newDrill(swap), 0, 'cover');
  assert.deepEqual(s.positions, [2, 0]);
  assert.equal(s.reserve, 0);
  const skills = drillOrders(swap, s).filter((m) => m.action === 'skill');
  assert.deepEqual(
    skills.map((m) => [m.fatigue, m.ticks, m.duration, m.gain, m.secured]),
    [
      [4, 25, 18, 0, false],
      [0, 15, 15, 1, true],
    ],
  );
  assert.equal(commitOrder(swap, s, 1, 'cover'), null);
  assert.equal(play(swap, s, 1, 'skill').reserve, 1);
  const late = play(swap, s, 0, 'skill');
  assert.equal(late.success, 1);
  assert.equal(late.reserve, 0);
  assert.deepEqual(late.positions, [0, 2]);
  const soloNext = play(solo, newDrill(solo), 0, 'skill');
  assert.equal(soloNext.history[0].affinity, true);
  assert.equal(soloNext.history[0].ticks, 13);
  assert.equal(drillOrders(solo, soloNext)[0].fatigue, 0);
  assert.equal(drillOrders(solo, soloNext)[0].ticks, 21);
});

test('Relève anticipée, plafond de réserve, bilan à quatre sur cinq et défaite anticipée', () => {
  let current = play(solo, newDrill(solo), 0, 'relay');
  assert.equal(current.success, 0);
  assert.equal(current.reserve, 3);
  assert.equal(current.positions[0], signal(solo, current).lane);
  const failed = play(solo, current, 0, 'relay');
  assert.equal(failed.reserve, 3);
  assert.equal(drillOutcome(failed), 'lost');
  assert.equal(failed.history.length, 2);
  assert.deepEqual(drillOrders(solo, failed), []);
  assert.equal(commitOrder(solo, failed, 0, 'skill'), null);
  assert.deepEqual(loadDrill(solo, storeDrill(failed)), failed);
  while (!current.ended) {
    if (current.history.length === 4) assert.equal(commitOrder(solo, current, 0, 'relay'), null);
    const m = bestMove(solo, current);
    current = play(solo, current, m.index, m.action);
    assert.ok(current.reserve <= 3);
  }
  assert.equal(current.success, 4);
  assert.equal(drillOutcome(current), 'won');
  assert.deepEqual(loadDrill(solo, storeDrill(current)), current);
});

test('Rythmes acceptés, pause sans tick et reprise au tick exact après sauvegarde', () => {
  assert.deepEqual(tempos, [0.5, 1, 1.5]);
  assert.ok(Object.isFrozen(tempos));
  const pending = queue(duo, newDrill(duo), 1, 'skill');
  for (const pace of tempos) {
    const snapshot = chargeOrder(duo, { ...pending, pace }, 5);
    for (const invalid of [0, -1, 0.5, Infinity, NaN, '1', true, null])
      assert.equal(chargeOrder(duo, snapshot, invalid), snapshot);
    const disk = storage();
    assert.ok(saveChronicle(disk, { ...createChronicle(red), comicDrills: record(snapshot) }).ok);
    const copy = loadDrill(duo, loadChronicle(disk, red).session.comicDrills[duo.id]);
    assert.deepEqual(copy, snapshot);
    assert.deepEqual(signal(duo, copy), signal(duo, pending));
    assert.equal(chargeOrder(duo, copy, copy.pending.duration - copy.charge - 1).success, 0);
    assert.equal(chargeOrder(duo, copy, copy.pending.duration - copy.charge).success, 1);
  }
  assert.equal(chargeOrder(solo, pending, 8), pending);
  assert.equal(commitOrder(solo, newDrill(duo), 0, 'skill'), null);
});

test('Import strict du journal compact, des délais et des possibilités réelles à chaque signal', () => {
  const selected = queue(solo, newDrill(solo), 0, 'skill');
  const valid = storeDrill(selected);
  const order = valid.pending;
  const cover = { index: 0, action: 'cover' };
  const relay = { index: 0, action: 'relay' };
  const end = storeDrill(play(solo, play(solo, newDrill(solo), 0, 'relay'), 0, 'relay'));
  const disk = storage(),
    session = { ...createChronicle(red), comicDrills: record(selected) };
  assert.ok(saveChronicle(disk, session).ok);
  const previous = disk.getItem(chronicleStorageKey(red));
  for (const raw of [
    null,
    [],
    {},
    { ...valid, id: duo.id },
    { ...valid, version: 2 },
    ...[0, -1, 0.75, 2, '1', false].map((pace) => ({ ...valid, pace })),
    ...[-1, 0.1, '1', selected.pending.duration, selected.pending.duration + 1].map((charge) => ({ ...valid, charge })),
    { ...valid, charge: 1, pending: null },
    { ...valid, success: 5 },
    { ...valid, ended: true },
    { ...valid, reserve: 3 },
    { ...valid, positions: [0] },
    { ...valid, pending: { ...order, duration: 1 } },
    { ...valid, pending: { ...order, secured: true } },
    { ...valid, pending: { index: '0', action: 'skill' } },
    { ...valid, pending: { index: 1, action: 'skill' } },
    { ...valid, pending: { index: 0, action: 'teleport' } },
    { ...valid, pending: { index: 0, action: 'constructor' } },
    { ...valid, orders: [cover, cover] },
    { ...valid, orders: [cover], pending: cover },
    { ...valid, orders: [{ ...order, gain: 3 }] },
    { ...valid, orders: [{ ...order, index: -1 }] },
    { ...valid, orders: [order, order, order, order, order, order] },
    { ...valid, orders: [order, order, order, order], pending: relay },
    { ...end, pending: order },
    { ...end, orders: [...end.orders, order] },
  ]) {
    assert.equal(loadDrill(solo, raw), null);
    const map = { [solo.id]: raw };
    assert.equal(validDrillProgress(red, map), false);
    const bad = { ...session, comicDrills: map };
    assert.equal(normalizeChronicle(bad), null);
    assert.equal(encodeChronicle(bad), null);
    const packet = JSON.parse(previous);
    packet.session.comicDrills = map;
    assert.equal(decodeChronicle(JSON.stringify(packet)), null);
    assert.equal(saveChronicle(disk, bad).ok, false);
    assert.equal(disk.getItem(chronicleStorageKey(red)), previous);
  }
});

test('Les accesseurs, prototypes étrangers et événements cachés sont rejetés sans lecture', () => {
  const current = play(solo, newDrill(solo), 0, 'skill');
  const good = storeDrill(current);
  let reads = 0;
  const getter = {
    enumerable: true,
    get() {
      reads++;
      return good.orders[0];
    },
  };
  const hidden = Object.defineProperty([good.orders[0]], 0, { enumerable: false });
  const trap = Object.defineProperty([], 0, getter);
  const action = Object.defineProperty({ ...good.orders[0] }, 'action', getter);
  const sparse = Array(1);
  const forged = Object.setPrototypeOf([...good.orders], Object.create(Array.prototype));
  const packets = [
    Object.defineProperty({ ...good }, 'orders', getter),
    Object.create(good),
    ...[hidden, trap, [action], sparse, forged, Object.assign([...good.orders], { extra: true })].map((orders) => ({
      ...good,
      orders,
    })),
  ];
  for (const raw of packets) assert.equal(loadDrill(solo, raw), null);
  for (const map of [
    ...packets.map((raw) => ({ [solo.id]: raw })),
    null,
    undefined,
    0,
    '',
    [],
    new Date(),
    Object.create(record(current)),
    Object.defineProperty({}, solo.id, getter),
    Object.defineProperty({}, solo.id, { value: good }),
    { [Symbol('unseen')]: good },
    JSON.parse('{"__proto__":{}}'),
  ]) {
    assert.equal(validDrillProgress(red, map), false);
    assert.equal(normalizeChronicle({ ...createChronicle(red), comicDrills: map }), null);
  }
  assert.equal(reads, 0);
  assert.equal(validDrillProgress(red, Object.assign(Object.create(null), record(current))), true);
});

test('Les clés et les périodes restent indépendantes, même pour deux dossiers de la même série', () => {
  const early = { mediaId: 'EVO', periodId: 'evo-contact' };
  const late = { mediaId: 'EVO', periodId: 'evo-aftermath' };
  const [first] = drillsFor(early),
    [other] = drillsFor(late);
  const earlier = record(play(first, newDrill(first), 1, 'skill'));
  const after = record(newDrill(other));
  const disk = storage();
  const session = { ...createChronicle(early), comicDrills: earlier };
  assert.equal(loadChronicle(disk, early).fresh, true);
  assert.ok(saveChronicle(disk, session).ok);
  assert.equal(loadChronicle(disk, late).fresh, true);
  assert.ok(saveChronicle(disk, { ...createChronicle(late), comicDrills: after }).ok);
  assert.deepEqual(loadChronicle(disk, early).session, session);
  assert.deepEqual(loadChronicle(disk, late).session.comicDrills, after);
  assert.equal(disk.entries.size, 2);
  assert.equal(saveChronicle(disk, { ...session, comicDrills: after }).ok, false);
  const bytes = encodeChronicle(session);
  disk.setItem(chronicleStorageKey(late), bytes);
  assert.equal(loadChronicle(disk, late).ok, false);
  assert.equal(disk.getItem(chronicleStorageKey(late)), bytes);
  for (const bad of [
    { ...early, galaxy: 'andromeda' },
    { ...early, additional: true },
    { mediaId: 'RED', periodId: 'evo-contact' },
    { mediaId: 'ME1', periodId: 'me1' },
    { mediaId: 'EVO', periodId: 'future' },
    null,
    undefined,
  ]) {
    assert.deepEqual(drillsFor(bad), []);
    assert.equal(validDrillProgress(bad, earlier), false);
  }
  assert.equal(validDrillProgress(red, { [solo.id]: storeDrill(newDrill(duo)) }), false);
  assert.equal(validDrillProgress(early, { ...earlier, ...after }), false);
  assert.equal(loadDrill(other, earlier[first.id]), null);
});

test('Le studio BLA garde son propre journal, sans contexte, clé de chronique ni transfert', () => {
  const bla = { mediaId: 'BLA', periodId: 'bla' };
  assert.equal(studio.id, 'bla-studio');
  assert.deepEqual(
    studio.crew.map((c) => c.name),
    ['Blasto', 'Cerulean Star'],
  );
  assert.equal(Object.hasOwn(drillRoster, studio.id), false);
  assert.equal(createChronicle(bla), null);
  assert.equal(chronicleStorageKey(bla), null);
  assert.deepEqual(drillsFor(bla), []);
  const disk = storage();
  const state = chargeOrder(studio, queue(studio, newDrill(studio), 1, 'skill'), 3);
  const bytes = JSON.stringify(storeDrill(state));
  disk.setItem(studioKey, bytes);
  assert.deepEqual(loadDrill(localStudio(), JSON.parse(disk.getItem(studioKey))), state);
  for (const context of periods) {
    assert.notEqual(chronicleStorageKey(context), studioKey);
    assert.equal(validDrillProgress(context, record(state)), false);
    assert.equal(encodeChronicle({ ...createChronicle(context), comicDrills: record(state) }), null);
  }
  assert.equal(loadDrill(studio, storeDrill(newDrill(duo))), null);
  assert.ok(saveChronicle(disk, { ...createChronicle(red), comicDrills: record(newDrill(duo)) }).ok);
  assert.equal(disk.getItem(studioKey), bytes);
});

test('Choix du scénario, changements de groupe et lectures conservent deux préparations distinctes', () => {
  const fresh = createChronicle(red);
  assert.equal(Object.hasOwn(roundTrip(fresh), 'comicDrills'), false);
  const pending = chargeOrder(duo, queue(duo, newDrill(duo), 1, 'skill'), 6);
  const retired = play(solo, play(solo, newDrill(solo), 0, 'relay'), 0, 'relay');
  const progress = { ...record(pending), ...record(retired) };
  const previous = { ...fresh, comicDrills: progress };
  const historic = structuredClone(previous);
  const method = runChronicleComicAction(previous, solo.id, 'method', 'trace');
  assert.ok(method.ok);
  const field = 'red-acces-local';
  const route = getComicField(red, field).routes[0].id;
  const active = runChronicleFieldAction(method.session, field, 'route', route);
  assert.ok(active.ok);
  const swapped = setChronicleParty(active.session, [...fresh.party].reverse());
  assert.ok(swapped.ok);
  assert.deepEqual(swapped.session.comicDrills, progress);
  const selected = selectChronicleScenario(swapped.session, fresh.scenarioId);
  assert.ok(selected.ok);
  assert.equal(selectChronicleScenario(swapped.session, 'outside').ok, false);
  const restored = roundTrip(selected.session);
  assert.deepEqual(restored.comicDrills, progress);
  assert.deepEqual(restored.comicProgress, active.session.comicProgress);
  assert.deepEqual(restored.comicFields, active.session.comicFields);
  assert.deepEqual(restored.cleared, fresh.cleared);
  assert.deepEqual(restored.discovered, fresh.discovered);
  assert.deepEqual(loadDrill(duo, restored.comicDrills[duo.id]), pending);
  assert.deepEqual(loadDrill(solo, restored.comicDrills[solo.id]), retired);
  restored.comicDrills[duo.id].charge = 0;
  selected.session.comicDrills[solo.id].orders.length = 0;
  assert.deepEqual(previous, historic);
});

test('Le raccord de montage exige une prise complète et reste unique à la réouverture', () => {
  const win = (def) => {
    let s = newDrill(def);
    while (!s.ended) {
      const m = drillOrders(def, s)
        .filter((m) => m.enabled)
        .sort((a, b) => b.secured - a.secured || a.cost - b.cost || a.ticks - b.ticks)[0];
      s = play(def, s, m.index, m.action);
    }
    return s;
  };
  const lost = play(studio, play(studio, newDrill(studio), 0, 'relay'), 1, 'relay');
  for (const [def, s] of [
    [studio, newDrill(studio)],
    [studio, lost],
    [duo, win(duo)],
    [studio, queue(studio, newDrill(studio), 0, 'skill')],
  ]) {
    assert.equal(lockStudioEdit(s, 'freeze'), null);
    assert.equal(loadDrill(def, { ...storeDrill(s), cut: 'freeze' }), null);
  }
  const ready = win(studio);
  const before = loadDrill(studio, storeDrill(ready));
  assert.deepEqual(before, ready);
  for (const cut of ['freeze', 'continuity']) {
    const done = lockStudioEdit(before, cut);
    assert.equal(done.cut, cut);
    const after = loadDrill(studio, JSON.parse(JSON.stringify(storeDrill(done))));
    assert.deepEqual(after, done);
    assert.deepEqual(studioCues(after), studioCues(before));
    assert.equal(lockStudioEdit(after, 'freeze'), null);
    assert.equal(lockStudioEdit(after, 'continuity'), null);
  }
  for (const cut of [null, 'constructor', '__proto__', [], true, 'unknown'])
    assert.equal(loadDrill(studio, { ...storeDrill(ready), cut }), null);
});

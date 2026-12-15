import test from 'node:test';
import assert from 'node:assert/strict';
import { campaignLinks } from './helpers/campaign-links.js';
import {
  newGame,
  decodeSave,
  encodeSave,
  travelCampaign,
  zoneEncounters,
  winEncounter,
  completeZone,
} from '../src/state.js';
import { createCampaignExport, decodeCampaignExport } from '../src/completion-persistence-campaign.js';
import {
  ASTEROID_ENGINES,
  applyAsteroidAction,
  asteroidAvailable,
  asteroidReport,
  coolantCircuit,
  normalizeAsteroidRescue,
} from '../src/asteroid-rescue.js';
import { renderAsteroidAccess, renderAsteroidReport, handleAsteroid } from '../src/asteroid-ui.js';

const base = campaignLinks().ship;
const ship = () => structuredClone(base);
const taps = { west: [2, 3, 8, 10], central: [0, 2, 4, 4, 5, 10, 11], east: [1, 3, 3, 3, 4, 7, 7, 9, 10] };
const turned = (s, id, tile) => assert.equal(applyAsteroidAction(s, `turn-${id}-${tile}`), true);
function start() {
  const s = ship();
  assert.ok(applyAsteroidAction(s, 'start'));
  return s;
}
function ready() {
  const s = start();
  for (const [id, moves] of Object.entries(taps)) for (const tile of moves) turned(s, id, tile);
  return s;
}
function finish(s) {
  assert.ok(travelCampaign(s, 'citadel-finale').ok);
  for (const id of zoneEncounters(s.zone)) assert.ok(winEncounter(s, id));
  assert.ok(completeZone(s, 'citadel-finale', 'save-council'));
  const { ok, record } = createCampaignExport(s);
  assert.ok(ok);
  assert.deepEqual(decodeCampaignExport(record), record);
  return record;
}

test('X57 · accès réservé au Normandy après la Citadelle et avant le dénouement ME1', () => {
  const s = ship();
  assert.equal(asteroidAvailable(s), true);
  assert.match(renderAsteroidAccess(s), /Astéroïde X57/);
  assert.equal(renderAsteroidReport(s), '');
  assert.equal(asteroidReport(s), null);
  assert.equal(Object.hasOwn(decodeSave(encodeSave(s)), 'asteroidRescue'), false);
  for (const context of [
    newGame({ name: 'Sans ordre' }),
    { ...s, completed: [] },
    { ...s, ending: true },
    { ...s, flags: {} },
    { ...s, zone: 'feros' },
    { ...s, mediaId: 'ME2' },
    { ...s, periodId: 'me3' },
    { ...s, context: { periodId: 'me2' } },
  ]) {
    assert.equal(renderAsteroidAccess(context), '');
    assert.equal(applyAsteroidAction(context, 'start'), false);
    assert.equal(Object.hasOwn(context, 'asteroidRescue'), false);
  }
  const record = finish(s);
  assert.equal(Object.hasOwn(record, 'asteroidReport'), false);
  assert.equal(decodeCampaignExport({ ...record, asteroidReport: asteroidReport(ready()) }), null);
});

test('X57 · un raccourci direct ou un rebouclage de ligne ne dessert pas douze cases', () => {
  const bypass = coolantCircuit('central', 'aaaaaaaaaaaa');
  assert.deepEqual(bypass.live, [0, 1, 2, 3]);
  assert.equal(bypass.solved, false);
  const wrapped = coolantCircuit('west', 'aaaaaaaaaaaa');
  assert.deepEqual(wrapped.live, [0, 1, 2, 3]);
  assert.equal(wrapped.solved, false);
  const s = start();
  for (const action of [
    'start',
    'rescue',
    'chase',
    'custody',
    'turn-west-12',
    'turn-east--1',
    'turn-west-01',
    'turn-south-2',
    null,
  ]) {
    assert.equal(applyAsteroidAction(s, action), false);
  }
  for (let n = 0; n < 4; n++) turned(s, 'west', 3);
  assert.deepEqual(s.asteroidRescue, start().asteroidRescue);
});

test('X57 · trois circuits indépendants, six ordres et reprise après chaque rotation', () => {
  for (const first of ASTEROID_ENGINES)
    for (const second of ASTEROID_ENGINES) {
      if (first === second) continue;
      const order = [first, second, ASTEROID_ENGINES.find((id) => ![first, second].includes(id))];
      let s = start();
      for (const [n, id] of order.entries()) {
        for (const tile of taps[id]) {
          assert.equal(asteroidReport(s).orbitSafe, false);
          assert.equal(applyAsteroidAction(s, 'chase'), false);
          turned(s, id, tile);
          const previous = s.asteroidRescue;
          s = decodeSave(encodeSave(s));
          assert.deepEqual(s.asteroidRescue, previous);
        }
        const c = coolantCircuit(id, s.asteroidRescue[id]);
        assert.equal(c.solved, true);
        assert.equal(new Set(c.live).size, 12);
        assert.equal(c.live.at(-1), c.exit);
        assert.equal(asteroidReport(s).disabled.length, n + 1);
        assert.equal(applyAsteroidAction(s, 'turn-' + id + '-0'), false);
      }
      const r = asteroidReport(s);
      assert.equal(r.orbitSafe, true);
      assert.equal(r.stage, 'evacuation');
      assert.deepEqual(r.hostages, { total: 3, rescued: 0, dead: 0, pending: 3 });
      assert.equal(applyAsteroidAction(s, 'dead'), false);
    }
});

test('X57 · une progression présente invalide interdit l’import, y compris les issues contradictoires', () => {
  const s = ready();
  const valid = s.asteroidRescue;
  const envelope = { format: 'relay-chronicles', version: 1, state: s };
  const solved = valid.west;
  for (const bad of [
    null,
    [],
    {},
    { ...valid, version: 2 },
    { ...valid, dead: 0 },
    { ...valid, east: valid.east.slice(1) },
    { ...valid, west: '6' + solved.slice(1) },
    { ...valid, west: 'x' + solved.slice(1) },
    { ...valid, priority: 'chase', outcome: 'escaped' },
    { ...valid, priority: 'rescue', outcome: null },
    { ...valid, priority: 'rescue', outcome: 'dead' },
    { ...valid, outcome: 'custody' },
    { ...valid, priority: 'none' },
    { ...start().asteroidRescue, priority: 'rescue', outcome: 'escaped' },
  ]) {
    assert.equal(normalizeAsteroidRescue(bad, s), null);
    assert.equal(decodeSave({ ...envelope, state: { ...s, asteroidRescue: bad } }), null);
  }
  assert.equal(normalizeAsteroidRescue(valid, { ...s, completed: [] }), null);
  assert.equal(normalizeAsteroidRescue(valid, { ...s, context: { mediaId: 'ME3' } }), null);
  for (const value of [
    Object.assign(Object.create({ foreign: true }), valid),
    Object.defineProperty({ ...valid }, 'east', { enumerable: false }),
    {
      ...valid,
      get west() {
        throw Error('lecture interdite');
      },
    },
  ])
    assert.equal(normalizeAsteroidRescue(value, s), null);
  assert.deepEqual(s.asteroidRescue, valid);
});

test('X57 · proposition annulable, aucun ordre hors écran, sauvegarde et journal une fois par validation', () => {
  const s = ready();
  const ui = { screen: 'galaxy' };
  const logs = [],
    warnings = [];
  let saves = 0;
  const dispatch = (action) =>
    handleAsteroid(s, ui, action, {
      openScreen: (name) => (ui.screen = name),
      renderScreen() {},
      autosave() {
        saves++;
        return saves > 1;
      },
      addLog: (_s, title) => logs.push(title),
      toast: (message) => warnings.push(message),
    });
  dispatch('select-rescue');
  dispatch('open');
  assert.equal(ui.screen, 'asteroid');
  dispatch('commit-rescue');
  dispatch('select-rescue');
  dispatch('commit-chase');
  dispatch('cancel');
  dispatch('commit-rescue');
  dispatch('select-chase');
  dispatch('back');
  assert.equal(ui.screen, 'galaxy');
  dispatch('open');
  dispatch('commit-chase');
  assert.equal(saves, 0);
  assert.deepEqual(s.asteroidRescue, ready().asteroidRescue);
  dispatch('select-chase');
  dispatch('commit-chase');
  assert.equal(warnings.length, 1);
  assert.match(warnings[0], /Sauvegarde/);
  assert.equal(asteroidReport(s).stage, 'detention');
  dispatch('select-custody');
  dispatch('cancel');
  dispatch('commit-custody');
  dispatch('select-abandoned');
  dispatch('commit-abandoned');
  dispatch('commit-abandoned');
  assert.equal(asteroidReport(s).outcome, 'abandoned');
  assert.equal(saves, 2);
  assert.equal(logs.length, 2);
});

test('X57 · une mission interrompue en fin de campagne garde ses incertitudes', () => {
  for (const [s, stage] of [
    [start(), 'cooling'],
    [ready(), 'evacuation'],
    [ready(), 'detention'],
  ]) {
    if (stage === 'detention') assert.ok(applyAsteroidAction(s, 'chase'));
    const record = finish(s);
    assert.equal(record.asteroidReport.stage, stage);
    assert.equal(record.asteroidReport.hostages.pending, stage === 'detention' ? 0 : 3);
    assert.equal(record.asteroidReport.outcome, null);
    assert.equal(record.asteroidReport.balakStatus, stage === 'detention' ? 'intercepted' : 'unknown');
    assert.match(renderAsteroidReport(s), /inachevée/);
    assert.equal(asteroidAvailable(s), false);
  }
});

for (const [outcome, status, title] of [
  ['escaped', 'at-large', 'Balak en fuite'],
  ['custody', 'in-custody', 'Balak détenu'],
  ['abandoned', 'unconfirmed', 'Sort de Balak inconnu'],
  ['dead', 'excluded', 'Mort de Balak confirmée'],
])
  test('X57 · ' + title + ' dans le journal, la sauvegarde et le bilan vérifié', () => {
    const rescued = outcome === 'escaped';
    let s = ready();
    assert.ok(applyAsteroidAction(s, rescued ? 'rescue' : 'chase'));
    if (!rescued) {
      s = decodeSave(encodeSave(s));
      assert.equal(asteroidReport(s).balakStatus, 'intercepted');
      for (const action of ['start', 'rescue', 'chase', 'escaped']) assert.equal(applyAsteroidAction(s, action), false);
      assert.ok(applyAsteroidAction(s, outcome));
    }
    const r = asteroidReport(s);
    assert.equal(r.outcome, outcome);
    assert.equal(r.stage, 'complete');
    assert.equal(r.balakStatus, status);
    assert.deepEqual(r.hostages, { total: 3, rescued: rescued ? 3 : 0, dead: rescued ? 0 : 3, pending: 0 });
    assert.ok(renderAsteroidReport(s).includes(title));
    for (const action of ['start', 'turn-west-0', 'rescue', 'chase', 'custody', 'dead', 'abandoned'])
      assert.equal(applyAsteroidAction(s, action), false);
    const independent = structuredClone(s);
    delete independent.asteroidRescue;
    assert.deepEqual(independent, base);
    const restored = decodeSave(encodeSave(s));
    assert.deepEqual(asteroidReport(restored), r);
    const record = finish(restored);
    assert.deepEqual(record.asteroidReport, r);
    assert.equal(record.continuationImplemented, false);
    record.asteroidReport.hostages.rescued = 1;
    assert.equal(decodeCampaignExport(record), null);
    record.asteroidReport = { ...r, balakStatus: 'unknown' };
    assert.equal(decodeCampaignExport(record), null);
  });

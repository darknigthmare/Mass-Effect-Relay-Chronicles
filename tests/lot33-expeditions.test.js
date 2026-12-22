import test from 'node:test';
import assert from 'node:assert/strict';
import {
  recordExpedition,
  decodeSave,
  encodeSave,
  newGame,
  travelCampaign,
  winEncounter,
  zoneEncounters,
  saveTo,
  SAVE_KEY,
} from '../src/state.js';
import { dispatchFixture } from './helpers/ship-dispatch.js';
import { campaignLinks, point } from './helpers/campaign-links.js';
import { listResolveNoveriaPOIs, transitionResolveNoveria } from '../src/resolve-noveria.js';
import { startConvoy, stepConvoy, convoySnapshot } from '../src/convoy-route.js';
import { expeditionAt, expeditionFinished } from '../src/expeditions.js';
import { siegeView } from '../src/citadel-siege.js';

const roundTrip = (s) => decodeSave(encodeSave(s));
const station = 'citadel-finale';
const beginning = (zone) => zone + ':encounter-1';
function fixture(zone, permit = true) {
  const s =
    zone === station
      ? campaignLinks().conduit
      : dispatchFixture({ survivor: zone === 'ilos' ? 'ashley' : null, pending: zone === 'ilos' ? null : 'noveria' });
  assert.ok(travelCampaign(s, zone).ok);
  if (zone === 'noveria' && permit) {
    for (const [key, choice] of [
      ['anoleis', 'request'],
      ['lorik', 'accept'],
      ['evidence', 'retrieve'],
      ['lorik', 'give-evidence'],
    ]) {
      const id = 'resolve:noveria:' + key;
      s.position = point(listResolveNoveriaPOIs(s).find((p) => p.id === id));
      const result = transitionResolveNoveria(s, id, choice);
      assert.ok(result.ok);
      s.resolveNoveria = result.progress;
    }
  }
  return s;
}

function markers(zone) {
  let s = startConvoy(zone);
  const points = [convoySnapshot(s)];
  for (let i = 0; i < 240 && s.status === 'driving'; i++) {
    const next = stepConvoy(s, { throttle: true, assist: true, boost: true }, 0.25);
    if (s.checkpoint !== next.checkpoint) points.push(convoySnapshot(next));
    s = next;
  }
  assert.equal(s.status, 'arrived');
  assert.equal(points.length, 3);
  return points;
}

const journalIndependent = ({ expeditions, logs, ...other }) => other;
for (const zone of ['noveria', 'ilos']) {
  test(zone + ' · reprise à la balise, pas de victoire anticipée ni de transfert de gains', () => {
    const initial = fixture(zone);
    let s = structuredClone(initial);
    const id = beginning(zone);
    const [origin, mid, end] = markers(zone);
    assert.equal(expeditionAt(s, id), zone);
    for (const other of zoneEncounters(zone).slice(1)) assert.equal(expeditionAt(s, other), null);
    assert.equal(recordExpedition(s, zone, end), false);
    assert.deepEqual(s, initial);
    assert.ok(recordExpedition(s, zone, origin));
    assert.ok(recordExpedition(s, zone, mid));
    assert.ok(recordExpedition(s, zone, mid));
    assert.equal(winEncounter(s, id), false);
    assert.equal(expeditionAt(s, id), zone);
    assert.equal(recordExpedition(s, zone, origin), false);
    const stored = structuredClone(s);
    assert.equal(recordExpedition(s, zone, { ...end, branches: ['right', 'right'] }), false);
    assert.equal(recordExpedition(s, zone, { ...mid, hull: 20 }), false);
    assert.deepEqual(s, stored);
    assert.ok(travelCampaign(s, 'normandy').ok);
    assert.equal(recordExpedition(s, zone, end), false);
    s = roundTrip(s);
    assert.ok(travelCampaign(s, zone).ok);
    const resume = startConvoy(zone, s.expeditions[zone]);
    assert.equal(resume.shield, 100);
    assert.equal(resume.hull, mid.hull);
    const before = structuredClone(s);
    assert.ok(recordExpedition(s, zone, end));
    assert.ok(expeditionFinished(zone, s.expeditions[zone]));
    assert.equal(expeditionAt(s, id), null);
    assert.deepEqual(journalIndependent(s), journalIndependent(before));
    assert.equal(s.logs.length, Math.min(100, before.logs.length + 1));
    assert.match(s.logs[0].text, zone === 'ilos' ? /Vigil/ : /Pic 15/);
    const once = roundTrip(s);
    assert.ok(recordExpedition(s, zone, end));
    assert.deepEqual(s, once);
    assert.ok(winEncounter(s, id));
    assert.equal(recordExpedition(s, zone, end), false);
    assert.ok(roundTrip(s));
  });
  test(zone + ' · aucun point de reprise ne répare la coque ou ne change de voie rétroactivement', () => {
    const s = fixture(zone);
    const [, mid, end] = markers(zone);
    const damaged = { ...mid, hull: 30 };
    assert.ok(recordExpedition(s, zone, damaged));
    damaged.branches[0] = 'right';
    assert.equal(recordExpedition(s, zone, { ...end, hull: 40 }), false);
    assert.ok(recordExpedition(s, zone, { ...end, hull: 30 }));
    assert.equal(roundTrip(s).expeditions[zone].hull, 30);
  });
}

test('Novéria · un laissez-passer et une visite sont nécessaires pour enregistrer un passage', () => {
  const s = fixture('noveria', false),
    [origin, mid] = markers('noveria');
  const original = structuredClone(s);
  assert.equal(recordExpedition(s, 'noveria', origin), false);
  assert.deepEqual(s, original);
  assert.equal(roundTrip({ ...s, expeditions: { noveria: mid } }), null);
  assert.equal(roundTrip({ ...newGame(), expeditions: { noveria: origin } }), null);
});
test('Ancienne partie · les combats déjà résolus gardent leurs reçus et ne recréent pas de trajet', () => {
  const legacy = roundTrip(dispatchFixture({ pending: null }));
  assert.ok(legacy.cleared.includes(beginning('noveria')));
  assert.equal(legacy.expeditions, undefined);
  assert.equal(expeditionAt({ ...legacy, zone: 'noveria' }, beginning('noveria')), null);
  const [, mid] = markers('noveria');
  assert.equal(roundTrip({ ...legacy, expeditions: { noveria: mid } }), null);
  assert.equal(roundTrip({ ...legacy, expeditions: { ilos: markers('ilos')[0] } }), null);
});
test('Citadelle · trois décisions, une seule entrée de journal et maintien du choix politique à venir', () => {
  let s = fixture(station);
  const original = structuredClone(s);
  const orders = ['escort', 'arc', 'rescue'];
  for (let i = 1; i <= 3; i++) {
    const snapshot = { version: 1, orders: orders.slice(0, i) };
    assert.equal(expeditionAt(s, beginning(station)), station);
    assert.ok(recordExpedition(s, station, snapshot));
    s = roundTrip(s);
    assert.deepEqual(s.expeditions[station], snapshot);
    assert.equal(recordExpedition(s, station, { version: 1, orders: ['relay'] }), false);
    assert.deepEqual(journalIndependent(s), journalIndependent(original));
    if (i !== 3) assert.equal(winEncounter(s, beginning(station)), false);
  }
  assert.equal(expeditionAt(s, beginning(station)), null);
  assert.ok(recordExpedition(s, station, { version: 1, orders }));
  assert.equal(s.logs.length, Math.min(100, original.logs.length + 1));
  const report = siegeView({ version: 1, orders });
  assert.ok(s.logs[0].text.includes(String(report.saved)));
  assert.equal(s.logs[0].text.includes('undefined'), false);
  assert.ok(winEncounter(s, beginning(station)));
  assert.ok(roundTrip(s));
});

test('Import · refus des enveloppes invalides, propriétés actives et bilans fabriqués sans écraser la dernière sauvegarde', () => {
  const s = fixture('ilos'),
    [origin, mid] = markers('ilos');
  const disk = new Map();
  const storage = { setItem: (key, value) => disk.set(key, value) };
  assert.ok(saveTo(storage, s));
  const stable = disk.get(SAVE_KEY);
  assert.ok(stable);
  let calls = 0;
  const active = Object.defineProperty({}, 'ilos', {
    enumerable: true,
    get() {
      calls++;
      return origin;
    },
  });
  const invalid = [
    null,
    {},
    true,
    [],
    active,
    { ilos: { ...mid, shield: 100 } },
    { ilos: { ...origin, branches: ['left'] } },
    { ilos: { ...mid, zone: 'noveria' } },
    { ilos: { ...origin, checkpoint: 3 } },
    { other: origin },
    { [station]: { version: 1, orders: ['arc'] } },
  ];
  for (const expeditions of invalid) {
    const input = { ...s, expeditions };
    assert.equal(decodeSave({ format: 'relay-chronicles', version: 1, state: input }), null);
    if (expeditions !== active) assert.equal(saveTo(storage, input), false);
    assert.equal(disk.get(SAVE_KEY), stable);
  }
  assert.equal(calls, 0);
});

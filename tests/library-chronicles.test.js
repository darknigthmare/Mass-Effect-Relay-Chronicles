import test from 'node:test';
import assert from 'node:assert/strict';
import { getComicLibraryIndex, getComicLibraryTarget } from '../src/comic-library.js';
import { getUniverseRecord } from '../src/universe-data.js';
import { renderChronicleBattle, renderUniverseScreen } from '../src/universe-ui.js';
import {
  createChronicle, listChronicleScenarios, getChronicleRoster, setChronicleParty,
  startChronicleBattle, finishChronicleBattle, readChroniclePage, getChronicleReading,
  encodeChronicle, decodeChronicle, saveChronicle, loadChronicle,
} from '../src/chronicles.js';
import { chronicleTempo, setChronicleTempo, tickChronicle } from '../src/chronicle-tempo.js';
import { getActions, getTargetAvailability, performAction, setBattleMode, summarizeBattle } from '../src/combat.js';

const red = getComicLibraryTarget('RED:1');
const duo = ['RED-ACT-LIARA', 'RED-ACT-FERON'];
const exercise = 'red-liara-feron';
const story = 'red-recherche';
function sessionAtPage() {
  const result = readChroniclePage(createChronicle(red), story, 1);
  assert.ok(result.ok, result.reason);
  assert.equal(result.reading.index, 1);
  return result.session;
}
const ordered = (markup, attribute) => [...markup.matchAll(new RegExp(attribute + '="([^"]+)"', 'g'))].map(match => match[1]);
const display = (session, battle, selectedActorId, selectedActionId = 'shoot', paused = false) =>
  renderChronicleBattle({
    session, context: session.context, battle, selectedActorId, selectedActionId, paused,
    actions: getActions(battle, selectedActorId),
  }, {});

test('LIB délègue ses 34 unités à leur propriétaire. Seuls les quatre numéros RED ouvrent le même essai', () => {
  const index = getComicLibraryIndex();
  const owners = index.volumes.flatMap(v => v.works);
  assert.equal(index.unitCount, 34);
  assert.equal(createChronicle({ mediaId: 'LIB', periodId: 'lib' }), null);
  const openings = [];
  for (const owner of owners) {
    for (const unit of owner.units) {
      const target = getComicLibraryTarget(unit.id);
      assert.equal(target.mediaId, owner.id);
      if (unit.periods.length !== 1) assert.equal(target.periodId, '');
      for (const period of unit.periods) {
        const context = { mediaId: target.mediaId, periodId: period.id };
        const scenarios = listChronicleScenarios(context);
        if (scenarios.length) {
          assert.deepEqual(target, red);
          assert.deepEqual(scenarios.map(s => s.id), [exercise]);
          openings.push(unit.id);
        } else {
          assert.equal(createChronicle(context, exercise), null);
          assert.equal(startChronicleBattle(createChronicle(context)).ok, false);
        }
      }
    }
  }
  assert.deepEqual(openings, ['RED:1', 'RED:2', 'RED:3', 'RED:4']);
  assert.equal(createChronicle(getComicLibraryTarget('DIS'), exercise), null);
});

test('LIB-SYS-GROUP conserve les emplacements choisis et refuse les recrues étrangères après reprise', () => {
  const initial = sessionAtPage();
  assert.deepEqual(initial.party, duo);
  const data = new Map();
  const storage = { getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value) };
  for (const order of [duo, [...duo].reverse(), [duo[0]], [duo[1]]]) {
    const selected = setChronicleParty(initial, order);
    assert.ok(selected.ok, selected.reason);
    assert.ok(saveChronicle(storage, selected.session).ok);
    const restored = loadChronicle(storage, getComicLibraryTarget('RED:4'));
    assert.equal(restored.fresh, false);
    assert.deepEqual(restored.session, selected.session);
    const session = restored.session;
    const roster = getChronicleRoster(session);
    assert.deepEqual(roster.map(actor => actor.id), duo);
    const html = renderUniverseScreen({
      session, context: session.context, roster, scenarios: listChronicleScenarios(session.context),
    }, { tab: 'session' });
    assert.deepEqual(ordered(html, 'data-chronicle-actor'), order);
    const battle = startChronicleBattle(session).battle;
    assert.deepEqual(battle.actors.filter(a => a.team === 'party').map(a => a.id), order);
    assert.deepEqual(ordered(display(session, battle, order[0]), 'data-chronicle-unit').slice(0, order.length), order);
  }
  assert.equal(data.size, 1);
  assert.ok(loadChronicle(storage, getComicLibraryTarget('INV:1')).fresh);
  for (const actor of ['ME3-CHR-LIARA', 'DIS-ACT-TIRAN', 'LIB-ACT-LIARA', duo[0]]) {
    assert.equal(setChronicleParty(initial, [duo[0], actor]).ok, false);
    const packet = JSON.parse(encodeChronicle(initial));
    packet.session.party[1] = actor;
    assert.equal(decodeChronicle(JSON.stringify(packet)), null);
  }
});

test('LIB-DOMAIN-ALLY_MOVES réutilise les commandes ATB de RED/red sans capacité ni acteur importé', () => {
  const session = sessionAtPage();
  const original = startChronicleBattle(session).battle;
  const restored = startChronicleBattle(decodeChronicle(encodeChronicle(session))).battle;
  assert.equal(JSON.stringify(original), JSON.stringify(restored));
  const other = getComicLibraryTarget('INV:1');
  assert.equal(renderChronicleBattle({ session, battle: restored, context: other }, {}), '');
  assert.equal(getChronicleRoster(createChronicle(other)).length, 0);
  for (const actor of restored.actors.filter(a => a.team === 'party')) {
    assert.equal(actor.mediaId, 'RED');
    assert.equal(getUniverseRecord(actor.catalogId).catalogWorkId, 'RED');
    assert.deepEqual(actor.powerCatalogIds, []);
    const actions = getActions(restored, actor.id);
    assert.deepEqual(actions, getActions(original, actor.id));
    assert.deepEqual(actions.map(a => a.id), ['shoot', 'burst', 'cover', 'reposition', 'medigel', 'signature']);
    const markup = display(session, restored, actor.id);
    for (const action of actions) assert.ok(markup.includes(action.label), action.id);
  }
});

test('LIB-SYS-ATB montre la préparation, le choix de cible et la pause sans requérir de son', () => {
  const session = sessionAtPage();
  const { battle } = startChronicleBattle(session);
  for (let i = 0; i < 500 && !battle.waiting; i++) tickChronicle(battle, 1 / 30);
  assert.equal(battle.waiting, true);
  const actor = battle.actors.find(a => a.team === 'party' && a.atb === 100);
  const target = battle.actors.find(a => a.team === 'enemy');
  const order = { actorId: actor.id, actionId: 'shoot', targetId: target.id };
  const before = JSON.stringify(battle);
  const markup = display(session, battle, actor.id);
  for (const cue of ['En attente d’ordres', 'Jauge ATB', 'chronicle-mode', 'chronicle-tempo', 'chronicle-pause',
    'Validez une cible', target.name, 'role="log"']) assert.ok(markup.includes(cue), cue);
  assert.ok(getTargetAvailability(battle, order).ok);
  assert.match(display(session, battle, actor.id, 'burst'), /data-id="burst" aria-pressed="true"/);
  const paused = display(session, battle, actor.id, 'shoot', true);
  assert.match(paused, /Escarmouche en pause/);
  assert.match(paused, /data-do="chronicle-target"[^>]*disabled/);
  tickChronicle(battle, 2);
  assert.equal(JSON.stringify(battle), before);
  assert.ok(performAction(battle, order).ok);
  assert.equal(performAction(battle, order).ok, false);
  assert.equal(actor.atb, 0);
});

function play(session, mode, tempo) {
  const { battle } = startChronicleBattle(session);
  assert.equal(chronicleTempo(battle), 1);
  assert.ok(setBattleMode(battle, mode));
  assert.ok(setChronicleTempo(battle, String(tempo)));
  assert.equal(chronicleTempo(battle), tempo);
  const markup = display(session, battle, session.party[0]);
  assert.ok(markup.includes('<option value="' + tempo + '" selected>'));
  assert.ok(markup.includes('<option value="' + mode + '" selected>'));
  for (const invalid of [0, -1, 2, 0.75, NaN, '1.5x', null, false]) assert.equal(setChronicleTempo(battle, invalid), false);
  assert.equal(chronicleTempo(battle), tempo);
  tickChronicle(battle, 1 / 30);
  assert.ok(Math.abs(battle.elapsed - tempo / 30) < 1e-8);
  for (let step = 0; step < 4000 && !battle.winner; step++) {
    tickChronicle(battle, 1 / 30);
    for (const actorId of session.party) {
      const target = battle.actors.find(a => a.team === 'enemy' && a.hp > 0);
      if (!target || !getActions(battle, actorId).some(a => a.id === 'shoot' && a.available)) continue;
      assert.ok(performAction(battle, { actorId, actionId: 'shoot', targetId: target.id }).ok);
    }
  }
  assert.equal(battle.winner, 'party');
  assert.equal(setChronicleTempo(battle, 1), false);
  assert.match(display(session, battle, session.party[0]), /Victoire/);
  const result = finishChronicleBattle(session, battle);
  assert.ok(result.ok && result.won);
  assert.equal(finishChronicleBattle(session, battle).ok, false);
  assert.deepEqual(result.session, { ...session, cleared: [exercise] });
  assert.deepEqual(getChronicleReading(result.session, story), getChronicleReading(session, story));
  const next = readChroniclePage(result.session, story, 2);
  assert.ok(next.ok, next.reason);
  assert.equal(next.reading.index, 2);
  assert.deepEqual(next.reading, readChroniclePage(session, story, 2).reading);
  return summarizeBattle(battle);
}

for (const mode of ['wait', 'active']) {
  test('LIB-SYS-ATB · ' + mode + ' · trois vitesses, même raccord documentaire et aucune récompense de campagne', () => {
    const session = sessionAtPage();
    for (const tempo of [0.5, 1, 1.5]) {
      const result = play(session, mode, tempo);
      assert.deepEqual(play(session, mode, tempo), result);
      assert.ok(Math.abs(result.elapsed - 30) < 1e-6);
    }
    assert.deepEqual(session, sessionAtPage());
  });
}

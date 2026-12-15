import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addLog, canStartEncounter, winEncounter, completeZone, newGame } from '../src/state.js';
import { actorFor, enemiesFor } from '../src/game-data.js';
import { createBattle, getActions, performAction, tickBattle } from '../src/combat.js';
import {
  getEncounterDialogue,
  resolveEncounterDialogue,
  applyEncounterDialogue,
  showBeneziaDebrief,
} from '../src/mission-dialogues.js';
import {
  createLaboratory,
  normalizeLaboratory,
  laboratoryPending,
  laboratoryObjective,
  laboratoryPOIs,
  investigateLaboratory,
  openLaboratory,
  confrontationReady,
  confrontationWon,
  renderConfrontationJournal,
} from '../src/mission-confrontations.js';
import { LAB, BENEZIA, SAREN, laboratoryFixture, sarenFixture, reload, advanceLab } from './helpers/lot31-mission.js';

function ready() {
  const door = advanceLab(laboratoryFixture(), 'security', 'escort');
  return advanceLab(advanceLab(door, 'staff', 'records'), 'decision', 'sheltered');
}
function choose(state, id, key) {
  const response = resolveEncounterDialogue(state, id, key);
  assert.ok(response);
  const restored = reload({ ...state, missionDialogues: response.progress });
  assert.ok(restored);
  assert.equal(getEncounterDialogue(restored, id), null);
  return restored;
}
// The player issues ordinary, range-checked orders. Damage, reinforcements,
// the winner and all phase transitions belong exclusively to the engine.
function duel(state, id) {
  const enemies = enemiesFor(state.zone, 2, state);
  applyEncounterDialogue(state, id, enemies);
  const game = createBattle({
    party: state.party.map((id) => actorFor(id, state)),
    enemies,
    difficulty: state.difficulty,
    mode: 'wait',
    tactical: true,
    bossPhases: true,
    seed: state.cleared.length + 2183,
    medigel: state.medigel,
  });
  assert.ok(!confrontationWon(state, id, game));
  const phases = new Set();
  const shield = game.actors.find((actor) => actor.boss).shield;
  for (let tick = 0; tick < 800 && !game.winner; tick++) {
    if (game.bossPhases) phases.add(game.bossPhases.phaseIndex);
    for (const actor of game.actors.filter((a) => a.team === 'party' && a.hp > 0)) {
      const candidates = game.actors.filter((a) => a.team === 'enemy' && a.hp > 0 && !a.bossPhaseRetired);
      const target = candidates.find((a) => !a.boss) || candidates[0];
      if (!target) break;
      const available = getActions(game, actor.id).filter((a) => a.available);
      for (const actionId of ['overload', 'signature', 'burst', 'warp', 'shoot', 'throw', 'advance', 'cover']) {
        if (!available.some((a) => a.id === actionId)) continue;
        const targetId = ['advance', 'cover'].includes(actionId) ? actor.id : target.id;
        if (performAction(game, { actorId: actor.id, actionId, targetId }).ok) break;
      }
    }
    tickBattle(game, 0.5);
  }
  assert.equal(game.winner, 'party');
  assert.ok(game.actionCount > 0);
  assert.ok(confrontationWon(state, id, game));
  return { game, phases: [...phases], shield };
}

test('QST-investigation-des-laboratoires · huit parcours, trois sauvegardes et un seul accès par enquête', () => {
  const start = laboratoryFixture();
  assert.ok(laboratoryPending(start));
  assert.match(laboratoryObjective(start), /sécurité/);
  assert.equal(winEncounter(start, BENEZIA), false);
  for (const security of ['escort', 'clearance']) {
    const atDoor = advanceLab(start, 'security', security);
    assert.equal(atDoor.laboratory.quarantine, 'held');
    assert.equal(advanceFailed(atDoor, 'security', security), true);
    assert.equal(canStartEncounter(atDoor, BENEZIA).ok, false);
    assert.match(laboratoryObjective(atDoor), /personnel/);
    for (const testimony of ['witness', 'records']) {
      const staff = advanceLab(atDoor, 'staff', testimony);
      assert.equal(staff.laboratory.testimony, testimony);
      assert.equal(canStartEncounter(staff, BENEZIA).ok, false);
      for (const quarantine of ['relocated', 'sheltered']) {
        const state = advanceLab(staff, 'decision', quarantine);
        assert.deepEqual(state.laboratory, { version: 1, security, testimony, quarantine });
        assert.deepEqual(laboratoryPOIs(state), []);
        assert.equal(canStartEncounter(state, BENEZIA).ok, true);
        assert.equal(confrontationReady(state, BENEZIA), false);
        assert.equal(winEncounter(state, BENEZIA), false);
        assert.ok(advanceFailed(state, 'decision', quarantine));
        assert.match(renderConfrontationJournal(state), new RegExp('data-lab-quarantine="' + quarantine + '"'));
        for (const key of ['xp', 'credits', 'inventory', 'paragon', 'renegade', 'medigel'])
          assert.deepEqual(state[key], start[key]);
      }
    }
  }
});
const advanceFailed = (state, step, reply) => !investigateLaboratory(state, LAB, step, reply).ok;

test('QST-investigation-des-laboratoires · accès local, contexte et dossiers incomplets rejetés sans réécriture', () => {
  const start = laboratoryFixture();
  for (const patch of [
    { zone: 'normandy' },
    { position: { x: 0, z: 0 } },
    { position: { x: NaN, z: 0 } },
    { mediaId: 'ME2' },
    { periodId: 'me3' },
    { context: { mediaId: 'ME1', periodId: 'me3' } },
    { cleared: [] },
    { missionProgress: {} },
  ]) {
    assert.ok(advanceFailed({ ...start, ...patch }, 'security', 'escort'));
  }
  assert.ok(advanceFailed(start, 'staff', 'witness'));
  assert.ok(advanceFailed(start, 'security', '__proto__'));
  const initial = createLaboratory();
  for (const raw of [
    true,
    null,
    {},
    [],
    { ...initial, version: 2 },
    { ...initial, unknown: 0 },
    { ...initial, security: 'undocumented' },
    { ...initial, testimony: 'witness' },
    { ...initial, quarantine: 'relocated' },
    { ...initial, security: 'escort', quarantine: 'sheltered' },
  ]) {
    assert.equal(reload({ ...start, laboratory: raw }), null);
  }
  assert.equal(reload({ ...newGame(), laboratory: ready().laboratory }), null);
  let calls = 0;
  const accessor = Object.defineProperty(initial, 'security', {
    get() {
      calls++;
      return 'escort';
    },
  });
  assert.equal(normalizeLaboratory(accessor, start), null);
  assert.equal(calls, 0);
  const missing = structuredClone(start);
  delete missing.laboratory;
  assert.deepEqual(reload(missing).laboratory, createLaboratory());
  const old = choose(ready(), BENEZIA, 'influence');
  delete old.laboratory;
  const archived = reload(old);
  assert.equal(archived.laboratory.security, 'undocumented');
  assert.deepEqual(laboratoryPOIs(archived), []);
  assert.ok(confrontationReady(archived, BENEZIA));
  assert.match(renderConfrontationJournal(archived), /Ancienne enquête/);
  assert.equal(reload({ ...archived, laboratory: createLaboratory() }), null);
});

test('QST-investigation-des-laboratoires · un départ et un ancien bouton ne répètent aucune transition', () => {
  const state = laboratoryFixture();
  let current,
    closed = 0;
  const saves = [];
  const handlers = {
    speak: (speaker, text, choices, portrait, context) => {
      current = { speaker, text, choices, ...context };
    },
    closeScreen: () => closed++,
    refreshResolve: () => saves.push(reload(state)),
    addLog,
    getPosition: () => state.position,
    toast: (message) => assert.fail(message),
  };
  const click = (key) => current.choices.find((c) => c.replyId === key).run();
  assert.ok(openLaboratory(state, LAB, handlers));
  const first = current.choices[0];
  click('escort');
  first.run();
  click('leave');
  assert.equal(saves.length, 1);
  assert.equal(closed, 1);
  assert.ok(openLaboratory(state, LAB, handlers));
  assert.equal(current.topicId, 'staff');
  click('records');
  assert.match(current.text, /contamination/);
  click('relocated');
  assert.equal(current.topicId, 'complete');
  assert.equal(saves.length, 3);
  assert.equal(openLaboratory(state, LAB, handlers), false);
});

test('QST-confrontation-benezia · les trois vagues précèdent la phase directe et la transmission survit à la victoire', () => {
  const state = choose(ready(), BENEZIA, 'records');
  assert.ok(confrontationReady(state, BENEZIA));
  assert.doesNotMatch(renderConfrontationJournal(state), /relais Mu/);
  let screen;
  const handlers = {
    speak: (speaker, text, choices, portrait, context) => {
      screen = { text, choices, ...context };
    },
    closeScreen: () => {},
  };
  assert.equal(showBeneziaDebrief(state, BENEZIA, handlers), false);
  const { game, phases } = duel(state, BENEZIA);
  assert.deepEqual(phases, [0, 1, 2, 3]);
  assert.equal(confrontationWon(state, BENEZIA, { ...game, bossPhases: { ...game.bossPhases, phaseIndex: 2 } }), false);
  assert.equal(confrontationWon(state, BENEZIA, { ...game, winner: 'enemy' }), false);
  assert.ok(winEncounter(state, BENEZIA));
  assert.equal(confrontationWon(state, BENEZIA, game), false);
  assert.equal(winEncounter(state, BENEZIA), false);
  const saved = reload(state);
  assert.ok(showBeneziaDebrief(saved, BENEZIA, handlers));
  assert.match(screen.text, /coordonnées du relais Mu/);
  screen.choices.find((c) => c.replyId === 'relay').run();
  assert.equal(screen.topicId, 'relay');
  assert.equal(saved.choices.noveria, undefined);
  assert.ok(completeZone(saved, 'noveria', 'release'));
  assert.match(renderConfrontationJournal(reload(saved)), /relais Mu/);
});

test('QST-derniere-confrontation · persuasion ou refus, victoire réelle, reprise du bilan et choix indépendant de la flotte', () => {
  const start = sarenFixture();
  assert.equal(confrontationReady(start, SAREN), false);
  for (const reply of ['appeal', 'refused', 'pressure']) {
    const state = choose(reply === 'pressure' ? { ...start, renegade: 40 } : start, SAREN, reply);
    assert.ok(confrontationReady(state, SAREN));
    const { game, shield } = duel(state, SAREN);
    assert.equal(shield, reply === 'refused' ? 180 : 90);
    assert.equal(confrontationWon(start, SAREN, game), false);
    assert.equal(confrontationWon(state, SAREN, { ...game, actors: [] }), false);
    assert.equal(confrontationWon(state, BENEZIA, game), false);
    assert.ok(winEncounter(state, SAREN));
    assert.equal(winEncounter(state, SAREN), false);
    assert.equal(confrontationReady(state, SAREN), false);
    const won = reload(state);
    assert.match(renderConfrontationJournal(won), /Saren est vaincu/);
    assert.equal(won.ending, false);
    assert.ok(completeZone(won, 'citadel-finale', reply === 'refused' ? 'focus-sovereign' : 'save-council'));
    assert.ok(reload(won).ending);
  }
});

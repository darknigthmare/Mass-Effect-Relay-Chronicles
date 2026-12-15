// Run the same deterministic campaign checks as the native suite. No browser
// hooks, synthesized results, HP writes or battle state in the imported saves.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { encounterFixture, encounterIds } from '../tests/helpers/lot34-encounters.js';
import { createDressedWorld } from '../tests/helpers/completion-world-fixture.js';
import { CHAPTERS, ENCOUNTERS, ENEMIES, actorFor, enemiesFor } from '../src/game-data.js';
import { createBattle, getActions, performAction, tickBattle } from '../src/combat.js';
import { ferosProgressLabel } from '../src/advance-feros.js';
import { applyEncounterDialogue } from '../src/mission-dialogues.js';
import { confrontationWon } from '../src/mission-confrontations.js';
import { canStartEncounter, decodeSave, encodeSave, encounterIndex, winEncounter } from '../src/state.js';
import { directEncounter, advanceDirection } from '../src/encounter-direction.js';

const catalog = JSON.parse(readFileSync(new URL('../docs/content-catalog.json', import.meta.url), 'utf8')).entries;
export const encounterRecords = catalog.filter((row) => row.id.startsWith('ENC-'));
export const encounterId = (poi) => 'ENC-' + poi.split(':')[0] + '-' + (encounterIndex(poi) + 1);

function start(world, state, poi) {
  const zone = state.zone,
    index = encounterIndex(poi.id);
  const enemies = enemiesFor(zone, index, state);
  if (zone === 'feros') for (const enemy of enemies) enemy.name = ferosProgressLabel(enemy.name, state.advanceFeros);
  applyEncounterDialogue(state, poi.id, enemies);
  const arena = world.getCombatArena();
  const battle = createBattle({
    tactical: true,
    bossPhases: true,
    tacticalCoverAvailable: (query) => world.getTacticalCoverState(query, arena),
    tacticalPositionAllowed: (p) => world._walkable(arena.x + p.x, arena.z + p.z),
    party: state.party.map((id) => actorFor(id, state)),
    enemies,
    difficulty: state.difficulty,
    mode: state.mode,
    seed: state.cleared.length + 2183,
    medigel: state.medigel,
  });
  assert.ok(directEncounter(battle, poi, CHAPTERS[zone], state.settings.reducedMotion));
  assert.equal(battle.encounterId, poi.id);
  assert.equal(battle.staging.phase, 'entry');
  const profiles = ENCOUNTERS[zone][index];
  const actors = battle.actors.filter((a) => a.team === 'enemy');
  assert.deepEqual(
    actors.map((a) => a.id),
    profiles.map((id, i) => id + '-' + i),
  );
  assert.deepEqual(
    actors.map((a) => a.sprite),
    profiles.map((id) => ENEMIES[id].sprite),
  );
  assert.deepEqual(
    battle.actors.filter((a) => a.team === 'party').map((a) => a.id),
    state.party,
  );
  world.setBattle(battle);
  world.setMode('combat');
  world.update(0.05, { render: false });
  assert.equal(world.battleActors.size, battle.actors.length);
  assert.ok(world.actors.every((a) => !a.group.visible));
  assert.equal(world.interact(), null);
  advanceDirection(battle, battle.staging.duration);
  assert.equal(battle.staging.phase, 'active');
  assert.equal(battle.elapsed, 0);
  return battle;
}

// Leave each reinforcement enough time to act. Otherwise several waves can
// disappear before their first ATB charge, especially in the Thorian fight.
function order(battle) {
  if (
    battle.actors.some(
      (a) =>
        a.bossPhaseRole === 'reinforcement' &&
        a.hp > 0 &&
        !battle.events.some((e) => e.type === 'damage' && e.actorId === a.id),
    )
  )
    return;
  for (const actor of battle.actors.filter((a) => a.team === 'party' && a.hp > 0 && a.atb >= 99.999)) {
    const targets = battle.actors.filter((a) => a.team === 'enemy' && a.hp > 0 && !a.bossPhaseRetired);
    const target = targets.find((a) => !a.boss) || targets[0];
    if (!target) return;
    const actions = getActions(battle, actor.id).filter((a) => a.available);
    for (const actionId of ['overload', 'signature', 'burst', 'warp', 'shoot', 'throw', 'advance', 'cover']) {
      if (!actions.some((a) => a.id === actionId)) continue;
      const targetId = ['advance', 'cover'].includes(actionId) ? actor.id : target.id;
      if (performAction(battle, { actorId: actor.id, actionId, targetId }).ok) return;
    }
  }
}

function run(world, battle, expected) {
  let cursor = 0;
  const staged = new Set();
  for (let tick = 0; tick < 1200 && !battle.winner; tick++) {
    if (expected === 'party') order(battle);
    tickBattle(battle, 0.5);
    advanceDirection(battle, 0.5);
    if (battle.events.length === cursor) continue;
    // Sample the real scene graph at event boundaries. Pixel rendering and
    // continuous timing are exercised by the separate Chromium scenario.
    for (const event of battle.events.slice(cursor)) {
      if (event.type === 'action' || event.type === 'damage') world.playEvent(event);
    }
    cursor = battle.events.length;
    world.setBattle(battle);
    world.update(0.05, { render: false });
    for (const [id, actor] of world.battleActors) {
      assert.ok(actor.group.position.toArray().every(Number.isFinite), id);
      if (actor.group.visible && !actor.state.bossPhaseRetired) staged.add(id);
    }
  }
  assert.equal(battle.winner, expected);
  const phase = expected === 'party' ? 'victory' : 'defeat';
  assert.equal(battle.staging.phase, phase);
  assert.ok(advanceDirection(battle, battle.staging.duration));
  world.update(0.05, { render: false });
  assert.ok(battle.actors.filter((a) => a.team !== expected).every((a) => a.hp === 0));
  assert.deepEqual(
    battle.actors.filter((a) => !staged.has(a.id)).map((a) => a.id),
    [],
    battle.encounterId + ' ' + phase,
  );
  const length = battle.events.length;
  tickBattle(battle, 2);
  assert.equal(battle.events.length, length);
  assert.deepEqual(
    battle.events.filter((e) => e.type === 'victory').map((e) => e.winner),
    [expected],
  );
  const enemies = battle.actors.filter((a) => a.team === 'enemy');
  const enemyIds = enemies.map((a) => a.id);
  const orders = battle.events.filter((e) => e.type === 'action' && enemyIds.includes(e.actorId));
  const hits = battle.events.filter((e) => e.type === 'damage' && enemyIds.includes(e.actorId) && e.amount > 0);
  assert.ok(hits.every((e) => battle.actors.some((a) => a.id === e.targetId && a.team === 'party')));
  const passive = enemies.filter((a) => a.bossPhaseRole === 'node');
  assert.ok(!orders.some((e) => passive.some((a) => a.id === e.actorId)));
  if (expected === 'enemy') {
    assert.equal(orders.length, battle.actionCount);
    for (const actor of enemies.filter((a) => !a.bossPassive))
      assert.ok(
        orders.some((e) => e.actorId === actor.id),
        actor.id,
      );
    assert.ok(hits.length > 0);
  } else {
    assert.ok(orders.length < battle.actionCount);
    for (const reinforcement of enemies.filter((a) => a.bossPhaseRole === 'reinforcement')) {
      assert.ok(hits.some((event) => event.actorId === reinforcement.id));
    }
  }
  return {
    winner: battle.winner,
    seconds: Number(battle.elapsed.toFixed(2)),
    actions: battle.actionCount,
    enemyOrders: orders.length,
    enemyHits: hits.length,
    enemyActions: Object.fromEntries(
      [...new Set(orders.map((e) => e.actorId))].map((id) => [
        id,
        [...new Set(orders.filter((e) => e.actorId === id).map((e) => e.actionId))],
      ]),
    ),
    phases: battle.events.filter((e) => e.type === 'bossPhase').map((e) => e.phaseIndex),
    sceneActors: staged.size,
    result: phase,
  };
}

function explore(world, state) {
  world.setBattle(null);
  world.setStoryContext({ ...state, visitedZones: state.story.visitedZones });
  world.setParty(state.party);
  world.setCleared(state.cleared);
  world.setMode('explore');
  world.update(0.05, { render: false });
  assert.equal(world.mode, 'explore');
  assert.equal(world.battleActors.size, 0);
  assert.equal(world.battleArena, null);
  assert.equal(world.effects.length, 0);
  assert.ok(!world.encounterStage);
  assert.deepEqual(world.getPosition(), state.position);
  assert.deepEqual(
    world.actors.filter((a) => a.group.visible).map((a) => a.id),
    state.party,
  );
}

export function reviewEncounter(poi, options) {
  const state = encounterFixture(poi, options);
  const id = encounterId(poi),
    profiles = ENCOUNTERS[state.zone][encounterIndex(poi)];
  const record = encounterRecords.find((e) => e.id === id);
  assert.equal(record.category, 'main_quests');
  assert.equal(record.gameKey, 'ENCOUNTERS.' + state.zone + '[' + encounterIndex(poi) + ']');
  assert.ok(record.description.includes(' : ' + profiles.join(', ') + '.'), record.description);
  const { world } = createDressedWorld(state.zone, true, state);
  // Restore native nearest-POI selection shadowed by the renderer test double.
  delete world.getNearby;
  world.setPosition(state.position);
  assert.equal(world.interact()?.id, poi);
  const checkpoint = encodeSave(state);
  const loss = start(world, state, world.getNearby());
  const initialShield = loss.actors.find((a) => a.team === 'enemy' && a.boss)?.shield;
  const defeat = run(world, loss, 'enemy');
  if (poi === 'noveria:boss' || poi === 'citadel-finale:boss') assert.equal(confrontationWon(state, poi, loss), false);
  const retry = decodeSave(checkpoint);
  assert.deepEqual(state, retry);
  assert.ok(canStartEncounter(retry, poi).ok);
  explore(world, retry);
  assert.equal(world.interact()?.id, poi);
  const game = start(world, retry, world.getNearby());
  const startShield = game.actors.find((a) => a.team === 'enemy' && a.boss)?.shield;
  assert.equal(startShield, initialShield);
  const victory = run(world, game, 'party');
  assert.ok(confrontationWon(retry, poi, game));
  if (poi === 'feros:boss' || poi === 'noveria:boss') {
    const thorian = poi === 'feros:boss';
    assert.deepEqual(victory.phases, thorian ? [0, 1, 2, 3, 4, 5, 6] : [0, 1, 2, 3]);
    const { reinforcementIds, nodeIds } = game.bossPhases;
    assert.equal(reinforcementIds.length, 3);
    assert.equal(nodeIds.length, thorian ? 6 : 0);
    for (const ids of [reinforcementIds, nodeIds]) {
      const actors = game.actors.filter((a) => ids.includes(a.id));
      assert.equal(actors.length, ids.length);
      const template = ids === nodeIds ? game.bossPhases.bossTemplate : game.bossPhases.supportTemplate;
      if (ids.length)
        for (const key of ['maxHp', 'maxShield'])
          assert.ok(Math.abs(actors.reduce((sum, a) => sum + a[key], 0) - template[key]) < 1e-8);
    }
  } else assert.deepEqual(victory.phases, []);
  assert.deepEqual(retry, state);
  retry.medigel = game.medigel;
  assert.ok(winEncounter(retry, poi));
  explore(world, retry);
  assert.notEqual(world.interact()?.id, poi);
  const saved = decodeSave(encodeSave(retry));
  assert.ok(saved);
  assert.deepEqual(saved.cleared, [...state.cleared, poi]);
  assert.equal(saved.xp - state.xp, 65);
  assert.equal(saved.credits - state.credits, 85);
  for (const field of ['inventory', 'choices', 'missionDialogues', 'advanceFeros', 'expeditions', 'completed'])
    assert.deepEqual(saved[field], state[field], field);
  if (poi === 'eden-prime:encounter-1') {
    assert.deepEqual(saved.lost, ['jenkins']);
    assert.deepEqual(saved.party, ['shepard', 'kaidan', 'ashley']);
  } else {
    assert.deepEqual(saved.lost, state.lost);
    assert.deepEqual(saved.party, state.party);
  }
  const once = structuredClone(saved);
  assert.equal(canStartEncounter(saved, poi).ok, false);
  assert.equal(winEncounter(saved, poi), false);
  assert.deepEqual(saved, once);
  return {
    id,
    poi,
    passed: true,
    profiles,
    party: state.party,
    startShield,
    defeat,
    victory,
    exploration: world.mode === 'explore',
    saved: true,
    uniqueReward: { xp: saved.xp - state.xp, credits: saved.credits - state.credits },
  };
}

export function encounterReport(checks) {
  assert.equal(checks.length, 21);
  assert.deepEqual(
    checks.map((check) => check.poi),
    encounterIds,
  );
  assert.ok(checks.every((check) => check.passed && check.id === encounterId(check.poi)));
  return {
    baseCommit: 'e6208ffd6c5c42d5301edf3d5d7a5508d1c8109e',
    passed: true,
    scope:
      'Campagne en mode actif et difficulté normale sur sauvegardes préparées. Combats et géométrie natifs, graphiques sans soumission GPU. Défaite en laissant agir l’IA, reprise du point de contrôle puis victoire par ordres ordinaires.',
    checks,
  };
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const checks = encounterIds.map((id) => reviewEncounter(id));
  console.log(JSON.stringify(encounterReport(checks), null, 2));
}

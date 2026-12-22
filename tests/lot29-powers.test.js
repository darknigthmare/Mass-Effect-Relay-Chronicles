import test from 'node:test';
import assert from 'node:assert/strict';
import { BIOTIC_TRIALS, hasBioticTrial } from '../src/chronicle-biotic-trials.js';
import { UNIVERSE_POWER_MAPPINGS } from '../src/universe-powers.js';
import { CHRONICLE_SCENARIOS, getUniverseBuild, getUniversePowerUsage, listUniverseBuilds, universeActorFor } from '../src/universe-actors.js';
import { createChronicle, decodeChronicle, encodeChronicle, selectChronicleScenario, setChronicleBuild, setChronicleParty, startChronicleBattle } from '../src/chronicles.js';
import { getActions, getTargetAvailability, performAction, setBattleMode, tickBattle } from '../src/combat.js';
import { chroniclePositionsEnabled, getChroniclePositionState, planChronicleCharge } from '../src/continuation-chronicles-positions.js';
import { signatureATBTime, signatureTargetable } from '../src/completion-chronicles-powers.js';
import { chronicleCombatStatus, renderChronicleBattle } from '../src/universe-ui.js';

const context = mediaId => ({ mediaId, periodId: mediaId.toLowerCase() });
const workshop = mediaId => mediaId.toLowerCase() + '-equipment-workshop';
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-7, `${a} != ${b}`);
const actorFor = mediaId => mediaId === 'MEA' ? 'MEA-CHR-RYDER' : mediaId + '-CHR-SHEPARD';
const prepared = (mediaId, buildId) => {
  const actorId = actorFor(mediaId), scene = workshop(mediaId);
  const solo = setChronicleParty(createChronicle(context(mediaId), scene), [actorId]);
  assert.equal(solo.ok, true);
  const selected = setChronicleBuild(solo.session, actorId, buildId);
  assert.equal(selected.ok, true, selected.reason);
  const { battle } = startChronicleBattle(selected.session);
  const [actor, mechanical, organic] = battle.actors;
  tickBattle(battle, 5);
  assert.equal(battle.waiting, true);
  return { session: selected.session, battle, actor, mechanical, organic };
};
const order = ({ actor }, actionId, target = actor) => ({ actorId: actor.id, actionId, targetId: target?.id });
const action = ({ battle, actor }, actionId) => getActions(battle, actor.id).find(item => item.id === actionId);
function cast(fixture, actionId, target) {
  const result = performAction(fixture.battle, order(fixture, actionId, target));
  assert.equal(result.ok, true, result.reason);
  assert.equal(fixture.actor.atb, 0);
  return result.events;
}
function reject(fixture, actionId, target, reason) {
  const { battle } = fixture, request = order(fixture, actionId, target), before = JSON.stringify(battle);
  const rng = battle._rng;
  battle._rng = () => assert.fail('Unexpected random draw on a refused order');
  try {
    const preview = getTargetAvailability(battle, request);
    const result = performAction(battle, request);
    assert.equal(preview.ok, false);
    assert.equal(result.ok, false);
    assert.match(result.reason, reason);
    assert.equal(preview.reason, result.reason);
    assert.deepEqual(result.events, []);
    assert.equal(JSON.stringify(battle), before);
  } finally { battle._rng = rng; }
}
function exposed(mediaId) {
  const exercise = BIOTIC_TRIALS.find(trial => trial.mediaId === mediaId);
  const fixture = prepared(mediaId, exercise.id);
  const { battle, mechanical, organic } = fixture;
  reject(fixture, exercise.actionId, organic, /boucliers/);
  cast(fixture, 'shockwave', organic);
  tickBattle(battle, 5);
  assert.equal(mechanical.shield, 0);
  assert.equal(organic.shield, 0);
  assert.equal(action(fixture, exercise.actionId).available, true);
  return fixture;
}

test('only the two fact-backed biotic loans join the reachable power registry', () => {
  const usage = getUniversePowerUsage();
  const unbound = UNIVERSE_POWER_MAPPINGS.filter(item => !usage.some(row => row.catalogId === item.catalogId));
  assert.deepEqual(unbound.map(item => item.catalogId), ['ME3-POW-AMMO-WARP']);
  assert.equal(usage.length, 75);
  for (const trial of BIOTIC_TRIALS) {
    const row = usage.find(item => item.catalogId === trial.catalogId);
    assert.deepEqual(row.actorIds, [trial.actorId]);
    assert.deepEqual(row.buildIds, [trial.id]);
    assert.deepEqual(row.scenarioIds, [trial.scenarioId]);
    const base = universeActorFor(trial.actorId, context(trial.mediaId), 'default', trial.scenarioId);
    const actor = universeActorFor(trial.actorId, context(trial.mediaId), trial.id, trial.scenarioId);
    for (const key of ['attack', 'defense', 'speed', 'hp', 'shield']) assert.equal(actor[key], base[key]);
    assert.deepEqual(actor.powers, ['shockwave', trial.actionId]);
    assert.deepEqual(base.powers, []);
    assert.ok(actor.powerProvenance.every(item => item.requirement === 'workshop-trial' && item.sourceIds.length && item.mediaId === trial.mediaId));
    assert.equal(hasBioticTrial(actor, trial.actionId), true);
    assert.equal(getUniverseBuild(trial.actorId, context(trial.mediaId), trial.id), null);
    for (const scene of CHRONICLE_SCENARIOS) for (const actorId of scene.actorIds) {
      const eligible = scene.id === trial.scenarioId && actorId === trial.actorId;
      assert.equal(!!getUniverseBuild(actorId, scene.context, trial.id, scene.id), eligible);
      assert.equal(listUniverseBuilds(actorId, scene.context, scene.id).some(build => build.id === trial.id), eligible);
    }
  }
});

for (const trial of BIOTIC_TRIALS) {
  test(trial.catalogId + ' stays isolated across imports, switches, forged identities and fresh battles', () => {
    const { actor, session, battle, organic } = exposed(trial.mediaId);
    const encoded = encodeChronicle(session);
    assert.deepEqual(decodeChronicle(encoded), session);
    for (const patch of [
      { catalogId: 'ME1-CHR-SHEPARD' }, { mediaId: 'ME1' }, { buildId: 'default' }, { biotic: false },
      { powerCatalogIds: [] }, { powerProvenance: [] }, { bioticTrial: null },
      { bioticTrial: { ...actor.bioticTrial, scenarioId: 'foreign' } },
      { bioticTrial: { ...actor.bioticTrial, periodId: 'me3-prologue' } },
    ]) {
      const forged = { ...actor, ...patch };
      assert.equal(hasBioticTrial(forged, trial.actionId), false);
      assert.equal(getActions({ ...battle, actors: [forged, ...battle.actors.slice(1)] }, forged.id).some(item => item.id === trial.actionId), false);
    }
    cast({ actor, battle }, trial.actionId, organic);
    assert.equal(encodeChronicle(session), encoded);
    const fresh = startChronicleBattle(decodeChronicle(encoded)).battle;
    assert.ok(fresh.actors.every(item => !Object.keys(item.statuses).length && !Object.keys(item.cooldowns).length));
    assert.equal(fresh.chroniclePositions?.singularity, undefined);
    const cleared = setChronicleBuild(session, trial.actorId, 'default').session;
    const ordinary = startChronicleBattle(cleared).battle;
    assert.equal(ordinary.actors[0].powers.includes(trial.actionId), false);
    if (trial.mediaId === 'MEA') assert.equal(chroniclePositionsEnabled(ordinary), false);
    const other = CHRONICLE_SCENARIOS.find(scene => scene.id !== session.scenarioId && scene.context.mediaId === trial.mediaId
      && scene.context.periodId === trial.periodId && scene.actorIds.includes(trial.actorId));
    assert.ok(other);
    const changed = selectChronicleScenario(session, other.id).session;
    assert.equal(changed.builds[trial.actorId], 'default');
    const forged = JSON.parse(encoded);
    forged.session.scenarioId = other.id;
    assert.equal(decodeChronicle(JSON.stringify(forged)), null);
  });

  test(trial.catalogId + ' rejects shields, barriers, fortification, stasis and resistant targets before the order', () => {
    const fixture = exposed(trial.mediaId), { organic, actor, battle } = fixture;
    for (const [patch, reason] of [
      [{ shield: 1 }, /bouclier/], [{ statuses: { barrier: 2 } }, /barrière/],
      [{ statuses: { fortification: 1 }, fortificationShield: 10 }, /bouclier/],
      [{ statuses: { stasis: 3 } }, /stase/], [{ controlImmune: true }, /résiste/],
      [{ controlResistance: .9999 }, /résiste/],
    ]) {
      const before = { ...organic };
      Object.assign(organic, patch);
      reject(fixture, trial.actionId, organic, reason);
      Object.assign(organic, before, { controlImmune: false });
    }
    actor.statuses.damped = 1;
    reject(fixture, trial.actionId, organic, /Atténuation/);
  });
}

test('ME3-POW-DOMINATE interrupts the converted target, excludes it from hostile orders, and restores allegiance once', () => {
  const fixture = exposed('ME3'), { actor, mechanical, organic, battle } = fixture;
  reject(fixture, 'dominate', mechanical, /organique/);
  organic.controlResistance = .25;
  organic.channel = { actionId: 'test-channel', targetId: actor.id };
  const events = cast(fixture, 'dominate', organic);
  assert.equal(events.some(item => item.type === 'channelEnd'), true);
  assert.equal(organic.channel, null);
  assert.equal(organic.team, 'enemy', 'victory membership is stable');
  assert.equal(organic.dominationCamp, 'party');
  assert.equal(organic.statuses.dominated, 6);
  assert.equal(actor.cooldowns.dominate, 15);
  assert.match(chronicleCombatStatus(organic).join(' '), /Domination.*6 s/);
  actor.atb = 100;
  delete actor.cooldowns.shockwave;
  reject(fixture, 'shockwave', organic, /à vos côtés/);
  const preview = getTargetAvailability(battle, order(fixture, 'shockwave', mechanical));
  assert.deepEqual(preview.targetIds, [mechanical.id]);
  const hp = organic.hp;
  cast(fixture, 'shockwave', mechanical);
  assert.equal(organic.hp, hp);
  tickBattle(battle, 5);
  assert.ok(battle.events.some(item => item.type === 'action' && item.actorId === organic.id && item.targetId === mechanical.id));
  reject(fixture, 'dominate', organic, /Recharge/);
  cast(fixture, 'cover');
  tickBattle(battle, 1);
  assert.equal(organic.statuses.dominated, undefined);
  assert.equal(organic.dominationCamp, undefined);
  assert.equal(battle.events.filter(item => item.type === 'dominationEnd').length, 1);
  assert.deepEqual(chronicleCombatStatus(organic), []);
});

test('MEA-POW-SINGULARITY selects a fixed bounded area, freezes both clocks and clears the final marker', () => {
  const fixture = exposed('MEA'), { battle, actor, organic, mechanical, session } = fixture;
  assert.equal(planChronicleCharge(battle, actor, organic).ok, false);
  assert.equal(action(fixture, 'singularity').atbCost, 100);
  const request = order(fixture, 'singularity', organic);
  const preview = getTargetAvailability(battle, request);
  assert.deepEqual(preview.targetIds, [organic.id, mechanical.id]);
  close(preview.distance, 7.6);
  assert.equal(preview.range, 9);
  assert.equal(preview.radius, 3);
  const beforeAtb = organic.atb;
  mechanical.controlResistance = .5;
  organic.channel = { actionId: 'test-channel', targetId: actor.id };
  const events = cast(fixture, 'singularity', organic);
  assert.equal(organic.channel, null);
  assert.equal(organic.statuses.singularity, 3);
  assert.equal(mechanical.statuses.singularity, 1.5);
  assert.equal(actor.cooldowns.singularity, 16);
  const field = getChroniclePositionState(battle).singularity;
  assert.deepEqual(field.center, preview.center);
  field.center.x = 42;
  battle.chroniclePositions.positions[organic.id].x += .5;
  assert.deepEqual(getChroniclePositionState(battle).singularity.center, preview.center);
  assert.deepEqual(events.find(item => item.type === 'singularityField').targetIds, preview.targetIds);
  const html = renderChronicleBattle({ session, context: session.context, battle, actions: getActions(battle, actor.id), selectedActorId: actor.id }, {});
  assert.match(html, /ellipse data-chronicle-singularity/);
  assert.match(html, /rayon 3 unités ATB/);
  assert.match(html, /Singularité · suspension/);
  const paused = JSON.stringify(battle);
  tickBattle(battle, 3, { paused: true });
  assert.equal(JSON.stringify(battle), paused);
  tickBattle(battle, 1.5);
  assert.equal(mechanical.statuses.singularity, undefined);
  assert.ok(getChroniclePositionState(battle).singularity);
  tickBattle(battle, 1.5);
  assert.equal(organic.statuses.singularity, undefined);
  close(organic.atb, beforeAtb);
  assert.equal(getChroniclePositionState(battle).singularity, undefined);
  assert.deepEqual(chronicleCombatStatus(organic), []);
});

test('MEA-POW-SINGULARITY rechecks the named center and excludes resistant or distant neighbours', () => {
  const fixture = exposed('MEA'), { battle, actor, organic, mechanical } = fixture;
  const preview = () => getTargetAvailability(battle, order(fixture, 'singularity', organic));
  const positions = battle.chroniclePositions.positions;
  const saved = { ...positions[actor.id] };
  positions[actor.id].x = -7.4;
  reject(fixture, 'singularity', organic, /Hors de portée/);
  positions[actor.id] = saved;
  const initial = { ...positions[organic.id] };
  delete positions[organic.id];
  reject(fixture, 'singularity', organic, /Position/);
  positions[organic.id] = initial;
  reject(fixture, 'singularity', null, /adversaire vivant/);
  positions[mechanical.id].z = -3;
  assert.equal(preview().targetIds.length, 2);
  positions[mechanical.id].z = -3.01;
  assert.deepEqual(preview().targetIds, [organic.id]);
  positions[mechanical.id].z = -2.8;
  mechanical.shield = 5;
  assert.deepEqual(preview().targetIds, [organic.id]);
  reject(fixture, 'singularity', mechanical, /boucliers/);
  cast(fixture, 'singularity', organic);
  assert.equal(mechanical.statuses.singularity, undefined);
  assert.equal(mechanical.shield, 5);
});

for (const media of ['ME2', 'ME3']) {
  test(media + '-POW-TACTICAL gives one concealed decision at four seconds without altering other clock rates', () => {
    const fixture = prepared(media, 'infiltrator'), { actor, battle, mechanical } = fixture;
    const elapsed = battle.elapsed;
    assert.equal(action(fixture, 'tacticalCloak').atbCost, 100);
    reject(fixture, 'tacticalCloak', mechanical, /utilisateur/);
    cast(fixture, 'tacticalCloak');
    assert.equal(actor.statuses.tacticalCloak, 5);
    assert.equal(actor.cooldowns.tacticalCloak, 18);
    assert.equal(signatureTargetable(actor), false);
    const beforePause = JSON.stringify(battle);
    tickBattle(battle, 10, { paused: true });
    assert.equal(JSON.stringify(battle), beforePause);
    tickBattle(battle, 10);
    close(battle.elapsed - elapsed, 4);
    assert.equal(battle.waiting, true);
    close(actor.atb, 100);
    close(actor.cooldowns.tacticalCloak, 14);
    close(actor.statuses.tacticalCloak, 1);
    assert.match(chronicleCombatStatus(actor).join(' '), /Camouflage.*1 s.*25 %/);
    assert.equal(signatureATBTime(mechanical, .2), .2);
    assert.equal(signatureATBTime({ ...actor, buildId: 'default' }, .2), .2);
    close(signatureATBTime({ ...actor, statuses: { tacticalCloak: .012 } }, .05), .053);
    reject(fixture, 'incinerate', actor, /adversaire/);
    const events = cast(fixture, 'incinerate', mechanical);
    assert.equal(events.filter(item => item.type === 'cloakEnd').length, 1);
    assert.equal(signatureTargetable(actor), true);
    assert.equal(actor.statuses.tacticalCloak, undefined);
    tickBattle(battle, 1);
    close(actor.atb, 20);
    assert.deepEqual(chronicleCombatStatus(actor), []);
  });

  test(media + '-POW-TACTICAL expires at five seconds in active mode and cannot leave an ATB bonus after KO', () => {
    const fixture = prepared(media, 'infiltrator'), { actor, battle } = fixture;
    setBattleMode(battle, 'active');
    actor.speed = .5;
    cast(fixture, 'tacticalCloak');
    tickBattle(battle, 4.99);
    assert.equal(signatureTargetable(actor), false);
    tickBattle(battle, .01);
    assert.equal(signatureTargetable(actor), true);
    close(actor.atb, 62.5);
    tickBattle(battle, 1);
    close(actor.atb, 72.5);
    const lost = prepared(media, 'infiltrator');
    lost.actor.hp = 1;
    lost.actor.shield = 0;
    lost.actor.statuses.warp = 2;
    cast(lost, 'tacticalCloak');
    tickBattle(lost.battle, 1);
    assert.equal(lost.actor.hp, 0);
    assert.equal(lost.actor.atb, 0);
    assert.deepEqual(lost.actor.statuses, {});
    assert.equal(signatureATBTime(lost.actor, 1), 1);
    assert.equal(signatureTargetable(lost.actor), true);
  });

  test(media + '-POW-CHARGE checks a free bounded contact for each target family and exposes only the user', () => {
    for (const key of ['mechanical', 'organic']) {
      const fixture = prepared(media, 'vanguard'), { actor, battle } = fixture;
      const target = fixture[key], request = order(fixture, 'bioticCharge', target);
      const positions = battle.chroniclePositions.positions;
      const initial = { ...positions[actor.id] };
      positions[actor.id] = { x: -8, z: 6 };
      positions[target.id] = { x: 8, z: -6 };
      reject(fixture, 'bioticCharge', target, /portée/);
      positions[actor.id] = initial;
      positions[target.id] = { x: 3.8, z: key === 'organic' ? 0 : -2.8 };
      const preview = getTargetAvailability(battle, request);
      assert.equal(preview.atbCost, 100);
      assert.equal(preview.range, 12.5);
      actor.shield = 0;
      cast(fixture, 'bioticCharge', target);
      assert.deepEqual(positions[actor.id], preview.movement.to);
      assert.equal(actor.shield, actor.maxShield / 2);
      assert.equal(actor.statuses.chargeExposure, 3);
      assert.equal(target.statuses.chargeExposure, undefined);
      assert.equal(actor.cooldowns.bioticCharge, 12);
      tickBattle(battle, 3);
      assert.equal(actor.statuses.chargeExposure, undefined);
    }
  });

  test(media + '-POW-TECH-ARMOR exposes the real ATB cost and distinguishes break from manual detonation', () => {
    const fixture = prepared(media, 'sentinel'), { actor, battle, organic, mechanical } = fixture;
    const manual = media === 'ME3';
    assert.equal(action(fixture, 'techArmor').atbCost, 100);
    reject(fixture, 'techArmor', organic, /utilisateur/);
    if (manual) reject(fixture, 'techArmorDetonate', organic, /Activez/);
    else assert.equal(action(fixture, 'techArmorDetonate'), undefined);
    actor.shield = 0;
    cast(fixture, 'techArmor');
    assert.equal(actor.cooldowns.techArmor, 20);
    assert.equal(actor.statuses.techArmor, manual ? 15 : 12);
    assert.match(chronicleCombatStatus(actor)[0], new RegExp('Technoblindage ' + media));
    if (manual) {
      tickBattle(battle, 5);
      assert.equal(action(fixture, 'techArmorDetonate').atbCost, 100);
      const events = cast(fixture, 'techArmorDetonate', organic);
      assert.equal(events.filter(item => item.type === 'damage' && item.actionId === 'techArmorDetonate').length, 2);
    } else {
      assert.equal(actor.shield, actor.maxShield / 2);
      actor.shield = 1;
      mechanical.powers = ['warp'];
      mechanical.atb = 100;
      assert.equal(performAction(battle, { actorId: mechanical.id, actionId: 'warp', targetId: actor.id }).ok, true);
      assert.equal(battle.events.filter(item => item.type === 'chronicleSignature' && item.automatic).length, 1);
    }
    assert.equal(actor.statuses.techArmor, undefined);
    assert.deepEqual(chronicleCombatStatus(actor), []);
  });
}

test('ME3-POW-NOVA previews zero remaining protection and requires a live shield to commit', () => {
  const fixture = prepared('ME3', 'vanguard'), { actor, organic } = fixture;
  actor.shield = 0;
  reject(fixture, 'nova', organic, /bouclier/);
  actor.shield = 37;
  const nova = action(fixture, 'nova');
  assert.equal(nova.atbCost, 100);
  assert.match(nova.description, /37 points.*restera 0 point.*riposte/);
  const events = cast(fixture, 'nova', organic);
  assert.equal(actor.shield, 0);
  assert.deepEqual(events.filter(item => item.type === 'shieldSpent').map(item => item.amount), [37]);
  assert.equal(events.filter(item => item.type === 'damage' && item.actionId === 'nova').length, 2);
});

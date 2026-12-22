import test from 'node:test';
import assert from 'node:assert/strict';
import { createBattle, getActions, getTargetAvailability, performAction, tickBattle } from '../src/combat.js';
import { getUniversePowerUsage, universeActorFor } from '../src/universe-actors.js';
import { getUniversePowerMapping } from '../src/universe-powers.js';
import { createChronicle, decodeChronicle, encodeChronicle, setChronicleBuild, setChronicleParty, startChronicleBattle } from '../src/chronicles.js';
import { CHRONICLE_COMPANION_BINDINGS, chronicleSignatureStatus, signatureActionAllowed, signatureATBTime,
  signatureDamageMultiplier, signatureIncomingDamageMultiplier } from '../src/completion-chronicles-powers.js';
import { renderChronicleBattle } from '../src/universe-ui.js';

const mordin = 'ME2-CHR-MORDIN', legion = 'ME2-CHR-LEGION', edi = 'ME3-CHR-EDI';
const context = mediaId => ({ mediaId, periodId: mediaId.toLowerCase() });
const workshop = mediaId => mediaId.toLowerCase() + '-equipment-workshop';
const native = id => universeActorFor(id, context(id.slice(0, 3)), id.endsWith('SHEPARD') ? 'soldier' : 'default', workshop(id.slice(0, 3)));
const enemy = (patch = {}) => ({ id: 'target', name: 'Cible', hp: 2000, shield: 0, maxShield: 0, defense: 0, speed: .1, attack: 10, ...patch });
const trial = (id, patch = {}, enemies = [enemy()]) => createBattle({
  party: [{ ...native(id), atb: 100, ...patch }], enemies, mode: 'active', rng: () => .5,
});
const order = (battle, actionId, targetId = battle.actors[0].id) => ({ actorId: battle.actors[0].id, actionId, targetId });
const command = (battle, actionId) => getActions(battle, battle.actors[0].id).find(item => item.id === actionId);
const approx = (left, right) => assert.ok(Math.abs(left - right) < 1e-7, `${left} != ${right}`);
function act(battle, actionId, targetId) {
  const result = performAction(battle, order(battle, actionId, targetId));
  assert.equal(result.ok, true, result.reason);
  return result.events;
}
function reject(battle, actionId, targetId, reason) {
  const before = JSON.stringify(battle), request = order(battle, actionId, targetId);
  const rng = battle._rng;
  battle._rng = () => assert.fail('A refused command cannot draw randomness');
  try {
    const preview = getTargetAvailability(battle, request), result = performAction(battle, request);
    assert.equal(preview.ok, false);
    assert.equal(result.ok, false);
    assert.equal(preview.reason, result.reason);
    assert.match(result.reason, reason);
    assert.deepEqual(result.events, []);
    assert.equal(JSON.stringify(battle), before);
  } finally { battle._rng = rng; }
}

test('five sourced cards resolve only to their actual trials and the matrix purge adds no duplicate power', () => {
  const usage = getUniversePowerUsage();
  for (const mediaId of ['ME2', 'ME3']) {
    const catalogId = mediaId + '-POW-ADRENALINE';
    const row = usage.find(item => item.catalogId === catalogId);
    assert.equal(row.actionId, 'adrenalineRush');
    assert.deepEqual(row.buildIds, ['soldier']);
    assert.deepEqual(row.actorIds, [mediaId + '-CHR-SHEPARD']);
    assert.ok(!native(row.actorIds[0]).missingPowers.includes('Adrenaline Rush'));
  }
  assert.deepEqual(CHRONICLE_COMPANION_BINDINGS.map(row => row.catalogId), ['ME2-POW-NEURAL', 'ME2-POW-GETH-SHIELD', 'ME3-POW-DEFENSE-MATRIX']);
  for (const { actorCatalogId, actionId, catalogId, mediaId } of CHRONICLE_COMPANION_BINDINGS) {
    const actor = native(actorCatalogId), row = usage.find(item => item.catalogId === catalogId);
    assert.equal(row.actionId, actionId);
    assert.deepEqual(row.actorIds, [actorCatalogId]);
    assert.deepEqual(row.buildIds, ['default']);
    assert.ok(!actor.missingPowers.includes(getUniversePowerMapping(catalogId).name));
    assert.equal(actor.powerProvenance.filter(item => item.catalogId === catalogId && item.actorCatalogId === actorCatalogId).length, 1);
    if (mediaId === 'ME2') {
      assert.deepEqual(row.scenarioIds, ['me2-equipment-workshop']);
      const unprepared = universeActorFor(actorCatalogId, context('ME2'));
      assert.equal(signatureActionAllowed(unprepared, actionId), false);
      assert.ok(unprepared.lockedPowers.some(item => item.catalogId === catalogId && item.requirement === 'loyalty'));
    }
    for (const patch of [{ catalogId: mediaId + '-CHR-SHEPARD' }, { buildId: 'soldier' }, { chronicleSignaturePeriod: 'me3-prologue' },
      { mediaId: 'ME1' }, { powerCatalogIds: [] }, { powers: [] }, { lockedPowers: {} }, { lockedPowers: [{ catalogId }] }]) {
      assert.equal(signatureActionAllowed({ ...actor, ...patch }, actionId), false);
    }
  }
  assert.equal(signatureActionAllowed({ ...native(edi), powers: ['purgeDefenseMatrix'] }, 'purgeDefenseMatrix'), false);
  assert.ok(native(edi).missingPowers.includes('Decoy'));
  assert.equal(usage.some(row => row.actionId === 'purgeDefenseMatrix'), false);
});

for (const mediaId of ['ME2', 'ME3']) {
  test(mediaId + ' adrenaline doubles only the soldier gauge and applies one launch bonus after an accepted order', () => {
    const id = mediaId + '-CHR-SHEPARD';
    const battle = createBattle({ party: [{ ...native(id), atb: 100 }, { id: 'ally', hp: 100, speed: 1 }],
      enemies: [enemy()], mode: 'wait', rng: () => .5 });
    const [actor, ally, opponent] = battle.actors, ammo = actor.ammo;
    assert.equal(command(battle, 'adrenalineRush').atbCost, 100);
    reject(battle, 'adrenalineRush', 'ally', /utilisateur/);
    act(battle, 'adrenalineRush');
    assert.equal(actor.atb, 0);
    assert.equal(actor.ammo, ammo);
    assert.equal(actor.cooldowns.adrenalineRush, 16);
    assert.equal(actor.statuses.adrenalineRush, 6);
    tickBattle(battle, 5, { paused: true });
    assert.equal(battle.elapsed, 0);
    tickBattle(battle, 5);
    approx(battle.elapsed, 2.5);
    approx(actor.atb, 100);
    approx(ally.atb, 50);
    approx(opponent.atb, 6);
    approx(actor.statuses.adrenalineRush, 3.5);
    assert.equal(signatureDamageMultiplier(actor, opponent, 'concussiveShot'), 1);
    reject(battle, 'shoot', 'ally', /adversaire/);
    const before = opponent.hp;
    assert.equal(act(battle, 'shoot', 'target').filter(item => item.type === 'adrenalineEnd').length, 1);
    approx(before - opponent.hp, actor.attack * 1.5);
    assert.equal(actor.ammo, ammo - 1);
    assert.equal(actor.statuses.adrenalineRush, undefined);
    assert.equal(signatureDamageMultiplier(actor, opponent, 'shoot'), 1);
    actor.atb = 100;
    reject(battle, 'adrenalineRush', id, /Recharge/);
    act(battle, 'shoot', 'target');
    approx(before - opponent.hp, actor.attack * 2.5);
  });
}

test('adrenaline expires, checks readiness, and a non-weapon decision forfeits the bonus', () => {
  const id = 'ME3-CHR-SHEPARD';
  reject(trial(id, { ammo: 0 }), 'adrenalineRush', id, /Rechargez/);
  reject(trial(id, { statuses: { sabotage: 2 } }), 'adrenalineRush', id, /opérationnelle/);
  const battle = trial(id, { powerCooldownMultiplier: .75 }), actor = battle.actors[0];
  act(battle, 'adrenalineRush');
  assert.equal(actor.cooldowns.adrenalineRush, 12);
  tickBattle(battle, 6);
  assert.equal(actor.statuses.adrenalineRush, undefined);
  assert.equal(signatureDamageMultiplier(actor, null, 'shoot'), 1);
  tickBattle(battle, 6);
  act(battle, 'adrenalineRush');
  tickBattle(battle, 2.5);
  act(battle, 'cover');
  assert.equal(actor.statuses.adrenalineRush, undefined);
  assert.equal(actor.cover, true);
  assert.equal(actor.speed, 1);
  approx(signatureATBTime({ ...actor, statuses: { adrenalineRush: .012 } }, .05), .062);
  const forged = { ...actor, catalogId: 'ME3-CHR-LIARA', statuses: { adrenalineRush: 3, defenseMatrix: 3 } };
  assert.equal(signatureATBTime(forged, .05), .05);
  assert.equal(signatureDamageMultiplier(forged, null, 'shoot'), 1);
  assert.equal(signatureIncomingDamageMultiplier(forged), 1);
  assert.deepEqual(chronicleSignatureStatus(forged), []);
});

test('charged orders snapshot the adrenaline multiplier exactly once at launch', () => {
  const run = empowered => {
    const battle = trial('ME3-CHR-SHEPARD', { weaponProfileId: 'ME3-WPN-JAVELIN' });
    if (empowered) { act(battle, 'adrenalineRush'); tickBattle(battle, 2.5); }
    const [actor, target] = battle.actors, before = target.hp;
    act(battle, 'shoot', target.id);
    assert.equal(actor.statuses.adrenalineRush, undefined);
    assert.ok(actor.channel);
    tickBattle(battle, 3);
    return before - target.hp;
  };
  const ordinary = run(false);
  assert.ok(ordinary > 0);
  approx(run(true), ordinary * 1.5);
});

test('neural shock rejects every protected or immune target without spending the order on a valid neighbour', () => {
  for (const [patch, reason] of [
    [{ synthetic: true }, /synthétique/i], [{ type: 'synthetic' }, /synthétique/i], [{ maxShield: 1, shield: 1 }, /bouclier/],
    [{ statuses: { barrier: 3 } }, /barrière/], [{ statuses: { stasis: 3 } }, /stase/],
    [{ statuses: { neuralShock: 2 } }, /déjà désorientée/], [{ controlImmune: true }, /résiste/],
    [{ controlResistance: 1 }, /résiste/], [{ controlResistance: .99 }, /résiste/],
  ]) {
    const battle = trial(mordin, {}, [enemy(patch), enemy({ id: 'valid' })]);
    assert.equal(command(battle, 'neuralShock').available, true);
    reject(battle, 'neuralShock', 'target', reason);
    act(battle, 'neuralShock', 'valid');
    assert.equal(battle.actors[2].statuses.neuralShock, 4);
  }
  const fortified = trial(mordin, {}, [enemy({ statuses: { fortification: 2 } })]);
  fortified.actors[1].fortificationShield = 12;
  reject(fortified, 'neuralShock', 'target', /bouclier/);
  assert.equal(command(fortified, 'neuralShock').available, false);
  reject(trial(mordin, { statuses: { damped: 2 } }), 'neuralShock', 'target', /Atténuation/);
});

test('neural shock interrupts an actual channel and suspends the target clock once for its resisted duration', () => {
  const battle = trial(mordin, { techMultiplier: 1.5 }, [enemy({ atb: 100, controlResistance: .25, weaponProfileId: 'ME3-WPN-JAVELIN' })]);
  const [actor, target] = battle.actors;
  assert.equal(performAction(battle, { actorId: target.id, actionId: 'shoot', targetId: actor.id }).ok, true);
  assert.ok(target.channel);
  const hp = target.hp, ammo = actor.ammo;
  const events = act(battle, 'neuralShock', target.id);
  assert.equal(actor.ammo, ammo);
  assert.equal(target.channel, null);
  assert.equal(target.statuses.neuralShock, 4.5);
  assert.equal(actor.cooldowns.neuralShock, 12);
  assert.equal(events.find(event => event.type === 'status').duration, 4.5);
  assert.match(chronicleSignatureStatus(target)[0], /désorientation.*5 s/);
  tickBattle(battle, 4.5);
  assert.equal(target.statuses.neuralShock, undefined);
  approx(target.atb, 0);
  assert.equal(target.hp, hp);
  assert.deepEqual(chronicleSignatureStatus(target), []);
  tickBattle(battle, 1);
  approx(target.atb, 2.4);
});

test('Legion restores only missing shield and its temporary boost remains personal and non-stackable', () => {
  reject(trial(legion), 'gethShieldBoost', legion, /Aucun point/);
  reject(trial(legion, { shield: 0, maxShield: 0 }), 'gethShieldBoost', legion, /Aucun point/);
  const nearFull = trial(legion, { shield: 90, maxShield: 100 });
  const shield = act(nearFull, 'gethShieldBoost').find(item => item.type === 'shield');
  assert.equal(shield.amount, 10);
  assert.equal(nearFull.actors[0].shield, 100);
  const battle = createBattle({ party: [{ ...native(legion), shield: 0, maxShield: 100, atb: 100 },
    { id: 'ally', hp: 100, shield: 0, maxShield: 100 }], enemies: [enemy()], mode: 'active' });
  const [actor, ally] = battle.actors;
  reject(battle, 'gethShieldBoost', ally.id, /utilisateur/);
  act(battle, 'gethShieldBoost');
  assert.equal(actor.cooldowns.gethShieldBoost, 16);
  assert.equal(actor.atb, 0);
  assert.equal(actor.shield, 50);
  assert.equal(actor.maxShield, 100);
  assert.equal(ally.shield, 0);
  assert.equal(actor.statuses.gethShieldBoost, 8);
  assert.match(chronicleSignatureStatus(actor)[0], /Renfort geth/);
  actor.atb = 100;
  delete actor.cooldowns.gethShieldBoost;
  reject(battle, 'gethShieldBoost', actor.id, /déjà actif/);
  tickBattle(battle, 1);
  approx(actor.shield, 57);
  approx(ally.shield, 1);
  tickBattle(battle, 7);
  assert.equal(actor.statuses.gethShieldBoost, undefined);
  assert.equal(actor.maxShield, 100);
  assert.deepEqual(chronicleSignatureStatus(actor), []);
  actor.shield = 0;
  tickBattle(battle, 1);
  approx(actor.shield, 1);
});

test('a hit delays geth regeneration and KO clears the active effect', () => {
  const battle = trial(legion, { shield: 0, maxShield: 100 }, [enemy({ atb: 100 })]);
  const [actor, opponent] = battle.actors;
  act(battle, 'gethShieldBoost');
  const enemyShot = () => performAction(battle, { actorId: opponent.id, actionId: 'shoot', targetId: actor.id });
  assert.equal(enemyShot().ok, true);
  const shield = actor.shield;
  tickBattle(battle, .8);
  approx(actor.shield, shield);
  tickBattle(battle, .5);
  approx(actor.shield, shield + .3 * 7);
  opponent.atb = 100;
  opponent.attack = 3000;
  assert.equal(enemyShot().ok, true);
  assert.equal(actor.hp, 0);
  assert.deepEqual(actor.statuses, {});
  assert.deepEqual(chronicleSignatureStatus(actor), []);
  reject(battle, 'gethShieldBoost', legion, /terminé/);
});

test('EDI trades ATB speed for resistance, then sacrifices her protection for a capped emergency purge', () => {
  const battle = trial(edi, { maxShield: 100, shield: 100, speed: 1 }, [enemy({ atb: 100 })]);
  const [actor, opponent] = battle.actors;
  reject(battle, 'purgeDefenseMatrix', edi, /d’abord/);
  act(battle, 'defenseMatrix');
  assert.equal(actor.statuses.defenseMatrix, 15);
  assert.equal(actor.cooldowns.defenseMatrix, 20);
  assert.equal(signatureIncomingDamageMultiplier(actor), .7);
  assert.match(chronicleSignatureStatus(actor)[0], /ATB −20 %/);
  tickBattle(battle, 1, { paused: true });
  assert.equal(actor.atb, 0);
  actor.atb = 100;
  reject(battle, 'purgeDefenseMatrix', edi, /Aucun point/);
  actor.atb = 0;
  assert.equal(performAction(battle, { actorId: opponent.id, actionId: 'shoot', targetId: edi }).ok, true);
  const damage = 100 - actor.shield;
  approx(damage, 10 * 1.85 * .7);
  tickBattle(battle, 5);
  approx(actor.atb, 80);
  reject(battle, 'purgeDefenseMatrix', edi, /ATB/);
  tickBattle(battle, 1.25);
  const cooldown = actor.cooldowns.defenseMatrix;
  const events = act(battle, 'purgeDefenseMatrix');
  approx(events.find(item => item.type === 'shield').amount, damage);
  assert.equal(actor.shield, 100);
  assert.equal(actor.atb, 0);
  assert.equal(actor.cooldowns.defenseMatrix, cooldown);
  assert.equal(actor.statuses.defenseMatrix, undefined);
  assert.equal(signatureIncomingDamageMultiplier(actor), 1);
  assert.equal(actor.cooldowns.purgeDefenseMatrix, 3);
  tickBattle(battle, 5);
  approx(actor.atb, 100);
  reject(battle, 'defenseMatrix', edi, /Recharge/);
  reject(battle, 'purgeDefenseMatrix', edi, /d’abord/);
});

test('the matrix cannot be refreshed mid-effect; natural expiry cancels both benefit and cost', () => {
  const battle = trial(edi, { powerCooldownMultiplier: .5, shield: 0 });
  const actor = battle.actors[0];
  act(battle, 'defenseMatrix');
  tickBattle(battle, 10);
  reject(battle, 'defenseMatrix', edi, /déjà active/);
  tickBattle(battle, 5);
  assert.deepEqual(chronicleSignatureStatus(actor), []);
  assert.equal(signatureIncomingDamageMultiplier(actor), 1);
  reject(battle, 'purgeDefenseMatrix', edi, /d’abord/);
  approx(signatureATBTime({ ...actor, statuses: { defenseMatrix: .012 } }, .05), .0476);
  actor.shield = 0;
  act(battle, 'defenseMatrix');
  actor.atb = 100;
  act(battle, 'purgeDefenseMatrix');
  assert.equal(actor.shield, actor.maxShield / 2);
});

test('Chronicles rebuild real workshops without carrying live timers, altered equipment or combat bonuses', () => {
  for (const [mediaId, party] of [['ME2', ['ME2-CHR-SHEPARD', mordin, legion]], ['ME3', ['ME3-CHR-SHEPARD', edi]]]) {
    const state = createChronicle(context(mediaId), workshop(mediaId));
    const configured = setChronicleParty(state, party);
    assert.ok(configured.ok);
    const { session } = setChronicleBuild(configured.session, party[0], 'soldier');
    const encoded = encodeChronicle(session), { battle } = startChronicleBattle(session);
    const actor = battle.actors[0];
    actor.atb = 100;
    const actions = getActions(battle, actor.id);
    const view = { context: session.context, session, battle, actions, selectedActorId: actor.id, selectedActionId: 'adrenalineRush' };
    const html = renderChronicleBattle(view, {});
    assert.match(html, /data-id="adrenalineRush"[^>]*title="100 ATB[^"]*"[^>]*>Poussée d’adrénaline<small>100 ATB<\/small>/);
    act(battle, 'adrenalineRush');
    assert.match(renderChronicleBattle({ ...view, actions: getActions(battle, actor.id) }, {}), /Adrénaline · ATB ×2/);
    if (mediaId === 'ME2') {
      const target = battle.actors.find(member => member.team === 'enemy' && !member.synthetic);
      target.shield = 0;
      battle.actors[1].atb = 100;
      battle.actors[2].atb = 100;
      battle.actors[2].shield = 0;
      assert.ok(performAction(battle, { actorId: mordin, actionId: 'neuralShock', targetId: target.id }).ok);
      assert.ok(performAction(battle, { actorId: legion, actionId: 'gethShieldBoost' }).ok);
      assert.match(renderChronicleBattle(view, {}), /Choc neural · désorientation/);
    } else {
      battle.actors[1].atb = 100;
      assert.ok(performAction(battle, { actorId: edi, actionId: 'defenseMatrix' }).ok);
    }
    assert.equal(encodeChronicle(session), encoded);
    const restored = decodeChronicle(encoded);
    const fresh = startChronicleBattle(restored).battle;
    assert.deepEqual(fresh.actors.filter(member => member.team === 'party').map(member => member.id), party);
    for (const member of fresh.actors) {
      assert.deepEqual(member.statuses, {});
      assert.deepEqual(member.cooldowns, {});
      assert.equal(member.atb, 0);
      assert.equal(member.shield, member.maxShield);
    }
  }
});

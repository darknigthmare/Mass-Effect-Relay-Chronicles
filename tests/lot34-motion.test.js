import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Texture, Vector3 } from 'three';
import { createDressedWorld } from './helpers/completion-world-fixture.js';
import { createBattle } from '../src/combat.js';
import { actorFor, ENCOUNTERS, enemiesFor } from '../src/game-data.js';
import { newGame } from '../src/state.js';

const suffixes = ['encounter-1', 'encounter-2', 'boss'];
const metadata = key => JSON.parse(readFileSync(new URL('../public/assets/' + key + '.json', import.meta.url)));
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-8, a + ' != ' + b);

// Exercise the real camera, pivots, meshes and shipped metadata. Image pixels,
// WebGL submission and the simulation that produces orders are outside this test.
function setup(zone, index, { staging = true, reducedMotion = false, atlases = true } = {}) {
  const state = newGame();
  const { world } = createDressedWorld(zone, false);
  const id = zone + ':' + suffixes[index];
  const arena = world.levelLayout?.arenas[id] || world.zone.arena;
  world.setPosition(arena);
  world.characterAnimations = {};
  world._loadAtlas = () => {};
  const battle = createBattle({
    party: ['shepard', 'kaidan', 'ashley'].map(key => actorFor(key, state)),
    enemies: enemiesFor(zone, index, state), tactical: true, bossPhases: true,
  });
  if (atlases) {
    world.registerFrontierEnemyAtlas(metadata('frontier-enemies'));
    world.registerHorizonEnemyAtlas(metadata('horizon-enemies'));
    world.atlases['frontier-enemies'] = new Texture(world.frontierEnemyConfig);
    world.atlases['horizon-enemies'] = new Texture(world.horizonEnemyConfig);
    for (const { sprite: key, team } of battle.actors) {
      if (world.frontierEnemyConfig.frames[key] || world.horizonEnemyConfig.frames[key]) continue;
      const file = key === 'shepard' ? 'shepard-male' : team === 'party' ? 'companion-' + key
        : ['thorian', 'benezia', 'saren', 'saren-final'].includes(key) ? 'boss-' + key : 'enemy-' + key;
      const config = metadata(file + '-animation');
      assert.ok(world.registerCharacterAnimation(key, config));
      world.atlases['combat-' + key] = new Texture(config.combat);
    }
  }
  if (staging) {
    battle.encounterId = id;
    battle.staging = { phase: 'entry', elapsed: .4, duration: 1.2, reducedMotion };
  }
  world.setBattle(battle);
  world.setMode('combat');
  world.update(0);
  return { battle, world, commander: world.battleActors.get('shepard'),
    enemies: [...world.battleActors.values()].filter(a => a.enemy) };
}

function assertFramed(world) {
  for (const { group, body, id } of world.battleActors.values()) {
    if (!group.visible) continue;
    const { min, max } = body.geometry.boundingBox;
    for (const x of [min.x, max.x]) for (const y of [min.y, max.y]) {
      const p = new Vector3(x, y, 0).applyMatrix4(body.matrixWorld).project(world.camera);
      assert.ok(Math.abs(p.x) <= .880001 && p.y <= .740001 && p.y >= -.200001, id + JSON.stringify(p));
    }
  }
}

function active({ world, battle }) {
  Object.assign(battle.staging, { phase: 'active', elapsed: 0, duration: 0 });
  world.setBattle(battle);
  world.update(.05);
}

const foeAction = (world, actor, target, actionId = 'shoot') => {
  const cue = { actorId: actor.id, targetId: target.id, actionId };
  world.playEvent({ ...cue, type: 'action' });
  world.playEvent({ ...cue, type: 'damage', shieldDamage: 7 });
  world.update(.05);
};

for (const [zone, encounters] of Object.entries(ENCOUNTERS)) {
  for (const [index] of encounters.entries()) {
    test(zone + ':' + suffixes[index] + ' frames entry, orders, recoil and outcome within the campaign rails', () => {
      const fixture = setup(zone, index);
      const { world, battle, commander, enemies } = fixture;
      const snapshot = JSON.stringify(battle);
      for (const view of world.battleActors.values()) {
        assert.equal(view.motion.pose, 'entry');
        assert.ok(view.motion.roll || view.motion.dx || view.motion.dz || view.motion.lift);
        assert.ok(!view.enemy || view.motion.family !== 'crew');
        assert.ok(!view.enemy || view.animationFrame, view.key + ' atlas');
      }
      for (const [width, height] of [[1440, 810], [740, 360], [360, 800], [1060, 655]]) {
        world.width = width;
        world.height = height;
        world.cameraSpan = undefined;
        world.update(0);
        assertFramed(world);
      }
      assert.equal(JSON.stringify(battle), snapshot);
      active(fixture);
      const before = JSON.stringify(battle);
      for (const view of enemies) {
        if (view.state.bossPassive) continue;
        foeAction(world, view, commander, view.state.primaryAction);
        assert.equal(view.motion.pose, 'attack');
        assert.equal(commander.motion.pose, 'impact');
        assert.ok(view.motion.roll || view.motion.dx || view.motion.lift);
        assertFramed(world);
      }
      assert.equal(JSON.stringify(battle), before);
      for (const view of enemies) view.state.hp = 0;
      Object.assign(battle.staging, { phase: 'victory', elapsed: .77, duration: 1.1 });
      world.setBattle(battle);
      for (let i = 0; i < 11; i++) world.update(.05);
      for (const view of enemies) {
        assert.equal(view.motion.pose, 'down');
        assert.equal(view.motion.fall, 1);
        close(view.body.material.opacity, .32);
        if (view.animationFrame.endsWith('-down')) close(view.body.rotation.z, 0);
        else assert.ok(Math.abs(view.body.rotation.z) > .4);
      }
      assert.equal(commander.motion.pose, 'victory');
      assertFramed(world);
      world.setBattle(null);
      assert.equal(world.encounterStage, null);
      assert.equal(world.battleActors.size, 0);
      assert.equal(world.effects.length, 0);
    });
  }
}

test('active motion cannot drift on a zero-dt redraw or rewrite a tactical destination', () => {
  const fixture = setup('noveria', 0);
  const { world, enemies, commander } = fixture;
  active(fixture);
  const drone = enemies[0], anchor = drone.basePosition.clone();
  foeAction(world, drone, commander);
  const snapshot = () => JSON.stringify([...world.battleActors.values()].map(a => [
    a.motion, a.group.position, a.body.position, a.body.rotation, a.shadow.position, a.body.material.opacity,
  ]));
  const paused = snapshot();
  for (let i = 0; i < 12; i++) world.update(0);
  assert.equal(snapshot(), paused);
  assert.deepEqual(drone.basePosition, anchor);
  close(drone.group.position.y + drone.shadow.position.y, .035);
  for (let i = 0; i < 14; i++) world.update(.05);
  assert.equal(drone.motion.pose, 'idle');
  assert.equal(drone.motion.order, null);
  close(drone.group.position.x, anchor.x);
});

test('reduced motion and muted cues retain pose feedback without trajectories or camera sweep', () => {
  for (const reducedMotion of [true, false]) {
    const fixture = setup('ilos', 0, { reducedMotion });
    const { world, enemies, commander } = fixture;
    if (!reducedMotion) world.visualAccessibility = { spriteShake: false, hitTint: false, particles: false, reducedMotion: true };
    active(fixture);
    foeAction(world, enemies[0], commander);
    for (const a of world.battleActors.values()) {
      close(a.group.position.x, a.basePosition.x);
      close(a.group.position.z, a.basePosition.z);
      close(a.motion.lift, 0);
      close(a.body.rotation.z, 0);
    }
    assert.equal(world.effects.length, 0);
    assert.equal(commander.animationFrame, 'shepard-combat-hit');
  }
});

test('unloaded atlas, fall, revival, stasis and defeat all respect a clean pivot', () => {
  const fixture = setup('eden-prime', 1, { atlases: false });
  const { world, enemies, commander, battle } = fixture;
  active(fixture);
  foeAction(world, enemies[0], commander, 'strike');
  world.update(.05);
  assert.ok(enemies[0].motion.dx < -.3);
  commander.state.hp = 0;
  world.setBattle(battle);
  for (let i = 0; i < 12; i++) world.update(.05);
  assert.equal(commander.motion.pose, 'down');
  commander.state.hp = 20;
  world.setBattle(battle);
  world.update(.05);
  assert.equal(commander.motion.pose, 'recover');
  close(commander.body.rotation.z, 0);
  commander.state.statuses.stasis = 1;
  world.update(.05);
  assert.equal(commander.motion.pose, 'stasis');
  close(commander.body.position.x, 0);
  close(commander.body.position.z, 0);
  for (const a of battle.actors) if (a.team === 'party') a.hp = 0;
  Object.assign(battle.staging, { phase: 'defeat', elapsed: .75, duration: 1.1 });
  world.setBattle(battle);
  world.update(.05);
  assert.equal(enemies[0].motion.pose, 'defeat');
  assert.equal(commander.motion.pose, 'down');
});

test('non-campaign battles retain the field camera and existing motion path', () => {
  const { world, enemies } = setup('eden-prime', 0, { staging: false });
  assert.equal(world.encounterStage, null);
  assert.equal(enemies[0].motion, null);
  close(world.cameraSpan, 29);
});

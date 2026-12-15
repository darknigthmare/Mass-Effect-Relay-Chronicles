import test from 'node:test';
import assert from 'node:assert/strict';
import { createDressedWorld } from './helpers/completion-world-fixture.js';
import { getLevelLayout } from '../src/level-layout-data.js';
import { boardMako, createMakoState, FRONTIER_VEHICLES, makoSurface, stepMako } from '../src/frontier-vehicles.js';
import { canDriveTherum, THERUM_GATES } from '../src/therum-route.js';
import { THERUM_VENTS } from '../src/therum-road-scene.js';
import {
  completeZone,
  confirmCampaignBriefing,
  decodeSave,
  encodeSave,
  newGame,
  recruit,
  travelCampaign,
  winEncounter,
  zoneEncounters,
} from '../src/state.js';

const layout = getLevelLayout('therum');
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const parking = layout.vehicleSpawn;
const { radius } = FRONTIER_VEHICLES.mako;

function campaign() {
  const state = newGame({ difficulty: 'story', mode: 'wait' });
  assert.ok(confirmCampaignBriefing(state).ok);
  for (const zone of ['eden-prime', 'citadel']) {
    assert.ok(travelCampaign(state, zone).ok);
    if (zone === 'citadel') assert.ok(recruit(state, 'tali'));
    for (const id of zoneEncounters(zone)) assert.ok(winEncounter(state, id));
    assert.ok(completeZone(state, zone));
  }
  assert.ok(travelCampaign(state, 'therum').ok);
  return state;
}

function reach(world, goal, expected = goal) {
  world.targetPath = world._pathTo(goal);
  assert.ok(world.targetPath?.length, JSON.stringify(goal));
  let frames = 0;
  while (world.targetPath?.length && frames++ < 1600) {
    world.update(0.05, { render: false });
    const { x, z } = world.player;
    assert.ok(
      world.isVehicleMounted() ? world._vehicleGround(x, z) : world._walkable(x, z),
      JSON.stringify(world.player),
    );
  }
  assert.ok(frames < 1600, 'a click must not loop around a bend');
  const mounted = world.isVehicleMounted();
  assert.ok(distance(world.player, expected) < (mounted ? 0.02 : 0.17));
  if (mounted) assert.deepEqual(world.makoState.velocity, { x: 0, z: 0 });
}

test('Thérum driving reaches each barrier, then the party crosses on foot and the saved flag opens both roads', () => {
  const state = campaign(),
    { world } = createDressedWorld('therum', true, state);
  delete world.getNearby;
  const before = state.credits;
  world.setPosition(parking);
  assert.ok(world.boardVehicle().ok);
  for (const gate of THERUM_GATES) {
    const locked = world.stage.getObjectByName(gate.id + '-foot-only');
    const opened = world.stage.getObjectByName(gate.id + '-open');
    assert.ok(locked.visible && !opened.visible);
    assert.ok(world._walkable(gate.x, gate.z));
    assert.ok(world._walkable(gate.west, gate.z));
    assert.ok(!world._walkable(gate.x + 2, gate.z));
    assert.ok(!world._vehicleGround(gate.x + 2, gate.z, 0.4, { encounters: false }));
    assert.ok(!world._vehicleGround(gate.x, gate.z));
    assert.ok(!world._vehicleGround(gate.west, gate.z));
    reach(world, gate.target, gate.stop);
    assert.equal(world.interact(), null);
    assert.ok(world.leaveVehicle().ok);
    reach(world, gate.target);
    assert.equal(world.interact().id, gate.id);
    assert.ok(winEncounter(state, gate.id));
    assert.equal(winEncounter(state, gate.id), false);
    world.setCleared(state.cleared);
    assert.ok(!locked.visible && opened.visible);
    assert.ok(world._walkable(gate.x + 2, gate.z));
    assert.ok(world._vehicleGround(gate.x, gate.z));
    assert.ok(world._vehicleGround(gate.west, gate.z));
    reach(world, world.makoState.position);
    assert.ok(world.boardVehicle().ok);
  }
  assert.equal(state.credits, before + 3 * 85);
  const saved = decodeSave(encodeSave({ ...state, position: world.getPosition() }));
  assert.deepEqual(saved.cleared, state.cleared);
  assert.equal(saved.makoState, undefined);
  world.setZone('therum', { cleared: saved.cleared, party: saved.party });
  world.setPosition(saved.position);
  assert.equal(world.isVehicleMounted(), false);
  assert.deepEqual(world.makoState.position, parking);
  for (const g of THERUM_GATES) assert.ok(world.stage.getObjectByName(g.id + '-open').visible);
  reach(world, layout.pois.objective);
  assert.equal(world.interact().id, 'therum:objective');
  world.setZone('eden-prime');
  assert.equal(world.therumRoute, null);
  assert.equal(world.stage.getObjectByName('therum-road'), undefined);
});

test('Thérum vehicle chooses the side lay-by, respects pause and returns control to the driver', () => {
  const { world } = createDressedWorld('therum');
  world.setPosition(parking);
  assert.ok(world.boardVehicle().ok);
  world.targetPath = world._pathTo(THERUM_GATES[0].target);
  world.update(0.05, { render: false });
  const cursor = world.stage.getObjectByName('therum-stop');
  assert.ok(cursor.visible);
  world.keys.add('ArrowDown');
  world.update(0.05, { render: false });
  assert.equal(world.targetPath, null);
  assert.ok(!cursor.visible);
  world.setMode('menu');
  const position = world.getPosition();
  world.update(0.05, { render: false });
  assert.deepEqual(world.getPosition(), position);
  world.setMode('explore');
  for (const gate of THERUM_GATES) {
    reach(world, { x: gate.west, z: gate.z }, gate.westStop);
    assert.equal(canDriveTherum(world.cleared, gate.z + radius - 0.01), false);
    assert.equal(canDriveTherum(world.cleared, gate.z, 0.4), true);
    world.setCleared([...world.cleared, gate.id]);
  }
  reach(world, parking);
});

test('Lava volumes reject foot, vehicle and saved positions with or without motion effects', () => {
  const { world } = createDressedWorld('therum');
  world.setCleared(THERUM_GATES.map((g) => g.id));
  const clock = world.stage.getObjectByName('therum-lava').material.uniforms.clock;
  world.update(0.04, { render: false });
  assert.ok(clock.value > 0);
  const before = clock.value;
  world.visualAccessibility = { ambientPulse: false };
  world.update(0.05, { render: false });
  assert.equal(clock.value, before);
  for (const vent of THERUM_VENTS) {
    const { x, z, radius: r } = vent;
    assert.equal(world._walkable(x, z), false);
    assert.equal(world._vehicleGround(x + r + radius - 0.03, z), false);
    assert.ok(world.setPosition({ x, z }));
    assert.ok(distance(world.player, vent) >= r + 0.35);
  }
});

test('Mining roads retain boost, rough rock costs grip and braking is stable across frame rates', () => {
  const asphalt = makoSurface({ x: 20, z: -8 }, layout);
  const basalt = makoSurface({ x: 18, z: -2 }, layout);
  assert.equal(asphalt.speed, 1);
  assert.ok(basalt.speed < asphalt.speed && basalt.grip < asphalt.grip && basalt.drag > asphalt.drag);
  const start = boardMako(createMakoState(parking), parking, 'therum').state;
  const sample = (hz) => {
    let s = start;
    for (let i = 0; i < hz * 2; i++) s = stepMako(s, { x: 1, z: 0, boost: i < hz }, 1 / hz, () => true);
    for (let i = 0; i < hz / 2; i++) s = stepMako(s, { x: 0, z: 0 }, 1 / hz, () => true);
    return s;
  };
  const a = sample(20),
    b = sample(60);
  assert.ok(distance(a.position, b.position) < 1e-7);
  assert.ok(distance(a.velocity, b.velocity) < 1e-7);
});

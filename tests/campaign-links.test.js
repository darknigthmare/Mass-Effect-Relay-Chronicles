import test from 'node:test';
import assert from 'node:assert/strict';
import { CHAPTERS } from '../src/game-data.js';
import { listAdvanceFerosPOIs, transitionAdvanceFeros } from '../src/advance-feros.js';
import { getMissionExit } from '../src/mission-progress.js';
import { operationPOIs } from '../src/operations.js';
import { canTravelCampaign, completeZone, decodeSave, encodeSave, travelCampaign } from '../src/state.js';
import { getWorldArrival, WORLD_ZONES } from '../src/world-data.js';
import { campaignLinks, point } from './helpers/campaign-links.js';
import { createDressedWorld } from './helpers/completion-world-fixture.js';

const reload = state => decodeSave(encodeSave(state));
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

function queued(world, destination) {
  world.keys.add('ArrowUp');
  world.gamepadInput = { right: 1, forward: 1, sprint: true };
  world.targetPath = [destination];
  world.pendingPOI = destination;
}

function stable(world, expected) {
  assert.equal(world.pendingPOI, null);
  assert.equal(world.targetPath, null);
  assert.equal(world.keys.size, 0);
  assert.deepEqual(world.gamepadInput, { right: 0, forward: 0, sprint: false });
  assert.deepEqual(world.getPosition(), expected);
  assert.ok(world._walkable(expected.x, expected.z));
  const interactions = [];
  world.onInteract = world.onEncounter = p => interactions.push(p.id);
  for (let i = 0; i < 30; i++) world.update(1 / 60, { render: false });
  assert.deepEqual(interactions, []);
  assert.deepEqual(world.getPosition(), expected);
  for (const actor of world.actors) assert.ok(world._walkable(actor.group.position.x, actor.group.position.z));
}

function travel(world, state, to) {
  const from = state.zone;
  const arrival = getWorldArrival(to, from);
  queued(world, arrival);
  assert.ok(canTravelCampaign(state, to).ok);
  const result = travelCampaign(state, to);
  assert.ok(result.ok && result.changed, result.reason);
  world.setZone(to, { party: state.party, cleared: state.cleared, fromZone: from });
  stable(world, arrival);
  state.position = world.getPosition();
  const restored = reload(state);
  assert.equal(restored.zone, to);
  assert.deepEqual(restored.position, arrival);
  return restored;
}

function walkTo(world, exit) {
  const path = world._pathTo(exit);
  assert.ok(path?.length && distance(path.at(-1), exit) < .01, exit.id);
  world.targetPath = path;
  let frames = 0;
  while (world.targetPath?.length && frames++ < 1600) {
    world.update(.05, { render: false });
    assert.ok(world._walkable(world.player.x, world.player.z));
  }
  assert.ok(frames < 1600 && distance(world.player, exit) < .17, exit.id);
  assert.equal(world.interact()?.id, exit.id);
}

test('all eight ship deployments reach their extraction on foot and return without repeated effects', () => {
  const { ship } = campaignLinks();
  const { world } = createDressedWorld('normandy');
  delete world.getNearby; // restore native nearest interaction in the headless fixture
  const zones = Object.keys(CHAPTERS);
  assert.equal(zones.length, 8);
  assert.deepEqual(Object.keys(WORLD_ZONES), ['normandy', ...zones]);
  let state = reload(ship);
  for (const id of zones) {
    state = travel(world, state, id);
    const exits = world.getInteractivePOIs().filter(p => p.type === 'exit');
    assert.equal(exits.length, 1);
    assert.equal(exits[0].target, 'normandy');
    assert.ok(distance(state.position, exits[0]) > 2.65);
    walkTo(world, exits[0]);
    state.position = world.getPosition();
    state = travel(world, state, exits[0].target);
    assert.deepEqual(state.position, { x: 0, z: 12 });
    assert.equal(world.getNearby()?.type === 'exit', false);
    walkTo(world, world.getPOIs().find(p => p.id === 'normandy:exit'));
    assert.deepEqual(state.logs, ship.logs);
    for (const key of ['inventory', 'credits', 'xp', 'story', 'completed', 'party', 'cleared'])
      assert.deepEqual(state[key], ship[key], id + ' ' + key);
  }
});

test('Conduit reaches the finale once, refuses direct reverse and still permits both ship revisits', () => {
  const { conduit } = campaignLinks();
  let state = reload(conduit);
  const { world } = createDressedWorld('ilos', true, state);
  delete world.getNearby;
  world.setPosition(state.position);
  const exit = getMissionExit(state);
  assert.equal(world.interact()?.id, exit.id);
  state = travel(world, state, exit.target);
  assert.equal(world.getInteractivePOIs().some(p => p.target === 'ilos'), false);
  for (const [from, to, error] of [['citadel-finale', 'ilos', /sens unique/], ['ilos', 'citadel-finale', /fermé/]]) {
    assert.equal(state.zone, from);
    assert.equal(getMissionExit(state), null);
    const before = structuredClone(state);
    for (const check of [canTravelCampaign, travelCampaign]) {
      const result = check(state, to);
      assert.equal(result.ok, false);
      assert.match(result.reason, error);
      assert.deepEqual(state, before);
    }
    state = travel(world, state, 'normandy');
    state = travel(world, state, to);
  }
  assert.equal(completeZone(state, 'ilos'), false);
  for (const key of ['inventory', 'credits', 'xp', 'completed', 'cleared']) assert.deepEqual(state[key], conduit[key]);
});

test('Féros only transfers between a live pair, with fresh input and a stable save at each end', () => {
  const { passage: { exogeni, skyway, open, locked } } = campaignLinks();
  const { world } = createDressedWorld('feros', true, locked);
  delete world.getNearby;
  const markers = s => [...operationPOIs(s), ...listAdvanceFerosPOIs(s)];
  world.setOperationPOIs(markers(locked));
  world.setPosition(locked.position);
  assert.equal(transitionAdvanceFeros(locked, exogeni.id, 'cross').ok, false);
  assert.equal(world.arriveAtPassage(skyway), false);
  assert.deepEqual(world.getPosition(), locked.position);
  let state = reload(open);
  world.setStoryContext(state);
  world.setOperationPOIs(markers(state));
  assert.equal(world.arriveAtPassage(exogeni), false);
  assert.equal(world.arriveAtPassage({ x: NaN, z: -17 }), false);
  assert.equal(world.arriveAtPassage(world.zone.spawn), false);
  world.colliders.push({ kind: 'circle', ...point(skyway), radius: .1 });
  assert.equal(world.arriveAtPassage(skyway), false);
  world.colliders.pop();
  assert.deepEqual(world.getPosition(), open.position);
  for (const [from, to] of [[exogeni, skyway], [skyway, exogeni]]) {
    assert.equal(world.interact()?.id, from.id);
    const result = transitionAdvanceFeros(state, from.id, 'cross');
    assert.ok(result.ok);
    world.setMode('menu');
    queued(world, to);
    assert.equal(world.arriveAtPassage(result.destination), true);
    world.setMode('explore');
    stable(world, point(to));
    assert.equal(world.getNearby()?.id, to.id);
    assert.equal(world.arriveAtPassage(result.destination), false, 'a repeated confirmation must not transport again');
    state = reload({ ...state, position: world.getPosition() });
    assert.deepEqual(state, { ...open, position: point(to) });
  }
  // A newly occupied anchor uses the actual nearby marker instead of
  // transporting the commando into scenery or silently recovering elsewhere.
  world.colliders.push({ kind: 'circle', ...point(skyway), radius: .1 });
  world.setOperationPOIs(markers(state));
  const live = world.operationPois.find(p => p.id === skyway.id);
  assert.ok(distance(live, skyway) > .1);
  assert.ok(world.arriveAtPassage(skyway));
  stable(world, point(live));
});

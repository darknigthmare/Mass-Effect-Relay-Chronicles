import test from 'node:test';
import assert from 'node:assert/strict';
import { ARMAX_FIGHTERS as roster } from '../src/armax-data.js';
import { createArmaxMatch, pauseArmaxMatch, stepArmaxMatch, nextArmaxRound } from '../src/armax-engine.js';
import { armaxRepertoire } from '../src/armax-moves.js';

const deploy = { attack: 'S2' };
const strike = { attack: 'L', down: true };

function setup(owner = 1, index = 0) {
  const fighters = [roster[index], roster[index]];
  fighters[owner] = roster[3];
  const state = createArmaxMatch({ fighters, repertoire: true, mode: 'training' });
  const keela = state.players[owner],
    defender = state.players[1 - owner];
  const count = (frames = 1, hit = {}, cast = {}) => {
    for (let i = 0; i < frames; i++) stepArmaxMatch(state, owner === 1 ? [hit, cast] : [cast, hit]);
  };
  count(1, {}, deploy);
  count(30);
  const drone = state.projectiles[0];
  assert.equal(drone.move.effect, 'drone');
  assert.equal(drone.hp, 1);
  assert.equal(drone.armed, 29);
  assert.equal(drone.x, defender.x);
  return { state, keela, defender, drone, count };
}

test('a real grounded low destroys the warned drone from either side without awarding fighter damage, meter or a combo', () => {
  for (const side of [0, 1]) {
    for (let i = 0; i < roster.length; i++) {
      const { state, keela, defender, drone, count } = setup(side, i);
      const startup = armaxRepertoire(defender.profile.id).normalMoves.find(
        (move) => move.input === '2L',
      ).startupFrames;
      count(1, strike);
      count(startup - 1);
      assert.equal(drone.hp, 1);
      count(1);
      assert.equal(drone.hp, 0);
      assert.equal(drone.destroyed, true);
      assert.equal(state.projectiles.length, 0);
      assert.equal(defender.action.contacted, true);
      assert.equal(defender.action.hit, false);
      assert.equal(keela.kit.cooldown, 180);
      assert.equal(keela.kit.devices, 0);
      assert.deepEqual(keela.kit.droneDestroyed, { id: drone.id, x: drone.x, y: drone.y, frames: 20 });
      assert.match(state.lastEvent, /Drone détruit/);
      count(30);
      assert.equal(keela.kit.droneDestroyed, null);
      for (const p of state.players) {
        assert.equal(p.meter, 0);
        assert.equal(p.combo, null);
        assert.equal(p.hp, p.profile.life);
        assert.equal(p.shield, p.profile.shield);
      }
    }
  }
});

test('the last warning tick counts, normal release and expiry never trigger destruction feedback', () => {
  const startup = armaxRepertoire(roster[0].id).normalMoves.find((move) => move.input === '2L').startupFrames;
  for (const delay of [0, 1]) {
    const { count, drone, defender, keela } = setup();
    count(drone.armed - startup - 1 + delay);
    count(1, strike);
    count(startup);
    assert.equal(drone.destroyed === true, !delay);
    assert.equal(keela.kit.cooldown, delay ? 0 : 180);
    assert.equal(defender.shield, defender.profile.shield - delay * drone.move.damage);
  }
  for (const input of [{ attack: 'L' }, { attack: 'throw' }, { guard: true }, { down: true }]) {
    const { count, drone, keela } = setup();
    count(1, input);
    count(42);
    assert.equal(drone.destroyed, undefined);
    assert.equal(keela.kit.cooldown, 0);
  }
  const { count, defender, drone, keela } = setup();
  defender.x -= 2;
  count(1, strike);
  count(40);
  assert.equal(drone.destroyed, undefined);
  assert.equal(keela.kit.cooldown, 0);
  assert.equal(defender.shield, defender.profile.shield);
});

test('destruction cooldown and feedback freeze on pause, block a premature redeployment and expire in combat time', () => {
  const { state, count, keela } = setup();
  count(1, strike);
  for (let i = 0; i < 20 && !keela.kit.cooldown; i++) count();
  pauseArmaxMatch(state);
  const frozen = structuredClone(state);
  count(200, {}, deploy);
  assert.deepEqual(state, frozen);
  pauseArmaxMatch(state, false);
  count(50);
  count(1, {}, deploy);
  count(10);
  assert.equal(keela.action, null);
  assert.equal(state.projectiles.length, 0);
  count(119);
  assert.equal(keela.kit.cooldown, 0);
  count(1, {}, deploy);
  assert.equal(keela.action.effect, 'drone');
  count(30);
  state.roundFrames = 1;
  count();
  assert.equal(state.projectiles.length, 0);
  assert.equal(nextArmaxRound(state), true);
  assert.equal(state.players[1].kit.devices, 0);
  assert.equal(state.players[1].kit.cooldown, 0);
});

test('Keela returning to reserve keeps the device cooldown without passing it on to a teammate', () => {
  const state = createArmaxMatch({
    fighters: [roster[0], roster[3]],
    partners: [roster[1], roster[2]],
    teamMode: 'hybrid',
    mode: 'training',
    repertoire: true,
  });
  const keela = state.players[1];
  keela.meter = 25;
  stepArmaxMatch(state, [{}, deploy]);
  for (let i = 0; i < 30; i++) stepArmaxMatch(state);
  stepArmaxMatch(state, [strike, {}]);
  for (let i = 0; i < 40; i++) stepArmaxMatch(state);
  const remaining = keela.kit.cooldown;
  assert.ok(remaining > 0);
  stepArmaxMatch(state, [{}, { team: 'tag' }]);
  for (let i = 0; i < 44; i++) stepArmaxMatch(state);
  assert.equal(state.teams[1].partner, keela);
  assert.equal(keela.kit.cooldown, remaining - 45);
  assert.equal(state.players[1].kit.cooldown, 0);
  assert.equal(state.players[1].kit.devices, 0);
  assert.equal(state.projectiles.length, 0);
});

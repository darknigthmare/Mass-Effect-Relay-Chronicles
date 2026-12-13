import test from 'node:test';
import assert from 'node:assert/strict';
import { ARMAX_FIGHTERS, ARMAX_STAGES } from '../src/armax-data.js';
import { ARMAX_BOSSES } from '../src/armax-expansion-data.js';
import { lobbyMarkup, selectedDuel } from '../src/armax-lobby.js';
import { createLocalOpponent } from '../src/armax-local.js';
import { armaxCPUInput, createArmaxMatch, nextArmaxRound, stepArmaxMatch } from '../src/armax-engine.js';

const fighters = ARMAX_FIGHTERS.slice(0, 2);
const duel = (repertoire = false) => createArmaxMatch({ fighters, mode: 'local', repertoire });

function press(local, code, repeat = false) {
  let stopped = false,
    prevented = false;
  const used = local.keydown({
    code,
    repeat,
    preventDefault() {
      prevented = true;
    },
    stopImmediatePropagation() {
      stopped = true;
    },
  });
  assert.equal(stopped, used);
  assert.equal(prevented, used);
  return used;
}

test('local lobby allows both players to choose independently, including mirror matches and every stage', () => {
  const selection = { mode: 'local', rules: 'classic', player: fighters[0].id, opponent: fighters[0].id };
  for (const stage of ARMAX_STAGES) {
    selection.stage = stage.id;
    const { opponent, stageId } = selectedDuel(selection);
    assert.equal(opponent.id, selection.player);
    assert.equal(stageId, stage.id);
  }
  const markup = lobbyMarkup(selection, null, '');
  assert.match(markup, /<select name="stage">/);
  assert.match(markup, /<select name="opponent">/);
  assert.match(markup, /data-armax="guide-p2"/);
  assert.doesNotMatch(markup, /name="dummy"/);
  assert.doesNotMatch(lobbyMarkup({ ...selection, mode: 'cpu' }, null, ''), /guide-p2/);
  assert.throws(() => createArmaxMatch({ fighters: [fighters[0], ARMAX_BOSSES[0]], mode: 'local' }), TypeError);
});

test('the shared keyboard reserves arrows and right Shift for P2, without capturing P1 or pause', () => {
  const local = createLocalOpponent(),
    state = duel();
  for (const code of ['KeyW', 'KeyS', 'KeyA', 'KeyQ', 'KeyZ', 'KeyD', 'KeyJ', 'ShiftLeft', 'Space', 'Escape']) {
    assert.equal(press(local, code), false);
  }
  for (const code of ['ArrowUp', 'ArrowLeft', 'ShiftRight']) assert.equal(press(local, code), true);
  const input = local.consume({}, state);
  assert.ok(input.jump && input.left && input.guard);
  assert.equal(local.consume({}, state).jump, false);
  local.keyup({ code: 'ArrowLeft' });
  assert.equal(local.consume({}, state).left, false);
  local.reset();
  press(local, 'ArrowUp', true);
  assert.equal(local.consume({}, state).jump, false);
  assert.equal(local.consume({}, state).guard, false);
});

test('each numeric row has all attacks and releases held S3 on keyup, with a classic mode restriction', () => {
  const local = createLocalOpponent(),
    state = duel(true);
  const buttons = ['L', 'M', 'H', 'S', 'S2', 'S3', 'S4', 'super', 'throw'];
  for (const row of ['Digit', 'Numpad']) {
    for (const [i, button] of buttons.entries()) {
      const code = row + (i + 1);
      assert.equal(press(local, code), true);
      assert.equal(local.consume({}, state).attack, button);
      assert.equal(local.consume({}, state).holdSpecial, button === 'S3');
      press(local, code, true);
      assert.equal(local.consume({}, state).attack, null);
      local.keyup({ code });
      assert.equal(local.consume({}, state).holdSpecial, false);
    }
  }
  press(local, 'Digit1');
  press(local, 'Numpad2');
  assert.equal(local.consume({}, state).attack, 'throw');
  local.reset();
  press(local, 'Digit5');
  assert.equal(local.consume({}, duel()).attack, null);
});

test('P2 can enter 214S facing left across keyboard and pad, and clearing inputs cancels the motion', () => {
  const local = createLocalOpponent(),
    state = duel(true);
  assert.equal(state.players[1].facing, -1);
  for (const reset of [false, true]) {
    press(local, 'ArrowDown');
    local.consume({}, state);
    local.consume({ right: true }, state);
    local.keyup('ArrowDown');
    if (reset) local.reset();
    const input = local.consume({ right: true, attack: 'S' }, state);
    assert.equal(input.attack, reset ? 'S' : 'S2');
  }
});

test('local duels advance both players without AI, preserving both rounds and the final winner', () => {
  const local = createLocalOpponent(),
    state = duel();
  for (let round = 1; round <= 2; round++) {
    assert.equal(state.round, round);
    assert.deepEqual(armaxCPUInput(state), {});
    press(local, 'ArrowLeft');
    for (let i = 0; i < 45; i++) stepArmaxMatch(state, [{ right: true }, local.consume({}, state)]);
    local.keyup('ArrowLeft');
    assert.ok(state.players[0].x > -1 && state.players[1].x < 1);
    Object.assign(state.players[0], { hp: 1, shield: 0, shieldDelay: 300 });
    press(local, 'Numpad1');
    for (let i = 0; i < 8; i++) stepArmaxMatch(state, [{}, local.consume({}, state)]);
    assert.equal(state.wins[1], round);
    local.reset();
    if (round === 1) assert.equal(nextArmaxRound(state), true);
  }
  assert.equal(state.result.winner, 1);
  assert.equal(state.result.reason, 'KO_final');
});

test('a short diagonal strike uses the direction at keydown even when both keys are released before the next frame', () => {
  const local = createLocalOpponent(),
    state = duel();
  for (const code of ['ArrowDown', 'ArrowLeft', 'Digit1']) press(local, code);
  for (const code of ['Digit1', 'ArrowLeft', 'ArrowDown']) local.keyup(code);
  const command = local.consume({}, state);
  assert.equal(command.attack, 'L');
  assert.ok(command.left && command.down);
  const released = local.consume({}, state);
  assert.ok(!released.left && !released.down && !released.attack);
});

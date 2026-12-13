import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ARMAX_FIGHTERS } from '../src/armax-data.js';
import { ARMAX_BOSSES, ARMAX_ENEMIES } from '../src/armax-expansion-data.js';
import { createArmaxMatch, stepArmaxMatch } from '../src/armax-engine.js';
import { armaxRepertoire } from '../src/armax-moves.js';

const design = JSON.parse(readFileSync(new URL('../DLC/LesDettesDeNacre/nacre_roster_design.json', import.meta.url)));
const moves = (kit) => [...kit.normalMoves, kit.command, kit.throw, ...kit.specials, kit.super];
const spec = (move) => [
  move.name,
  move.input,
  move.damage,
  move.startupFrames,
  move.activeFrames,
  move.recoveryFrames,
  move.guard,
  move.meterCost ?? 0,
];

test('Nacre repertoire covers the ten original fighters and excludes encounters', () => {
  assert.equal(design.fighters.length, 10);
  assert.deepEqual(new Set(ARMAX_FIGHTERS.map((p) => p.id)), new Set(design.fighters.map((p) => p.id)));
  for (const profile of [...ARMAX_BOSSES, ...ARMAX_ENEMIES]) assert.equal(armaxRepertoire(profile.id), null);
});

// Mirror every input to exercise relative directions from either side of the arena.
function launch(profile, side, move, attack, direction) {
  const state = createArmaxMatch({ fighters: [profile, profile], mode: 'training', repertoire: true });
  const actor = state.players[side],
    target = state.players[1 - side];
  const press = (input) => stepArmaxMatch(state, side === 0 ? [input, {}] : [{}, input]);
  const label = `${profile.name} / P${side + 1} / ${direction ?? ''}${attack} / ${move.name}`;

  if (direction === 'j') press({ jump: true });
  if (move.kind === 'shield') actor.shield = 0;
  if (move.kind === 'stance') actor.kit.anchor = 1;
  if (['reload', 'remote_trigger', 'self_cleanup', 'recall'].includes(move.kind)) {
    // Spend a charge or place a device, then allow the first action to recover.
    press({ attack: 'S' });
    for (let i = 0; i < 90; i++) stepArmaxMatch(state);
  }
  if (attack === 'throw') {
    actor.x = 0;
    target.x = actor.facing * 0.68;
  }
  actor.meter = 100;
  const forward = side === 0 ? 'right' : 'left',
    back = side === 0 ? 'left' : 'right';
  const input = { attack, down: direction === '2' };
  if (direction === '4') input[back] = true;
  if (direction === '6') input[forward] = true;
  press(input);

  const action = actor.action;
  assert.ok(action, label);
  assert.deepEqual(
    [
      action.name,
      action.commandId,
      action.damage,
      action.startup,
      action.active,
      action.recovery,
      action.level,
      action.cost,
    ],
    spec(move),
    label,
  );
  assert.equal(actor.meter, 100 - (move.meterCost ?? 0), label);
  if (attack === 'throw') {
    for (let i = 0; i < move.startupFrames + 10; i++) stepArmaxMatch(state);
    assert.equal(target.shield + target.hp, profile.shield + profile.life - move.damage, label);
    assert.equal(Math.sign(target.x - actor.x), (side === 0 ? 1 : -1) * (direction === '4' ? -1 : 1), label);
  }
}

for (const fighter of design.fighters) {
  test(`${fighter.name} — all 16 moves match the roster and start from both sides`, () => {
    const profile = ARMAX_FIGHTERS.find((p) => p.id === fighter.id);
    const catalogue = armaxRepertoire(fighter.id);
    assert.equal(moves(catalogue).length, 16);
    assert.deepEqual(moves(catalogue).map(spec), moves(fighter).map(spec));
    for (const side of [0, 1]) {
      for (const move of [...fighter.normalMoves, fighter.command]) {
        launch(profile, side, move, move.input[1], move.input[0]);
      }
      // The opposite direction should still give a normal, not the command.
      const [direction, button] = fighter.command.input;
      const normal = fighter.normalMoves.find((move) => move.input === '5' + button);
      launch(profile, side, normal, button, direction === '4' ? '6' : '4');
      for (const direction of ['4', '6']) launch(profile, side, fighter.throw, 'throw', direction);
      fighter.specials.forEach((move, i) => launch(profile, side, move, ['S', 'S2', 'S3', 'S4'][i]));
      launch(profile, side, fighter.super, 'super');
    }
  });
}

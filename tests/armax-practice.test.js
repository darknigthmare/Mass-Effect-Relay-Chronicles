import test from 'node:test';
import assert from 'node:assert/strict';
import { createMotionBuffer, createPracticeTape } from '../src/armax-practice.js';
import roster from '../DLC/LesDettesDeNacre/nacre_roster_design.json' with { type: 'json' };

test('all Nacre motions select the correct slot in either direction, including repeated down and double quarters', () => {
  for (const fighter of roster.fighters)
    for (const facing of [1, -1]) {
      for (const [i, move] of [...fighter.specials, fighter.super].entries()) {
        const motion = createMotionBuffer();
        let tick = 0;
        for (const digit of move.input.slice(0, -1)) {
          const dx = (((Number(digit) - 1) % 3) - 1) * facing;
          motion.sample({ left: dx < 0, right: dx > 0, down: Number(digit) < 4 }, facing, tick++, fighter);
          motion.sample({}, facing, tick++, fighter);
        }
        assert.equal(motion.sample({ attack: 'S' }, facing, tick, fighter).attack, ['S', 'S2', 'S3', 'S4', 'super'][i]);
        assert.equal(motion.sample({ attack: 'S' }, facing, tick + 1, fighter).attack, 'S');
      }
    }
});
test('held down, interruptions and expired inputs cannot trigger a double tap', () => {
  const kit = roster.fighters[0],
    motion = createMotionBuffer();
  const down = (t) => motion.sample({ down: true }, 1, t, kit);
  const attack = (t) => motion.sample({ attack: 'S' }, 1, t, kit).attack;
  down(1);
  down(2);
  assert.equal(attack(3), 'S');
  down(4);
  motion.clear();
  down(5);
  assert.equal(attack(6), 'S');
  down(7);
  motion.sample({}, 1, 8, kit);
  down(9);
  assert.equal(attack(25), 'S');
});
test('practice tape captures the second side for five seconds and replays exact input copies', () => {
  const tape = createPracticeTape();
  tape.play();
  assert.equal(tape.mode, 'idle');
  tape.record();
  const input = { attack: 'S3' };
  assert.deepEqual(tape.inputs(input), [{}, input]);
  input.attack = 'L';
  for (let i = 1; i < 300; i++) tape.inputs({});
  assert.equal(tape.mode, 'idle');
  assert.equal(tape.length, 300);
  tape.play();
  const first = tape.inputs(input);
  assert.deepEqual(first, [{ attack: 'L' }, { attack: 'S3' }]);
  first[1].attack = 'H';
  for (let i = 1; i < 300; i++) tape.inputs({});
  assert.equal(tape.inputs({})[1].attack, 'S3');
  tape.stop();
  assert.deepEqual(tape.inputs({}, 'low'), [{}, { guard: true, down: true }]);
  tape.record();
  assert.equal(tape.length, 0);
});

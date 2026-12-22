import test from 'node:test';
import assert from 'node:assert/strict';
import { ARMAX_FIGHTERS as fighters } from '../src/armax-data.js';
import { ARMAX_BOSSES } from '../src/armax-expansion-data.js';
import { createArmaxOpponent } from '../src/armax-difficulty.js';
import {
  armaxCPUInput,
  createArmaxMatch,
  stepArmaxMatch,
  nextArmaxRound,
  pauseArmaxMatch,
} from '../src/armax-engine.js';

const duel = (index = 0, options = {}) =>
  createArmaxMatch({
    fighters: [fighters[0], fighters[index]],
    partners: [fighters[4], fighters[index === 5 ? 2 : 5]],
    ...options,
  });
const close = (s, distance = 0.66) => {
  s.players[0].x = 0;
  s.players[1].x = distance;
  return s;
};

function firstInput(state, cpu, limit = 40) {
  for (let i = 0; i < limit; i++) {
    const command = cpu(state);
    if (Object.keys(command).length) return command;
    stepArmaxMatch(state);
  }
  assert.fail('The opponent stayed idle');
}

test('standard and unknown levels are the existing controller, with encounters and local duels isolated', () => {
  for (const level of [undefined, 'standard', 'other', '__proto__'])
    assert.equal(createArmaxOpponent(level), armaxCPUInput);
  for (const level of ['easy', 'veteran']) {
    const cpu = createArmaxOpponent(level);
    const boss = createArmaxMatch({ fighters: [fighters[0], ARMAX_BOSSES[2]] });
    for (let i = 0; i < 150; i++) {
      const input = cpu(boss);
      assert.deepEqual(input, armaxCPUInput(boss));
      stepArmaxMatch(boss, [{}, input]);
    }
    for (const mode of ['training', 'local']) {
      const s = duel(3, { mode });
      for (let i = 0; i < 40; i++) {
        assert.deepEqual(cpu(s), {});
        stepArmaxMatch(s);
      }
    }
  }
});

test('decision delays use simulation time, reset on a new round and never consult a rival buffer', () => {
  for (const [level, delay] of [
    ['easy', 18],
    ['veteran', 5],
  ]) {
    const s = duel(7),
      cpu = createArmaxOpponent(level);
    Object.defineProperty(s.players[0], 'buffer', {
      get() {
        throw new Error('private input');
      },
      configurable: true,
      enumerable: false,
    });
    for (let i = 0; i <= delay; i++) {
      s.frame = i;
      const before = JSON.stringify(s);
      assert.deepEqual(cpu(s), i === delay ? { left: true } : {});
      assert.equal(JSON.stringify(s), before);
    }
    delete s.players[0].buffer;
    pauseArmaxMatch(s);
    assert.deepEqual(cpu(s), {});
    pauseArmaxMatch(s, false);
    s.hitstop = 1;
    assert.deepEqual(cpu(s), {});
    stepArmaxMatch(s);
    s.players[0].hp = 0;
    stepArmaxMatch(s);
    assert.equal(s.phase, 'round-over');
    assert.deepEqual(cpu(s), {});
    assert.ok(nextArmaxRound(s));
    const start = s.frame;
    assert.deepEqual(firstInput(s, cpu), { left: true });
    assert.equal(s.frame - start, delay);
  }
});

test('the veteran defends both heights after seeing a strike, escapes some throws and still loses to a quick jab', () => {
  for (const down of [true, false]) {
    const s = close(duel(), 1.82),
      cpu = createArmaxOpponent('veteran');
    for (let i = 0; i < 16; i++) {
      const input = cpu(s);
      if (i < 6) assert.ok(!input.guard);
      if (i === 15) assert.deepEqual(input, { guard: true, down });
      stepArmaxMatch(s, [i ? {} : { attack: 'H', down }, input]);
    }
    assert.equal(s.players[1].lastHit, 'block');
  }
  for (const [level, attack, result] of [
    ['veteran', 'throw', 'Déprojection'],
    ['easy', 'throw', 'Saisie'],
    ['veteran', 'L', 'Frappe légère'],
  ]) {
    const s = close(duel()),
      cpu = createArmaxOpponent(level);
    for (let i = 0; i < 17; i++) {
      const input = cpu(s);
      if (input.attack === 'throw') assert.ok(s.throwPending?.remaining <= 4);
      stepArmaxMatch(s, [i ? {} : { attack }, input]);
    }
    assert.ok(s.lastEvent.includes(result), s.lastEvent);
  }
});

test('both corners allow the veteran to leave, block a long shot and resume the approach', () => {
  for (const repertoire of [false, true])
    for (const direction of [-1, 1]) {
      const s = duel(7, { repertoire }),
        cpu = createArmaxOpponent('veteran');
      const [shooter, p] = s.players;
      Object.assign(shooter, { x: -6.5 * direction, facing: direction });
      Object.assign(p, { x: 6.5 * direction, facing: -direction });
      for (let i = 0; i < 190; i++) {
        const input = cpu(s);
        if (input.guard) assert.ok(s.projectiles.length > 0);
        stepArmaxMatch(s, [i ? {} : { attack: 'S' }, input]);
      }
      assert.equal(p.lastHit, 'block');
      assert.ok(p.shield < p.profile.shield && p.hp === p.profile.life);
      assert.ok(Math.abs(p.x) < 1);
    }
});

test('the veteran chains confirmed hits only, respecting a whiff or a late block', () => {
  for (const scenario of ['hit', 'block', 'miss']) {
    const s = close(duel()),
      cpu = createArmaxOpponent('veteran'),
      attacks = [];
    for (let i = 0; i < 25; i++) {
      if (i === 7 && scenario === 'miss') s.players[0].x = -3;
      const input = cpu(s);
      if (input.attack) attacks.push(input.attack);
      stepArmaxMatch(s, [{ guard: scenario === 'block' && i >= 7 }, input]);
    }
    assert.deepEqual(attacks, scenario === 'hit' ? ['L', 'M'] : ['L']);
  }
});

test('the veteran reads available salvos, reserves, devices, jumps and meter in the repertoire', () => {
  const first = (index, setup) => {
    const s = duel(index, { repertoire: true });
    setup(s, s.players[1]);
    const command = firstInput(s, createArmaxOpponent('veteran'));
    if (command.attack) {
      stepArmaxMatch(s, [{}, command]);
      assert.ok(s.players[1].action, 'must be legal in the engine');
    }
    return command;
  };
  assert.equal(first(0, (_, p) => (p.kit.salvos = 0)).attack, 'S4');
  assert.equal(
    first(8, (_, p) => {
      p.shield = 0;
      p.shieldDelay = 120;
    }).attack,
    'S',
  );
  assert.deepEqual(
    first(8, (_, p) => {
      p.shield = 0;
      p.specialCharges = 0;
    }),
    { left: true },
  );
  assert.equal(first(3, () => {}).attack, 'S2');
  assert.deepEqual(
    first(3, (_, p) => (p.kit.cooldown = 30)),
    { left: true },
  );
  assert.equal(
    first(4, (s, p) => {
      close(s);
      p.meter = 100;
    }).attack,
    'super',
  );
  assert.notEqual(
    first(4, (s, p) => {
      close(s, 1.2);
      p.meter = 100;
    }).attack,
    'super',
  );
  assert.notEqual(
    first(7, (s, p) => {
      close(s);
      p.meter = 99;
    }).attack,
    'super',
  );
  const s = close(duel(7, { repertoire: true }), 1.1),
    cpu = createArmaxOpponent('veteran');
  stepArmaxMatch(s, [{ jump: true }, cpu(s)]);
  assert.equal(firstInput(s, cpu).attack, 'S4');
});

test('tag and support spend normal coordination, never repeat during cooldown, and clear motion on swaps', () => {
  for (const teamMode of ['tag', 'assist']) {
    const s = duel(0, { teamMode, repertoire: true }),
      cpu = createArmaxOpponent('veteran'),
      p = s.players[1];
    p.hp = 450;
    p.meter = 25;
    const command = firstInput(s, cpu);
    assert.deepEqual(command, { team: teamMode });
    stepArmaxMatch(s, [{}, command]);
    assert.equal(p.meter, 0);
    p.meter = 100;
    for (let i = 0; i < 65; i++) {
      const input = cpu(s);
      assert.ok(!input.team);
      if (s.teams[1].tag) assert.deepEqual(input, {});
      stepArmaxMatch(s, [{}, input]);
    }
    assert.equal(s.players[1] === p, teamMode === 'assist');
    assert.ok(s.teams[1].cooldown > 0);
  }
  const s = duel(7, { teamMode: 'tag' }),
    cpu = createArmaxOpponent('veteran');
  assert.deepEqual(firstInput(s, cpu), { left: true });
  s.players[0].hp = 0;
  stepArmaxMatch(s);
  assert.ok(s.teams[0].tag.forced);
  assert.deepEqual(cpu(s), {});
});

test('sample bouts with all ten profiles show a faster veteran and a viable counter, without stat bonuses', () => {
  const run = (level, opponent, repertoire, attack) => {
    const s = duel(opponent, { repertoire }),
      cpu = createArmaxOpponent(level);
    for (let step = 0; step < 9000 && s.phase === 'playing'; step++) {
      const [player, enemy] = s.players;
      let input = {};
      if (attack && !player.hitstun && !player.blockstun && !player.action && !s.hitstop) {
        const distance = Math.abs(player.x - enemy.x);
        if (distance > (attack === 'L' ? 1.21 : 1.4)) input = player.x < enemy.x ? { right: true } : { left: true };
        else if (s.frame % (attack === 'L' ? 6 : 15) === 0) input = { attack };
      }
      stepArmaxMatch(s, [input, cpu(s)]);
    }
    assert.deepEqual(s.players[1].profile, fighters[opponent]);
    assert.equal(s.phase, 'round-over');
    return { frames: s.frame, winner: s.roundResult.winner };
  };
  for (const repertoire of [false, true]) {
    const duration = ['easy', 'standard', 'veteran'].map((level) =>
      fighters.reduce((total, _, index) => {
        const result = run(level, index, repertoire);
        assert.equal(result.winner, 1);
        return total + result.frames;
      }, 0),
    );
    assert.ok(duration[0] > duration[1] && duration[1] > duration[2], duration);
    const wins = (attack) =>
      fighters.filter((_, index) => run('veteran', index, repertoire, attack).winner === 1).length;
    const medium = wins('M'),
      light = wins('L');
    assert.ok(medium > light && light < 10);
  }
});

test('easy and veteran save coordination for a close duo, and wait during either side’s choreography', () => {
  for (const level of ['easy', 'veteran'])
    for (const teamMode of ['tag', 'hybrid']) {
      const s = close(duel(0, { teamMode, repertoire: true }));
      const cpu = createArmaxOpponent(level);
      const [rival, p] = s.players;
      p.meter = 200;
      let requested = false;
      for (let i = 0; i < 240 && !s.duo; i++) {
        const input = cpu(s);
        if (input.team === 'duo') {
          assert.equal(requested, false);
          requested = true;
        }
        assert.notEqual(input.attack, 'super');
        stepArmaxMatch(s, [{}, input]);
      }
      assert.ok(requested, level + ' ' + teamMode);
      assert.equal(s.duo.owner, 1);
      const frozen = s.frame;
      for (let n = 0; n < 72; n++) {
        assert.deepEqual(cpu(s), {});
        stepArmaxMatch(s);
        assert.equal(s.frame, frozen);
      }
      assert.equal(s.duo, null);
      assert.ok(rival.combo.damage >= 360);
      assert.ok(p.meter < 100);
      const other = close(duel(0, { teamMode }));
      other.players[0].meter = 200;
      stepArmaxMatch(other, [{ team: 'duo' }, {}]);
      for (let n = 0; n < 18; n++) stepArmaxMatch(other);
      assert.equal(other.duo.owner, 0);
      assert.deepEqual(cpu(other), {});
    }
});

test('the veteran conserves the individual super on neutral and special confirms unless the partner is out', () => {
  for (const teamMode of ['tag', 'hybrid'])
    for (const alive of [true, false]) {
      const s = close(duel(0, { teamMode }));
      const cpu = createArmaxOpponent('veteran');
      const [rival, p] = s.players;
      p.meter = 110;
      if (!alive) s.teams[1].partner.hp = 0;
      assert.equal(firstInput(s, cpu).attack, alive ? 'L' : 'super');
      p.action = { kind: 'S', hit: true };
      rival.hitstun = 18;
      rival.effectFrames = 8;
      assert.equal(cpu(s).attack, alive ? undefined : 'super');
    }
});

test('hybrid support at close range stays available, but a vulnerable withdrawal needs an opening', () => {
  for (const [gap, injured, expected] of [
    [0.75, false, 'assist'],
    [0.75, true, undefined],
    [3, true, 'tag'],
  ]) {
    const s = close(duel(0, { teamMode: 'hybrid' }), gap);
    s.players[1].meter = 25;
    if (injured) s.players[1].hp = 400;
    assert.equal(firstInput(s, createArmaxOpponent('veteran')).team, expected);
  }
});

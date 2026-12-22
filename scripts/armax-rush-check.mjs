// Each opening starts at full health. End-to-end series, including carried HP
// and checkpoint reloads, exercise the same inputs in tests/armax-rush.test.js.
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { ARMAX_FIGHTERS } from '../src/armax-data.js';
import { createArmaxMatch, armaxCPUInput, stepArmaxMatch } from '../src/armax-engine.js';
import { createArmaxRush, armaxRushEncounter, beginArmaxRushBattle } from '../src/armax-rush.js';

// Preserve the two lot 25 input policies for comparison.
export function originalInput([p, boss], adapt) {
  const dx = boss.x - p.x;
  const low = adapt && boss.encounterState.defense?.guard === 'high';
  const strike = !p.action && Math.abs(dx) < (low ? 1.2 : 1.45);
  return {
    right: dx > 0,
    left: dx < 0,
    down: low && strike,
    attack: strike ? (low ? 'L' : 'H') : null,
  };
}

// Alternate three standing normals with three crouching normals. Release
// forward before each press so repertoire characters also use neutral attacks.
// Probe a visible guard with a light, then hold back through the announced riposte.
export function variedPlan() {
  const sequence = ['H', '2M', 'L', '2H', 'M', '2L'];
  let next = 0;
  return (battle) => {
    const [p, boss] = battle.players;
    if (
      boss.encounterState.defense?.counter ||
      (boss.action?.counter && boss.action.frame <= boss.action.startup + boss.action.active)
    )
      return { guard: true };
    if (battle.hitstop || p.action || p.hitstun || p.blockstun) return {};
    const dx = boss.x - p.x;
    if (Math.abs(dx) > 1) return { right: dx > 0, left: dx < 0 };
    if (battle.frame % 6) return {};
    const guard = boss.encounterState.defense?.guard;
    if (guard) return { attack: 'L', down: guard === 'high' };
    const move = sequence[next++ % sequence.length];
    return { attack: move.at(-1), down: move.startsWith('2') };
  };
}

function simulate(fighter, repertoire, index, strategy) {
  const series = createArmaxRush(fighter.id, { repertoire, size: 20 });
  series.index = index;
  const battle = createArmaxMatch({ fighters: [fighter, armaxRushEncounter(series).opponent], repertoire });
  assert.ok(beginArmaxRushBattle(series, battle));
  const boss = battle.players[1];
  const play =
    strategy === 'varied' ? variedPlan() : (state) => originalInput(state.players, strategy === 'lowOnHighGuard');
  let counter = false;
  let pattern = false;
  for (let n = 0; n < 9000 && battle.phase === 'playing'; n++) {
    stepArmaxMatch(battle, [play(battle), armaxCPUInput(battle)]);
    if (boss.action?.counter) counter = true;
    if (boss.encounterState.defense?.pattern) pattern = true;
  }
  assert.notEqual(battle.phase, 'playing');
  return { won: battle.result?.winner === 0, counter, pattern };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const results = [];
  for (const strategy of ['heavy', 'lowOnHighGuard', 'varied']) {
    for (const repertoire of [false, true]) {
      for (const fighter of ARMAX_FIGHTERS) {
        const trials = Array.from({ length: 20 }, (_, i) => simulate(fighter, repertoire, i, strategy));
        results.push({
          strategy,
          repertoire,
          fighter: fighter.id,
          battles: trials.length,
          wins: trials.filter((t) => t.won).length,
          withCounter: trials.filter((t) => t.counter).length,
          withPattern: trials.filter((t) => t.pattern).length,
        });
      }
    }
  }
  console.log(JSON.stringify(results, null, 2));
}

// Compare two simple strategies on each independent opening, without touching saves.
// End-to-end series with carried HP and checkpoints live in tests/armax-rush.test.js.
import assert from 'node:assert/strict';
import { ARMAX_FIGHTERS } from '../src/armax-data.js';
import { createArmaxMatch, armaxCPUInput, stepArmaxMatch } from '../src/armax-engine.js';
import { createArmaxRush, armaxRushEncounter, beginArmaxRushBattle } from '../src/armax-rush.js';

function simulate(fighter, repertoire, index, adapt) {
  const series = createArmaxRush(fighter.id, { repertoire, size: 20 });
  series.index = index;
  const battle = createArmaxMatch({ fighters: [fighter, armaxRushEncounter(series).opponent], repertoire });
  assert.ok(beginArmaxRushBattle(series, battle));
  const [p, boss] = battle.players;
  let counter = false;
  for (let n = 0; n < 9000 && battle.phase === 'playing'; n++) {
    const dx = boss.x - p.x;
    const low = adapt && boss.encounterState.defense?.guard === 'high';
    const strike = !p.action && Math.abs(dx) < (low ? 1.2 : 1.45);
    stepArmaxMatch(battle, [
      {
        right: dx > 0,
        left: dx < 0,
        down: low && strike,
        attack: strike ? (low ? 'L' : 'H') : null,
      },
      armaxCPUInput(battle),
    ]);
    if (boss.action?.counter) counter = true;
  }
  assert.notEqual(battle.phase, 'playing');
  return { won: battle.result?.winner === 0, counter };
}

const results = [];
for (const strategy of ['heavy', 'lowOnHighGuard']) {
  for (const repertoire of [false, true]) {
    for (const fighter of ARMAX_FIGHTERS) {
      const trials = Array.from({ length: 20 }, (_, i) =>
        simulate(fighter, repertoire, i, strategy === 'lowOnHighGuard'),
      );
      results.push({
        strategy,
        repertoire,
        fighter: fighter.id,
        battles: trials.length,
        wins: trials.filter((t) => t.won).length,
        withCounter: trials.filter((t) => t.counter).length,
      });
    }
  }
}
console.log(JSON.stringify(results, null, 2));

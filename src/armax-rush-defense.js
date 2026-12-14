// A mobile boss remembers up to ten confirmed hits in this round, never inputs.
const memory = 10;
const maxGap = 150;
const guardFrames = 72;

export function resetRushDefense(state) {
  const boss = state.players[1];
  if (!boss.profile.encounter.stationary) {
    boss.encounterState.defense = { hits: [], at: 0, guard: null, until: 0, counter: false, pattern: false };
  }
}

// When a pair recurs, expect the contact which followed its last occurrence.
// This also recognises shifts between heights and overlapping pairs (AAA).
function forecast(hits) {
  if (hits.length < 3) return null;
  const [a, b] = hits.slice(-2);
  for (let i = hits.length - 3; i >= 0; i--) {
    if (hits[i].signature === a.signature && hits[i + 1].signature === b.signature) return hits[i + 2];
  }
  return null;
}

export function readRushHit(defense, frame, move, key) {
  const hits = defense.hits;
  if (move.level === 'throw' || frame - defense.at > maxGap) hits.length = 0;
  if (move.level !== 'throw') {
    hits.push({ signature: key + '-' + move.level, level: move.level });
    if (hits.length > memory) hits.shift();
  }
  const repeated = hits.length >= 2 && hits.at(-2).signature === hits.at(-1).signature;
  const expected = forecast(hits);
  defense.at = frame;
  defense.counter = false;
  defense.pattern = !!expected;
  defense.guard = null;
  // Low guard also covers mid attacks. Overheads and air attacks beat it.
  if (expected) defense.guard = ['mid', 'low'].includes(expected.level) ? 'low' : 'high';
  else if (repeated) defense.guard = move.level === 'low' ? 'low' : 'high';
  defense.until = frame + move.hitstun + guardFrames;
}

// A known pattern allows ONE return to the same guard after the riposte.
// Its startup and recovery stay vulnerable. A clean hit supersedes the plan.
export function beginRushCounter(defense, frame, move) {
  defense.at = frame;
  defense.counter = false;
  if (!defense.pattern) defense.guard = null;
  else defense.until = frame + move.startup + move.active + move.recovery + guardFrames;
  defense.pattern = false;
}

export function rushDefenseHint(boss, frame) {
  const defense = boss.encounterState?.defense;
  if (boss.action?.counter) {
    if (defense?.guard)
      return (
        'Riposte · bloquez puis frappez avant le retour en garde ' + (defense.guard === 'low' ? 'basse.' : 'haute.')
      );
    return 'Riposte · gardez ou reculez. Attaquez pendant la récupération.';
  }
  if (!defense || frame >= defense.until) return '';
  if (defense.counter) return 'Riposte imminente · gardez ou reculez.';
  const warning = defense.pattern ? 'Séquence reconnue · ' : '';
  if (defense.guard === 'high') return warning + 'Garde haute anticipée · frappez bas ou tentez une prise.';
  if (defense.guard === 'low')
    return warning + 'Garde basse anticipée · sautez et frappez en l’air ou tentez une prise.';
  return '';
}

export function rushDefenseInput(defense, frame) {
  if (!defense?.guard || frame >= defense.until) return null;
  if (defense.counter) return { attack: 'encounter' };
  return { guard: true, down: defense.guard === 'low' };
}

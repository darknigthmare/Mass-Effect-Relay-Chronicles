// Only mobile opponents in a boss series learn from confirmed contacts.
// They commit to one guard height and never inspect the player's next input.
export function resetRushDefense(state) {
  const boss = state.players[1];
  if (!boss.profile.encounter.stationary) {
    boss.encounterState.defense = { previous: null, at: 0, guard: null, until: 0, counter: false };
  }
}

export function readRushHit(defense, frame, move, key) {
  const signature = move.level === 'throw' ? null : key + '-' + move.level;
  const repeated = signature && signature === defense.previous && frame - defense.at <= 150;
  defense.previous = signature;
  defense.at = frame;
  defense.counter = false;
  defense.guard = repeated ? (move.level === 'low' ? 'low' : 'high') : null;
  defense.until = frame + move.hitstun + 72;
}

export function rushDefenseHint(boss, frame) {
  if (boss.action?.counter) return 'Riposte · gardez ou reculez. Attaquez pendant la récupération.';
  const defense = boss.encounterState?.defense;
  if (!defense || frame >= defense.until) return '';
  if (defense.counter) return 'Riposte imminente · gardez ou reculez.';
  if (defense.guard === 'high') return 'Garde haute anticipée · frappez bas ou tentez une prise.';
  if (defense.guard === 'low') return 'Garde basse anticipée · sautez et frappez en l’air ou tentez une prise.';
  return '';
}

export function rushDefenseInput(defense, frame) {
  if (!defense?.guard || frame >= defense.until) return null;
  if (defense.counter) return { attack: 'encounter' };
  return { guard: true, down: defense.guard === 'low' };
}

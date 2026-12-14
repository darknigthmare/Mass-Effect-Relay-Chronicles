// Only react to a live hit, never to the name of a move or an empty shield.
// Lifetimes come from combat steps, so scrubbing, hitstop and a fresh round
// all paint correctly without a second clock or a history of previous poses.
function cue(kind, label, remaining, count = 0, damage = 0) {
  return { kind, label, remaining, count, damage };
}

function sideFeedback(state, side) {
  const player = state.players[side],
    rival = state.players[1 - side];
  const { action, hitstun, blockstun } = player;
  const { combo } = rival;

  // A delayed throw escape grants immunity only to the defender. Immediate
  // mutual releases don't identify a defender, so mark the shared event.
  if (state.lastEvent === 'Déprojection' && hitstun > 0 && hitstun <= 12 && rival.hitstun > 0) {
    if (player.throwImmune > hitstun) return cue('escape', 'Prise contrée', hitstun);
    if (rival.throwImmune <= rival.hitstun) return cue('release', 'Déprojection', hitstun);
    return null;
  }
  if (combo?.owner === side && combo.count >= 2 && combo.damage > 0 && rival.hitstun > 0)
    return cue('combo', 'Coups', rival.hitstun, combo.count, combo.damage);

  if (blockstun > 0 && player.lastHit === 'block') return cue('block', 'Garde', blockstun);
  if (!action) return null;
  const remaining = action.startup + action.active + action.recovery - action.frame;
  if (action.absorbed) return cue('absorb', 'Absorption', remaining);
  if (!action.contacted) return null;
  if (action.effect === 'projectile_parry') return cue('parry', 'Parade', remaining);
  if (action.effect === 'counter') return cue('counter', 'Contre', remaining);
  if (action.level === 'throw' && action.hit && combo?.owner === side && rival.hitstun > 0)
    return cue('throw', 'Prise', rival.hitstun, 0, combo.damage);
  return null;
}

export function combatFeedback(state, { challenge, hidden } = {}) {
  if (
    !state ||
    hidden ||
    challenge ||
    state.paused ||
    state.phase !== 'playing' ||
    state.duo ||
    state.throwPending ||
    state.finisherFrames
  )
    return [null, null];
  return [sideFeedback(state, 0), sideFeedback(state, 1)];
}

// The existing live region already announces contacts to screen readers.
export function combatFeedbackMarkup() {
  const panel = (side) => `<div class="armax-impact" data-feedback-side="${side}" hidden>
    <div class="armax-impact-title"><b data-feedback-count></b><span data-feedback-label></span></div>
    <small data-feedback-damage></small>
  </div>`;
  return `<div class="armax-combat-feedback" data-combat-feedback aria-hidden="true" hidden>${panel(0)}${panel(1)}</div>`;
}

export function paintCombatFeedback(root, state, options) {
  const layer = root.querySelector('[data-combat-feedback]');
  if (!layer) return;
  const cues = combatFeedback(state, options);
  const empty = !cues[0] && !cues[1];
  if (empty && layer.hidden) return;
  if (layer.hidden !== empty) layer.hidden = empty;
  for (const [i, notice] of cues.entries()) {
    const panel = layer.children[i];
    if (!notice) {
      if (!panel.hidden) panel.hidden = true;
      continue;
    }
    const { kind, label, remaining, count, damage } = notice;
    const signature = [kind, count, damage].join('/');
    if (panel.dataset.stamp !== signature) {
      panel.dataset.stamp = signature;
      panel.dataset.kind = kind;
      panel.querySelector('[data-feedback-label]').textContent = label;
      panel.querySelector('[data-feedback-count]').textContent = count ? String(count) : '';
      panel.querySelector('[data-feedback-damage]').textContent = damage ? damage + ' dégâts' : '';
    }
    const beat = state.hitstop ? 'impact' : remaining <= 4 ? 'end' : 'hold';
    if (panel.dataset.beat !== beat) panel.dataset.beat = beat;
    if (panel.hidden) panel.hidden = false;
  }
}

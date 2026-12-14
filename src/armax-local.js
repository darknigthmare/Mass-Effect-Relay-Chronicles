import { armaxRepertoire } from './armax-moves.js';
import { createMotionBuffer } from './armax-practice.js';

export const ARMAX_LOCAL_PADS =
  'Une manette seule commande J2. Avec deux manettes au départ, la première commande J1 et la seconde J2.';

export function localKeyGuide(repertoire, teamMode) {
  const action = teamMode === 'tag' ? 'Relais' : teamMode === 'assist' ? 'Assistance' : null;
  const columns = [
    ['Déplacement', 'ZQSD / WASD', 'Flèches'],
    ['Garde', 'Maj gauche', 'Maj droite'],
    ['Frappes', 'J · K · L', '1 · 2 · 3'],
    repertoire ? ['Spéciaux', 'U · P · G · H', '4 · 5 · 6 · 7'] : ['Spécial', 'U', '4'],
    ['Super', 'I', '8'],
    ['Prise', 'O', '9'],
  ];
  return `<div class="armax-local-keys">
    <table aria-label="Touches du duel local">
      <thead><tr><th scope="col">Clavier</th><th scope="col">J1</th><th scope="col">J2</th></tr></thead>
      <tbody>${columns
        .map(([label, a, b]) => `<tr><th scope="row">${label}</th><td>${a}</td><td>${b}</td></tr>`)
        .join('')}</tbody>
    </table>
    <p>${action ? `<strong>${action}</strong> · R pour J1, 0 pour J2 ou L3. ` : ''}
    <strong>Provocation</strong> · T pour J1, Retour arrière pour J2 ou R3.
    Échap pour la pause. J2 peut utiliser la rangée de chiffres ou le pavé numérique. ${ARMAX_LOCAL_PADS}</p>
  </div>`;
}

const directions = new Set(['ArrowLeft', 'ArrowRight', 'ArrowDown', 'ArrowUp', 'ShiftRight']);
const attacks = [null, 'L', 'M', 'H', 'S', 'S2', 'S3', 'S4', 'super', 'throw'];

// Use physical key codes so the number row works on AZERTY without Shift.
// Both rows can be in use at once, including on keyboards without Num Lock.
export function createLocalOpponent() {
  const held = new Set(),
    motion = createMotionBuffer();
  const digit = (n) => held.has('Digit' + n) || held.has('Numpad' + n);
  let jump = false,
    attack = null,
    call = false,
    taunt = false,
    activeId = null;

  function reset() {
    held.clear();
    jump = false;
    attack = null;
    call = taunt = false;
    activeId = null;
    motion.clear();
  }

  function keydown(event) {
    const { code } = event;
    const number = /^(?:Digit|Numpad)([1-9])$/.exec(code)?.[1];
    const partner = code === 'Digit0' || code === 'Numpad0';
    if (!number && !directions.has(code) && !partner && code !== 'Backspace') return false;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (event.repeat || held.has(code)) return true;
    held.add(code);
    if (code === 'ArrowUp') jump = true;
    if (partner) call = true;
    if (code === 'Backspace') taunt = true;
    if (number)
      attack = {
        button: digit(1) && digit(2) ? 'throw' : attacks[number],
        direction: new Set(held),
      };
    return true;
  }

  function consume(pad, state) {
    const direction = attack?.direction ?? held;
    const input = {
      left: direction.has('ArrowLeft') || !!pad.left,
      right: direction.has('ArrowRight') || !!pad.right,
      down: direction.has('ArrowDown') || !!pad.down,
      guard: direction.has('ShiftRight') || !!pad.guard,
      jump: jump || !!pad.jump,
      holdSpecial: digit(6) || !!pad.holdSpecial,
      attack: attack?.button ?? pad.attack ?? null,
    };
    const mode = state.teamMode;
    if ((mode === 'tag' || mode === 'assist') && (call || pad.team === mode)) input.team = mode;
    else if (taunt || pad.team === 'taunt') input.team = 'taunt';
    call = taunt = false;
    jump = false;
    attack = null;
    if (!state.repertoire) {
      if (['S2', 'S3', 'S4'].includes(input.attack)) input.attack = null;
      return input;
    }
    const actor = state.players[1];
    // A relay must not complete a motion started by the previous fighter.
    if (activeId !== actor.profile.id) {
      activeId = actor.profile.id;
      motion.clear();
    }
    return motion.sample(input, actor.facing, state.ticks, armaxRepertoire(actor.profile.id));
  }

  return { keydown, keyup: (event) => held.delete(event.code ?? event), consume, reset };
}

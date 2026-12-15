import { armaxRepertoire } from './armax-moves.js';
import { createMotionBuffer } from './armax-practice.js';

export const ARMAX_LOCAL_PADS =
  'Une manette seule commande J2. Avec deux manettes au départ, la première commande J1 et la seconde J2.';

// One order per simulation step, regardless of which device was sampled first.
// A hybrid team's primary action is always a relay. Assistance is explicit.
export function teamOrder(mode, ...commands) {
  const relay = mode === 'tag' || mode === 'hybrid';
  const primary = commands.includes('primary');
  if (relay && commands.includes('duo')) return 'duo';
  if (relay && (primary || commands.includes('tag'))) return 'tag';
  if (mode === 'hybrid' && commands.includes('secondary')) return 'assist';
  if ((mode === 'assist' || mode === 'hybrid') && (primary || commands.includes('assist'))) return 'assist';
  if (commands.includes('taunt')) return 'taunt';
}

export function localKeyGuide(repertoire, teamMode) {
  const relay = teamMode === 'tag' || teamMode === 'hybrid';
  const action = relay ? 'Relais' : teamMode === 'assist' ? 'Assistance' : null;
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
    ${teamMode === 'hybrid' ? '<strong>Soutien</strong> · E pour J1, touche à droite du 0 ou − du pavé pour J2 ou RT + L3. ' : ''}
    ${relay ? '<strong>Super duo</strong> · Y pour J1, = ou + du pavé pour J2 ou RT + R3. ' : ''}
    <strong>Provocation</strong> · T pour J1, Retour arrière pour J2 ou R3.
    Échap pour la pause. J2 peut utiliser la rangée de chiffres ou le pavé numérique. ${ARMAX_LOCAL_PADS}</p>
  </div>`;
}

const directions = new Set(['ArrowLeft', 'ArrowRight', 'ArrowDown', 'ArrowUp', 'ShiftRight']);
const attacks = [null, 'L', 'M', 'H', 'S', 'S2', 'S3', 'S4', 'super', 'throw'];
const teamKeys = new Map([
  ['Digit0', 'primary'],
  ['Numpad0', 'primary'],
  ['Minus', 'secondary'], // Key immediately right of 0. Labelled ")" on French AZERTY.
  ['NumpadSubtract', 'secondary'],
  ['Equal', 'duo'],
  ['NumpadAdd', 'duo'],
  ['Backspace', 'taunt'],
]);

// Use physical key codes so the number row works on AZERTY without Shift.
// Both rows can be in use at once, including on keyboards without Num Lock.
export function createLocalOpponent() {
  const held = new Set(),
    pending = new Set(),
    motion = createMotionBuffer();
  const digit = (n) => held.has('Digit' + n) || held.has('Numpad' + n);
  let jump = false,
    attack = null,
    activeId = null;

  function reset() {
    held.clear();
    jump = false;
    attack = null;
    pending.clear();
    activeId = null;
    motion.clear();
  }

  function keydown(event) {
    const { code } = event;
    const number = /^(?:Digit|Numpad)([1-9])$/.exec(code)?.[1];
    const command = teamKeys.get(code);
    if (!number && !directions.has(code) && !command) return false;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (event.repeat || held.has(code)) return true;
    held.add(code);
    if (code === 'ArrowUp') jump = true;
    if (command) pending.add(command);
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
    if (pending.size || pad.team) {
      const command = teamOrder(state.teamMode, pad.team, ...pending);
      if (command) input.team = command;
      pending.clear();
    }
    jump = false;
    attack = null;
    if (state.duo) {
      motion.clear();
      return {};
    }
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

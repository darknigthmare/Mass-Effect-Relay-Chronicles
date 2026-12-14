// The RPG's own controller stays blocked. Armax sends menu actions to its own
// visible controls only, and gives the fixed-step simulation plain input data.
import {
  createGamepadSampler,
  gamepadFocusNeighbor,
  gamepadFocusables,
  getGamepadScrollTarget,
  isGamepadFocusable,
} from './gamepad-controls.js';
import { teamOrder } from './armax-local.js';

const buttons = {
  A: 0,
  B: 1,
  X: 2,
  Y: 3,
  LB: 4,
  RB: 5,
  LT: 6,
  RT: 7,
  View: 8,
  Start: 9,
  L3: 10,
  R3: 11,
  Up: 12,
  Down: 13,
  Left: 14,
  Right: 15,
};
const practiceShortcuts = { X: 'close', Y: 'meter', A: 'record', B: 'play', RB: 'stop', LB: 'toggle' };
function combatButtons(pad) {
  const held = new Set();
  for (const [name, index] of Object.entries(buttons)) {
    const button = pad.buttons?.[index];
    if (button?.pressed || (button?.value ?? button) > 0.5) held.add(name);
  }
  const [x, y] = pad.axes || [];
  // Prefer the cross when both input sources are in use on the same axis.
  if (!held.has('Left') && !held.has('Right') && Math.abs(x) >= 0.45) held.add(x < 0 ? 'Left' : 'Right');
  if (!held.has('Up') && !held.has('Down') && Math.abs(y) >= 0.45) held.add(y < 0 ? 'Up' : 'Down');
  return held;
}

function attackFor(held, pressed, repertoire) {
  if (pressed('RB') || (held.has('X') && held.has('Y') && (pressed('X') || pressed('Y')))) return 'throw';
  if (pressed('LT')) return 'super';
  if (pressed('A')) return 'S';
  const alternate = repertoire && held.has('RT');
  if (pressed('X')) return alternate ? 'S2' : 'L';
  if (pressed('Y')) return alternate ? 'S3' : 'M';
  if (pressed('B')) return alternate ? 'S4' : 'H';
  return null;
}

function changeOption(select, delta) {
  const options = [...select.options].filter((option) => !option.disabled && !option.parentElement?.disabled);
  if (!options.length) return;
  const current = options.findIndex((option) => option.value === select.value);
  const next = options[(current + delta + options.length) % options.length];
  if (next.value === select.value) return;
  select.value = next.value;
  for (const type of ['input', 'change']) select.dispatchEvent(new Event(type, { bubbles: true }));
}

function createChannel() {
  const sampler = createGamepadSampler();
  let device = null,
    previous = new Set(),
    movement = {},
    attack = null,
    team = null,
    jump = false;

  function reset() {
    sampler.reset();
    device = null;
    previous.clear();
    movement = {};
    attack = null;
    team = null;
    jump = false;
  }

  function sample(pads, now, samplerMode) {
    const input = sampler.sample(pads, now, samplerMode);
    const identity = input.connected ? `${input.index}:${input.id}` : null;
    input.lost = device !== null && identity !== device;
    device = identity;
    return input;
  }

  function fight(pad, state, root, pause) {
    const held = combatButtons(pad);
    const pressed = (name) => held.has(name) && !previous.has(name);
    if (pressed('Start')) return pause(true);
    if (state.mode === 'training' && held.has('View')) {
      const key = Object.keys(practiceShortcuts).find(pressed);
      previous = held;
      movement = {};
      jump = false;
      attack = null;
      team = null;
      if (key) {
        const button = root.querySelector(`[data-armax="practice-${practiceShortcuts[key]}"]`);
        // Tape controls live in the closed lab while the arena has focus.
        // Exercises hide the tape itself and must keep the shortcuts disabled.
        const tape = button?.closest?.('[data-practice-tape]');
        if (tape ? !tape.hidden && !button.hidden && !button.disabled : isGamepadFocusable(button)) button.click();
      }
      return;
    }
    const left = held.has('Left'),
      right = held.has('Right');
    movement = { left: left && !right, right: right && !left, down: held.has('Down'), guard: held.has('LB') };
    if (state.repertoire && held.has('RT') && held.has('Y')) movement.holdSpecial = true;
    jump ||= pressed('Up') && !movement.down;
    attack = attackFor(held, pressed, state.repertoire) || attack;
    // RT is a modifier with no attack of its own. Releasing it while a stick
    // remains pressed must not produce a second call or a stray taunt.
    if (pressed('L3') || pressed('R3')) {
      const alternate = held.has('RT');
      team = teamOrder(
        state.teamMode,
        team,
        pressed('L3') && (alternate ? 'secondary' : 'primary'),
        pressed('R3') && (alternate ? 'duo' : 'taunt'),
      );
    }
    previous = held;
  }

  // A render may contain zero, one or several simulation steps. Keep a tap
  // until a step consumes it, while directions persist until released.
  function consume() {
    const result = { ...movement, jump, attack };
    if (team) result.team = team;
    team = null;
    jump = false;
    attack = null;
    return result;
  }

  return { sample, fight, consume, reset };
}

// One controller complements P1's keyboard. Two at launch follow browser order.
// Keep the surviving controller on its original side when the other disappears,
// including across the explicit pause, a trip to the guide or a new round.
function localPads(pads, seats) {
  const devices = pads
    .filter((pad) => pad && pad.connected !== false && pad.mapping === 'standard')
    .sort((a, b) => a.index - b.index);
  const assigned = seats.map((index) => devices.find((pad) => pad.index === index));
  const unassigned = devices.filter((pad) => !assigned.includes(pad));
  const order = devices.length === 1 ? [1, 0] : [0, 1];
  for (const side of order) {
    if (assigned[side] || !unassigned.length) continue;
    assigned[side] = unassigned.shift();
    seats[side] = assigned[side].index;
  }
  return assigned.map((pad) => (pad ? [pad] : []));
}

export function mountArmaxGamepad(root, { getMode, getState, pause }) {
  const doc = root.ownerDocument,
    win = doc.defaultView,
    channels = [createChannel(), createChannel()];
  let disposed = false,
    localMatch = null,
    seats = [null, null],
    screen = null,
    frame,
    lastTime = 0,
    marked = null;

  function markFocus(element) {
    marked?.removeAttribute('data-gamepad-focus');
    marked = element;
    marked?.setAttribute('data-gamepad-focus', '');
  }

  function reset() {
    for (const channel of channels) channel.reset();
    markFocus(null);
    lastTime = 0;
  }

  function menuAction(panel, mode, action) {
    const controls = gamepadFocusables(panel).filter((element) => element.getAttribute?.('role') !== 'tabpanel');
    const current = controls.includes(doc.activeElement) ? doc.activeElement : controls[0];
    const horizontal = ['left', 'right'].includes(action.direction);
    if (mode === 'guide' && (action.type === 'squad' || horizontal)) {
      const tabs = [...panel.querySelectorAll('[data-guide-tab]')];
      if (!tabs.length) return;
      const delta = action.delta ?? (action.direction === 'left' ? -1 : 1);
      const index = tabs.findIndex((tab) => tab.getAttribute('aria-selected') === 'true');
      const next = tabs[(index + delta + tabs.length) % tabs.length];
      next.click();
      markFocus(next);
      return;
    }
    if (mode === 'guide' && action.type === 'quick') return;
    if (mode === 'replay') {
      const shortcuts = { pause: 'toggle', quick: 'step', squad: action.delta < 0 ? 'prev' : 'next' };
      const command = shortcuts[action.type];
      if (command) {
        controls.find((element) => element.dataset.armax === 'replay-' + command)?.click();
        return;
      }
    }
    if (action.type === 'back' || action.type === 'pause') {
      if (mode === 'lab') {
        controls.find((element) => element.dataset.armax === 'practice-dismiss')?.click();
        return;
      }
      if (getState()?.paused && mode === 'match') return pause(false);
      if (action.type === 'pause') return;
      const back = mode === 'guide' ? 'guide-close' : mode === 'lobby' ? 'exit' : 'selection';
      controls.find((element) => element.dataset.armax === back)?.click();
      return;
    }
    if (!current) return;
    const delta = ['up', 'left'].includes(action.direction) ? -1 : 1;
    if (mode === 'replay' && current.name === 'replay-position' && horizontal) {
      // One second per press. X is reserved for advancing a single step.
      const before = current.value;
      current.stepUp(delta * 60);
      if (before !== current.value) current.dispatchEvent(new Event('input', { bubbles: true }));
    } else if (current.tagName === 'SELECT' && horizontal) {
      changeOption(current, delta);
    } else if (action.type === 'confirm') {
      current.click();
    } else {
      // Use tab order to reach controls in every column, even when horizontal
      // directions are reserved for changing a selection.
      const next = mode === 'match' && getState()?.paused
        ? gamepadFocusNeighbor(controls, current, action.direction)
        : controls[(controls.indexOf(current) + delta + controls.length) % controls.length];
      next.focus({ preventScroll: true });
      next.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
    }
    if (!disposed && panel.contains(doc.activeElement)) markFocus(doc.activeElement);
  }

  function update(now) {
    if (disposed) return;
    frame = win.requestAnimationFrame(update);
    if (doc.hidden || !doc.hasFocus()) return reset();
    const state = getState(),
      mode = getMode();
    const lab = mode === 'match' && state.mode === 'training' && !state.paused &&
      root.querySelector('.armax-lab-open [data-practice-menu]:not([hidden])');
    const context = lab ? 'lab' : mode === 'match' ? (state.paused ? 'pause' : state.phase) : mode;
    const local = state?.mode === 'local' ? state : null;
    if (context !== screen || local !== localMatch) {
      if (local !== localMatch) seats = [null, null];
      localMatch = local;
      reset();
      screen = context;
    }
    if (marked && doc.activeElement !== marked) markFocus(null);
    if (mode === 'loading') return;

    let pads = [];
    try {
      pads = Array.from(win.navigator.getGamepads?.() || []);
    } catch {
      /* Gamepad API unavailable. */
    }
    const playing = context === 'playing';
    // Each player arms independently after returning to neutral. Even if both
    // controllers confirm together, the menu receives at most one action.
    const groups = local ? localPads(pads, seats) : [pads];
    // The RPG's combat mapping exposes LB, RB and X as discrete menu actions.
    // They drive replay controls and guide tabs outside the fight channels.
    const samplerMode = playing ? 'blocked' : mode === 'replay' || mode === 'guide' ? 'combat' : 'menu';
    const samples = groups.map((group, i) => channels[i].sample(group, now, samplerMode));
    if (samples.some((sample) => sample.lost)) {
      reset();
      if (playing || lab) pause(true);
      return;
    }
    if (playing) {
      for (const [side, sample] of samples.entries()) {
        if (!sample.ready) continue;
        const pad = groups[side].find((device) => device?.index === sample.index);
        channels[side].fight(pad, state, root, pause);
        if (state.paused) return;
      }
      return;
    }
    const input =
      samples.find((s) => s.actions.length) || samples.find((s) => s.scroll) || samples.find((s) => s.ready);
    if (!input) return;
    const elapsed = lastTime ? Math.min(now - lastTime, 100) : 0;
    lastTime = now;
    const method = doc.documentElement.dataset;
    if (input.actions.length || input.scroll) method.inputMethod = 'gamepad';
    if (method.inputMethod !== 'gamepad') return;
    const panel = lab || root.querySelector(mode === 'match' ? '.armax-match-overlay' : '.armax-screen');
    if (!panel) return;
    if (!marked && panel.contains(doc.activeElement)) markFocus(doc.activeElement);
    if (!input.actions.length && !input.scroll) return;
    if (input.actions.length) menuAction(panel, lab ? 'lab' : mode, input.actions[0]);
    else {
      const page = mode === 'guide' ? panel.querySelector?.('.armax-guide-page:not([hidden])')
        : lab && panel.querySelector?.('.practice-body');
      (page || getGamepadScrollTarget(panel, doc.activeElement))?.scrollBy({
        top: input.scroll * elapsed * 0.52,
        behavior: 'instant',
      });
    }
  }

  function consume(side = 0) {
    return channels[side].consume();
  }
  function dispose() {
    disposed = true;
    localMatch = null;
    win.cancelAnimationFrame(frame);
    reset();
  }
  frame = win.requestAnimationFrame(update);
  return { consume, reset, dispose };
}

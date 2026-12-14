import test from 'node:test';
import assert from 'node:assert/strict';
import { mountArmaxGamepad } from '../src/armax-gamepad.js';

function controller(pressed = [], axes = [], extra = {}) {
  return {
    id: 'Pad',
    index: 0,
    connected: true,
    mapping: 'standard',
    axes,
    buttons: Array.from({ length: 17 }, (_, i) => ({
      pressed: pressed.includes(i),
      value: pressed.includes(i) ? 1 : 0,
    })),
    ...extra,
  };
}

function harness(mode = 'match') {
  let callback,
    now = 0,
    pads;
  const win = {
    requestAnimationFrame(fn) {
      callback = fn;
      return 1;
    },
    cancelAnimationFrame() {
      callback = null;
    },
    navigator: {
      getGamepads() {
        if (pads instanceof Error) throw pads;
        return pads;
      },
    },
  };
  const doc = { defaultView: win, documentElement: { dataset: {} }, hasFocus: () => true };
  const ui = { mode, state: { phase: 'playing', paused: false, repertoire: false }, doc, pauses: [] };
  const panel = (controls) => ({
    controls,
    querySelectorAll: (selector) => selector === '[data-guide-tab]'
      ? controls.filter((item) => item.dataset.guideTab)
      : controls,
    contains: (element) => controls.includes(element),
  });
  ui.overlay = panel([]);
  ui.screen = panel([]);
  ui.lab = panel([]);
  ui.button = (name, props = {}) => ({
    dataset: { armax: name },
    tagName: 'BUTTON',
    clicks: 0,
    attrs: new Set(),
    tabIndex: 0,
    focus() {
      doc.activeElement = this;
    },
    scrollIntoView() {},
    setAttribute(name) {
      this.attrs.add(name);
    },
    removeAttribute(name) {
      this.attrs.delete(name);
    },
    click() {
      this.clicks++;
    },
    ...props,
  });
  const root = {
    ownerDocument: doc,
    querySelector(s) {
      if (s === '.armax-screen') return ui.screen;
      if (s === '.armax-match-overlay') return ui.overlay;
      if (s === '.armax-lab-open [data-practice-menu]:not([hidden])') return ui.labOpen ? ui.lab : null;
      return ui.screen.controls.find((item) => s === `[data-armax="${item.dataset.armax}"]`);
    },
  };
  const pad = mountArmaxGamepad(root, {
    getMode: () => ui.mode,
    getState: () => ui.state,
    pause(value) {
      ui.pauses.push(value);
      ui.state.paused = value;
      pad.reset();
    },
  });
  ui.poll = (devices = [controller()]) => {
    pads = devices;
    callback((now += 16));
  };
  ui.press = (buttons, axes) => ui.poll([controller(buttons, axes)]);
  ui.running = () => !!callback;
  return Object.assign(ui, pad);
}

test('Armax keeps one jump and one attack until the next simulation step, without auto-repeat', () => {
  const pad = harness();
  pad.poll();
  pad.press([2], [0.8, -0.7]);
  pad.press([2], [0.8, -0.7]);
  assert.deepEqual(pad.consume(), { left: false, right: true, down: false, guard: false, attack: 'L', jump: true });
  pad.press([2], [0.8, -0.7]);
  assert.deepEqual(pad.consume(), { left: false, right: true, down: false, guard: false, attack: null, jump: false });
  pad.press([4, 13, 14], [1, -1]);
  assert.deepEqual(pad.consume(), { left: true, right: false, down: true, guard: true, attack: null, jump: false });
  pad.press([12, 14, 15]);
  pad.press([], [0.1, -0.1]);
  assert.deepEqual(pad.consume(), { left: false, right: false, down: false, guard: false, attack: null, jump: true });
});

test('Armax maps all attacks including repertoire variants, throw shortcut and analog triggers', () => {
  const pad = harness();
  for (const [buttons, attack] of [
    [[0], 'S'],
    [[1], 'H'],
    [[2], 'L'],
    [[3], 'M'],
    [[5], 'throw'],
    [[2, 3], 'throw'],
    [[6], 'super'],
    [[7, 1], 'H'],
  ]) {
    pad.poll();
    pad.press(buttons);
    assert.equal(pad.consume().attack, attack);
    assert.equal(pad.consume().attack, null);
  }
  pad.state.repertoire = true;
  for (const [button, action] of [
    [2, 'S2'],
    [3, 'S3'],
    [1, 'S4'],
  ]) {
    pad.poll();
    const device = controller([button]);
    device.buttons[7] = { value: 0.77, pressed: false };
    pad.poll([device]);
    assert.equal(pad.consume().attack, action);
  }
});

test('Armax menus wrap, skip unavailable options and navigate story, tournament and guide locally', () => {
  const pad = harness('lobby'),
    events = [];
  const select = pad.button('player', {
    tagName: 'SELECT',
    value: 'A',
    options: [{ value: 'A' }, { value: 'B', disabled: true }, { value: 'C' }],
    dispatchEvent(event) {
      events.push([event.type, event.bubbles]);
    },
  });
  const launch = pad.button('launch'),
    exit = pad.button('exit');
  pad.screen.controls.push(exit, select, pad.button('disabled', { disabled: true }), launch);
  select.focus();
  pad.press([0]);
  assert.equal(select.value, 'A', 'a press from the RPG cannot change the player');
  pad.poll();
  pad.press([15]);
  assert.equal(select.value, 'C');
  assert.deepEqual(events, [
    ['input', true],
    ['change', true],
  ]);
  pad.poll();
  pad.press([13]);
  assert.equal(pad.doc.activeElement, launch);
  assert.ok(launch.attrs.has('data-gamepad-focus'));
  pad.press([0]);
  pad.press([0]);
  assert.equal(launch.clicks, 1);
  pad.poll();
  pad.press([13]);
  assert.equal(pad.doc.activeElement, exit);
  pad.press([1]);
  assert.equal(exit.clicks, 1);
  for (const mode of ['story', 'tournament', 'rush', 'archive', 'replay', 'guide']) {
    const back = pad.button(mode === 'guide' ? 'guide-close' : 'selection');
    pad.screen.controls.splice(0, Infinity, exit, back);
    pad.mode = mode;
    pad.press([1]);
    assert.equal(back.clicks, 0);
    pad.poll();
    pad.press([1]);
    assert.equal(back.clicks, 1);
    assert.equal(exit.clicks, 1);
  }
});

test('Armax Start takes priority, pause and result navigation stay inside their overlays', () => {
  const pad = harness(),
    resume = pad.button('resume'),
    header = pad.button('exit');
  pad.screen.controls.push(header);
  pad.overlay.controls.push(resume);
  header.focus();
  pad.poll();
  pad.press([9, 2]);
  assert.deepEqual(pad.pauses, [true]);
  assert.equal(pad.consume().attack, null);
  pad.press([9]);
  assert.deepEqual(pad.pauses, [true]);
  pad.poll();
  pad.press([0]);
  assert.equal(resume.clicks, 1);
  assert.equal(header.clicks, 0);
  pad.poll();
  pad.press([9]);
  assert.deepEqual(pad.pauses, [true, false]);
  pad.press([0]);
  assert.equal(pad.consume().attack, null, 'held confirm must not become a special');
  pad.poll();
  pad.press([0]);
  assert.equal(pad.consume().attack, 'S');
  pad.state.phase = 'match-over';
  const finish = pad.button('finish');
  pad.overlay.controls.splice(0, 1, finish);
  pad.press([0]);
  assert.equal(finish.clicks, 0);
  pad.poll();
  pad.press([0]);
  assert.equal(finish.clicks, 1);
});

test('Armax disconnect, hot swap or browser revocation suspend once and discard queued input', () => {
  for (const missing of [
    [],
    [null],
    [controller([], [], { connected: false })],
    [controller([2], [], { index: 1 })],
    new Error('Access denied'),
  ]) {
    const pad = harness();
    pad.poll();
    pad.press([12, 15, 2]);
    pad.poll(missing);
    assert.deepEqual(pad.consume(), { jump: false, attack: null });
    pad.poll(missing);
    pad.press([9]);
    assert.deepEqual(pad.pauses, [true]);
    pad.poll();
    pad.press([1]);
    assert.deepEqual(pad.pauses, [true, false]);
  }
});

test('Armax ignores unrecognized, secondary, unfocused and loading inputs, then releases its loop', () => {
  const pad = harness('loading');
  pad.poll(new Error('blocked'));
  pad.poll();
  pad.press([0]);
  pad.mode = 'match';
  pad.poll([controller([0], [], { mapping: '' })]);
  pad.poll([controller(), controller([0], [], { index: 1 })]);
  pad.poll([controller([0], [], { index: 1 }), controller()]);
  assert.equal(pad.consume().attack, null);
  pad.press([0, 12, 15]);
  pad.doc.hidden = true;
  pad.poll();
  pad.doc.hidden = false;
  pad.press([0, 12, 15]);
  assert.deepEqual(pad.consume(), { jump: false, attack: null });
  assert.deepEqual(pad.pauses, []);
  pad.poll();
  pad.press([1, 15]);
  pad.dispose();
  assert.equal(pad.running(), false);
  assert.deepEqual(pad.consume(), { jump: false, attack: null });
});

test('Armax View shortcuts activate available training controls once, never striking the dummy', () => {
  const pad = harness();
  pad.state.mode = 'training';
  for (const [key, action] of [
    [2, 'close'],
    [3, 'meter'],
    [0, 'record'],
    [1, 'play'],
    [5, 'stop'],
  ]) {
    const control = pad.button('practice-' + action);
    pad.screen.controls.push(control);
    pad.poll();
    pad.press([8, key, 12]);
    pad.press([8, key, 12]);
    pad.press([key]);
    assert.equal(control.clicks, 1);
    assert.equal(pad.consume().attack, null);
    control.disabled = true;
    pad.poll();
    pad.press([8, key]);
    assert.equal(control.clicks, 1);
  }
  pad.poll();
  pad.state.mode = 'cpu';
  pad.screen.controls[0].disabled = false;
  pad.press([8, 2]);
  assert.equal(pad.consume().attack, 'L');
  assert.equal(pad.screen.controls[0].clicks, 1);
});

test('a single standard controller is P2 locally, then P1 in a solo match', () => {
  const pad = harness();
  pad.state.mode = 'local';
  pad.poll();
  pad.press([2, 14]);
  assert.deepEqual(pad.consume(), { attack: null, jump: false });
  assert.equal(pad.consume(1).attack, 'L');
  assert.equal(pad.consume(1).left, true);
  pad.state.mode = 'cpu';
  pad.press([2]);
  assert.equal(pad.consume().attack, null);
  pad.poll();
  pad.press([2]);
  assert.equal(pad.consume().attack, 'L');
  assert.deepEqual(pad.consume(1), { attack: null, jump: false });
});

test('two local controllers deliver independent movements and single-step attacks in browser index order', () => {
  const pad = harness();
  pad.state.mode = 'local';
  pad.state.repertoire = true;
  const poll = (a, b) =>
    pad.poll([controller(b, [], { index: 2 }), controller(a), null, controller([9], [], { index: 3 })]);
  poll([], []);
  poll([12, 15, 2], [4, 7, 3, 14]);
  assert.deepEqual(pad.consume(), {
    left: false,
    right: true,
    down: false,
    guard: false,
    attack: 'L',
    jump: true,
  });
  assert.deepEqual(pad.consume(1), {
    left: true,
    right: false,
    down: false,
    guard: true,
    attack: 'S3',
    jump: false,
    holdSpecial: true,
  });
  poll([12, 15, 2], [7, 3]);
  assert.equal(pad.consume().jump, false);
  assert.equal(pad.consume(1).attack, null);
  assert.equal(pad.consume(1).holdSpecial, true);
  assert.deepEqual(pad.pauses, []);
});

test('both local players can pause and resume without replaying the other player’s input', () => {
  const pad = harness();
  pad.state.mode = 'local';
  const poll = (a, b) => pad.poll([controller(a), controller(b, [], { index: 1 })]);
  for (const side of [0, 1]) {
    const start = side === 0 ? [[9], [1]] : [[1], [9]];
    poll([], []);
    poll(...start);
    assert.equal(pad.state.paused, true);
    assert.equal(pad.consume().attack, null);
    assert.equal(pad.consume(1).attack, null);
    poll(...start);
    assert.equal(pad.state.paused, true);
    poll([], []);
    poll(...start);
    assert.equal(pad.state.paused, false);
    poll(...start);
    assert.equal(pad.consume(side ? 0 : 1).attack, null);
  }
});

test('a disconnected local player retains their side after pause, restart of inputs and reconnection', () => {
  for (const lost of [0, 1]) {
    const pad = harness();
    pad.state.mode = 'local';
    const two = (buttons) => [controller(buttons), controller(buttons, [], { index: 1 })];
    const one = (buttons) => [controller(buttons, [], { index: 1 - lost })];
    pad.poll(two([]));
    pad.poll(two([2]));
    pad.poll(one([2]));
    assert.deepEqual(pad.pauses, [true]);
    assert.equal(pad.consume().attack, null);
    assert.equal(pad.consume(1).attack, null);
    pad.poll(one([]));
    pad.poll(one([9]));
    pad.poll(one([]));
    pad.poll(one([3]));
    assert.equal(pad.consume(1 - lost).attack, 'M');
    assert.equal(pad.consume(lost).attack, null);
    pad.poll(two([2]));
    assert.equal(pad.consume(lost).attack, null, 'reconnected device is not neutral yet');
    pad.poll(two([]));
    pad.poll(two([2]));
    assert.equal(pad.consume(lost).attack, 'L');
    assert.deepEqual(pad.pauses, [true, false]);
  }
});

test('L3 and R3 latch one team order per tap, even between simulation steps', () => {
  const pad = harness();
  pad.poll();
  pad.press([10]);
  assert.equal(pad.consume().team, undefined, 'no L3 order without a teammate');
  for (const mode of ['tag', 'assist']) {
    pad.state.teamMode = mode;
    pad.poll();
    pad.press([10, 11]);
    pad.press([10, 11]);
    assert.equal(pad.consume().team, mode);
    pad.press([10, 11]);
    assert.equal(pad.consume().team, undefined);
    pad.poll();
    pad.press([11]);
    pad.poll();
    const input = pad.consume();
    assert.equal(input.team, 'taunt');
    assert.equal(input.attack, null);
    assert.equal(pad.consume().team, undefined);
    pad.press([10]);
    pad.press([9]);
    assert.equal(pad.consume().team, undefined, 'suspending clears the pending order');
    pad.poll();
    pad.press([9]);
  }
});

test('each controller owns its stick clicks and training shortcuts keep priority', () => {
  const pad = harness();
  pad.state.mode = 'local';
  pad.state.teamMode = 'assist';
  pad.poll([controller(), controller([], [], { index: 1 })]);
  pad.poll([controller([11]), controller([10], [], { index: 1 })]);
  assert.equal(pad.consume().team, 'taunt');
  assert.equal(pad.consume(1).team, 'assist');
  pad.state.mode = 'training';
  delete pad.state.teamMode;
  pad.poll();
  pad.press([8, 11]);
  assert.equal(pad.consume().team, undefined);
  pad.poll();
  pad.press([11]);
  assert.equal(pad.consume().team, 'taunt');
});

test('RT stick clicks request only a supported order, with no stray strike on press or taunt on release', () => {
  for (const [mode, button, expected] of [
    ['hybrid', 10, 'assist'],
    ['hybrid', 11, 'duo'],
    ['tag', 11, 'duo'],
    ['tag', 10, undefined],
    ['assist', 10, undefined],
    ['assist', 11, undefined],
    [undefined, 11, undefined],
  ]) {
    const pad = harness();
    Object.assign(pad.state, { teamMode: mode, repertoire: true, mode: 'training' });
    pad.poll();
    pad.press([7]);
    assert.equal(pad.consume().attack, null);
    pad.press([7, button]);
    const input = pad.consume();
    assert.equal(input.team, expected);
    assert.equal(input.attack, null);
    pad.press([button]);
    assert.equal(pad.consume().team, undefined);
    pad.poll();
    pad.press([7, button]);
    pad.poll();
    assert.equal(pad.consume().team, expected);
    pad.press([8, 7, button]);
    assert.equal(pad.consume().team, undefined, 'View keeps priority in training');
  }
});

test('two hybrid controllers can send different orders and each resolves its own queued taps', () => {
  const pad = harness();
  Object.assign(pad.state, { mode: 'local', teamMode: 'hybrid' });
  const both = (first, second) => pad.poll([controller(first), controller(second, [], { index: 1 })]);
  both([], []);
  both([10], [11]);
  both([], []);
  both([7, 11], [7, 10]);
  assert.equal(pad.consume().team, 'duo');
  assert.equal(pad.consume(1).team, 'assist');
  both([], []);
  both([10], [7, 10, 11]);
  assert.equal(pad.consume().team, 'tag');
  assert.equal(pad.consume(1).team, 'duo');
});

test('replay Start, shoulders, X and seek control only the visible replay', () => {
  const pad = harness('replay');
  const events = [];
  const slider = pad.button('seek', {
    tagName: 'INPUT', name: 'replay-position', type: 'range', value: '45',
    stepUp(steps) { this.value = String(Math.min(98, Math.max(0, Number(this.value) + steps))); },
    dispatchEvent(event) { events.push([this.value, event.type, event.bubbles]); },
  });
  const shortcuts = [[9, 'toggle'], [4, 'prev'], [5, 'next'], [2, 'step']];
  const controls = shortcuts.map(([, id]) => pad.button('replay-' + id));
  pad.screen.controls.push(slider, ...controls);
  slider.focus();
  pad.poll();
  for (const [i, [button]] of shortcuts.entries()) {
    pad.press([button]);
    pad.press([button]);
    assert.equal(controls[i].clicks, 1);
    assert.equal(pad.doc.activeElement, slider);
    pad.poll();
  }
  controls[2].disabled = true;
  pad.press([5]);
  assert.equal(controls[2].clicks, 1);
  for (const direction of [15, 15, 14, 14]) {
    pad.poll();
    pad.press([direction]);
  }
  assert.deepEqual(events, [['98', 'input', true], ['38', 'input', true], ['0', 'input', true]]);
  assert.deepEqual(pad.pauses, []);
  assert.equal(pad.consume().attack, null);
  pad.mode = 'match';
  pad.press([2]);
  assert.equal(pad.consume().attack, null, 'no input carried out of playback');
});

test('les gâchettes hautes et la croix changent de catégorie, B referme le guide sans frapper', () => {
  const pad = harness('guide');
  const back = pad.button('guide-close');
  const page = pad.button('page', { getAttribute: (name) => name === 'role' ? 'tabpanel' : null });
  const move = pad.button('move');
  const tabs = ['special', 'strikes', 'combos'].map((guideTab, i) => pad.button(null, {
    dataset: { guideTab },
    tabIndex: i ? -1 : 0,
    getAttribute(name) { return name === 'aria-selected' ? String(this.tabIndex === 0) : null; },
    click() {
      for (const tab of tabs) tab.tabIndex = tab === this ? 0 : -1;
      this.focus();
    },
  }));
  pad.screen.controls.push(back, ...tabs, page, move);
  back.focus();
  for (const [button, index] of [[4, 2], [5, 0], [14, 2], [15, 0], [5, 1]]) {
    pad.poll();
    pad.press([button]);
    pad.press([button]);
    assert.equal(pad.doc.activeElement, tabs[index]);
    assert.ok(tabs[index].attrs.has('data-gamepad-focus'));
  }
  pad.press([13]);
  assert.equal(pad.doc.activeElement, move);
  pad.press([0]);
  assert.equal(move.clicks, 1);
  pad.press([1]);
  assert.equal(back.clicks, 1);
  assert.equal(pad.consume().attack, null);
});

test('View + LB ouvre le laboratoire, qui garde le focus et rend le contrôle au repos', () => {
  for (const close of [1, 9]) {
    const pad = harness();
    pad.state.mode = 'training';
    const toggle = pad.button('practice-toggle', { click() { pad.labOpen = true; } });
    const dismiss = pad.button('practice-dismiss', { click() { pad.labOpen = false; } });
    const lessons = pad.button('practice-lessons');
    pad.screen.controls.push(toggle);
    pad.lab.controls.push(dismiss, lessons);
    pad.poll();
    pad.press([8, 4]);
    assert.equal(pad.labOpen, true);
    assert.equal(pad.consume().guard, undefined);
    dismiss.focus();
    pad.poll();
    pad.press([13]);
    assert.equal(pad.doc.activeElement, lessons);
    pad.press([0]);
    assert.equal(lessons.clicks, 1);
    pad.press([close]);
    assert.equal(pad.labOpen, false);
    pad.press([0]);
    assert.equal(pad.consume().attack, null);
    pad.poll();
    pad.press([0]);
    assert.equal(pad.consume().attack, 'S');
    assert.deepEqual(pad.pauses, []);
  }
});

test('les raccourcis hors laboratoire respectent les exercices et les boutons désactivés', () => {
  const pad = harness();
  pad.state.mode = 'training';
  const tape = { hidden: false };
  const close = pad.button('practice-close', {
    closest: (selector) => selector === '[data-practice-tape]' ? tape : null,
    getClientRects: () => [],
  });
  pad.screen.controls.push(close);
  for (const [exercise, disabled, hidden] of [[false, false, false], [true, false, false], [false, true, false], [false, false, true]]) {
    tape.hidden = exercise;
    Object.assign(close, { disabled, hidden });
    pad.poll();
    pad.press([8, 2]);
    assert.equal(close.clicks, 1);
    assert.equal(pad.consume().attack, null);
  }
});

test('le stick droit fait défiler la page ouverte sans déplacer le focus des onglets', () => {
  for (const lab of [false, true]) {
    const pad = harness(lab ? 'match' : 'guide');
    pad.state.mode = 'training';
    pad.labOpen = lab;
    const menu = lab ? pad.lab : pad.screen;
    const tab = pad.button('tab');
    const scroll = [];
    const page = { scrollBy: ({ top }) => scroll.push(top) };
    const selector = lab ? '.practice-body' : '.armax-guide-page:not([hidden])';
    menu.querySelector = (key) => key === selector ? page : null;
    menu.controls.push(tab);
    tab.focus();
    pad.poll();
    pad.press([], [0, 0, 0, 1]);
    pad.press([], [0, 0, 0, -1]);
    assert.ok(scroll[0] > 0 && scroll[1] < 0);
    assert.equal(pad.doc.activeElement, tab);
  }
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  GAMEPAD_PROFILE_KEY, DEFAULT_GAMEPAD_PROFILE as defaults, GAMEPAD_BUTTONS, GAMEPAD_ACTIONS,
  normalizeGamepadProfile, assignGamepadButton, createGamepadProfileStore, gamepadLabels, gamepadHelp,
} from '../src/gamepad-profile.js';
import { createGamepadSampler, createGamepadControls } from '../src/gamepad-controls.js';

const pad = (keys = [], axes = []) => ({
  id: 'Virtual controller', mapping: 'standard', connected: true, index: 0, axes,
  buttons: Array.from({ length: 17 }, (_, i) => +keys.includes(i)),
});
const swap = (profile, action, button) => assignGamepadButton(profile, action, button).profile;

test('les neuf commandes restent distinctes pour chacun des douze boutons standard', () => {
  for (const action of Object.keys(GAMEPAD_ACTIONS)) {
    for (const button of GAMEPAD_BUTTONS.keys()) {
      const { profile, swapped } = assignGamepadButton(defaults, action, button);
      assert.equal(profile.bindings[action], button);
      assert.equal(new Set(Object.values(profile.bindings)).size, 9);
      const other = Object.keys(defaults.bindings).find((key) => key !== action && defaults.bindings[key] === button);
      assert.equal(swapped, other ?? null);
      if (other) assert.equal(profile.bindings[other], defaults.bindings[action]);
      assert.deepEqual(swap(profile, action, defaults.bindings[action]), defaults);
      assert.equal(gamepadLabels(profile)[action], GAMEPAD_BUTTONS[button]);
    }
  }
  for (const index of [-1, 0.5, '3', 12, 16, 100]) assert.equal(assignGamepadButton(defaults, 'pause', index), null);
  assert.equal(assignGamepadButton(defaults, '__proto__', 1), null);
  assert.equal(defaults.bindings.confirm, 0);
});

test('le profil enregistré rejette les doublons, les valeurs ambiguës et les accesseurs', () => {
  const invalid = [
    '{', null, [], 'x'.repeat(2100), { version: 2 }, { ...defaults, extra: 0 }, { ...defaults, [Symbol()]: 1 },
    { ...defaults, version: 2 }, { ...defaults, swapSticks: 1 }, { ...defaults, sprintMode: 'yes' },
    ...[0, 4, '20', 46, 25.5, NaN].map((deadZone) => ({ ...defaults, deadZone })),
    ...[{}, null, { ...defaults.bindings, pause: 0 }, { ...defaults.bindings, confirm: 16 },
      { ...defaults.bindings, other: 6 }].map((bindings) => ({ ...defaults, bindings })),
  ];
  let calls = 0;
  const trap = { enumerable: true, get() { calls++; return 0; } };
  invalid.push(Object.defineProperty({ ...defaults }, 'bindings', trap));
  invalid.push({ ...defaults, bindings: Object.defineProperty({ ...defaults.bindings }, 'confirm', trap) });
  for (const value of invalid) assert.equal(normalizeGamepadProfile(value), null);
  assert.equal(calls, 0);
  assert.deepEqual(normalizeGamepadProfile(JSON.stringify(defaults)), defaults);
  assert.ok(Object.isFrozen(normalizeGamepadProfile(defaults).bindings));
});

test('aucune sauvegarde de campagne écrite lors de la préparation, du repli ou de la restauration', () => {
  const values = new Map([['campaign', 'original'], [GAMEPAD_PROFILE_KEY, '{corrupt']]);
  const storage = { getItem: (key) => values.get(key), setItem: (key, value) => values.set(key, value) };
  const store = createGamepadProfileStore(storage);
  assert.match(store.status, /illisibles/);
  assert.deepEqual(store.profile, defaults);
  const draft = swap(defaults, 'confirm', 1);
  assert.equal(store.apply(undefined), false);
  assert.equal(store.apply({ ...draft, version: 2 }), false);
  assert.equal(values.get(GAMEPAD_PROFILE_KEY), '{corrupt');
  assert.equal(store.apply(draft), true);
  const reloaded = createGamepadProfileStore(storage);
  assert.deepEqual(reloaded.profile, draft);
  assert.equal(reloaded.apply(defaults), true);
  assert.deepEqual(createGamepadProfileStore(storage).profile, defaults);
  assert.deepEqual([...values.keys()], ['campaign', GAMEPAD_PROFILE_KEY]);
  assert.equal(values.get('campaign'), 'original');
});

test('stockage interdit, les réglages restent applicables pendant la session', () => {
  const denied = () => { throw new Error('Denied'); };
  for (const storage of [null, { getItem: denied, setItem: denied }]) {
    const store = createGamepadProfileStore(storage);
    assert.deepEqual(store.profile, defaults);
    assert.equal(store.apply(swap(defaults, 'pause', 10)), true);
    assert.equal(store.profile.bindings.pause, 10);
    assert.match(store.status, /session/);
  }
});

test('déplacement et lecture suivent les sticks permutés et la zone morte de l’appareil', () => {
  const sampler = createGamepadSampler({ ...defaults, swapSticks: true, deadZone: 40 });
  const poll = (axes, mode = 'explore') => sampler.sample([pad([], axes)], 0, mode);
  assert.equal(poll([0, .3, 0, .3]).ready, true);
  assert.deepEqual(poll([1, 0, .3, 0]).movement, { right: 0, forward: 0, sprint: false });
  assert.ok(Math.abs(poll([0, 0, .7, 0]).movement.right - .5) < 1e-12);
  assert.equal(poll([0, 0, 0, -1]).movement.forward, 1);
  assert.equal(poll([], 'menu').ready, true);
  assert.equal(poll([0, 1], 'menu').scroll, 1);
  assert.equal(poll([0, .32], 'menu').scroll, 0);
  assert.deepEqual(poll([0, 0, -.8, 0], 'menu').actions, [{ type: 'navigate', direction: 'left' }]);
  assert.deepEqual(poll([0, 0, -.32, 0], 'menu').actions, []);
});

test('course par pression, maintien, changement de contexte et reconnexion sans reprise intempestive', () => {
  const sampler = createGamepadSampler({ ...swap(defaults, 'sprint', 10), sprintMode: 'toggle' });
  const sprint = (keys = [], mode = 'explore') => sampler.sample([pad(keys)], 0, mode).movement.sprint;
  assert.equal(sprint(), false);
  assert.equal(sprint([7]), false);
  assert.equal(sprint([10]), true);
  assert.equal(sprint([10]), true);
  assert.equal(sprint(), true);
  assert.equal(sprint([10]), false);
  sprint();
  assert.equal(sprint([10]), true);
  assert.equal(sprint([], 'menu'), false);
  assert.equal(sprint([10]), false);
  assert.equal(sprint(), false);
  assert.equal(sprint([10]), true);
  sampler.sample([], 0, 'explore');
  assert.equal(sprint([10]), false);
  assert.equal(sprint(), false);
  assert.equal(sprint([10]), true);
  sampler.reset();
  assert.equal(sprint(), false);
});

test('les nouveaux boutons pilotent les mêmes actions du RPG sans modifier un échantillonneur indépendant', () => {
  let profile = defaults;
  for (const [action, button] of Object.entries({ confirm: 4, back: 5, pause: 0, map: 2, journal: 7 })) {
    profile = swap(profile, action, button);
  }
  const actions = [
    ['menu', 4, { type: 'confirm' }], ['menu', 5, { type: 'back' }], ['explore', 4, { type: 'interact' }],
    ['explore', 0, { type: 'pause' }], ['explore', 7, { type: 'shortcut', name: 'journal' }],
    ['explore', 2, { type: 'shortcut', name: 'map' }], ['combat', 9, { type: 'squad', delta: -1 }],
    ['combat', 1, { type: 'squad', delta: 1 }], ['combat', 8, { type: 'quick' }],
  ];
  const sampler = createGamepadSampler(profile);
  for (const [mode, button, action] of actions) {
    sampler.sample([pad()], 0, mode);
    assert.deepEqual(sampler.sample([pad([button])], 1, mode).actions, [action]);
    assert.deepEqual(sampler.sample([pad([button])], 2, mode).actions, []);
  }
  sampler.sample([pad()], 3, 'blocked');
  assert.deepEqual(sampler.sample([pad([4, 0, 8])], 4, 'blocked').actions, []);
  const other = createGamepadSampler();
  other.sample([pad()], 0, 'menu');
  assert.deepEqual(other.sample([pad([0])], 1, 'menu').actions, [{ type: 'confirm' }]);
});

test('le profil restauré fournit au HUD et au manuel les boutons réellement utilisés', () => {
  const profile = { ...swap(defaults, 'confirm', 11), swapSticks: true, sprintMode: 'toggle' };
  const storage = { getItem: (key) => key === GAMEPAD_PROFILE_KEY ? JSON.stringify(profile) : null };
  let button = [], interactions = 0;
  const controls = createGamepadControls({ storage, window: null, document: null, getMode: () => 'explore',
    getGamepads: () => [pad(button)], onInteract: () => interactions++ });
  assert.equal(controls.labels.confirm, 'R3');
  assert.equal(controls.labels.stick, 'STICK DROIT');
  assert.match(controls.help, /R3 confirme/);
  assert.equal(controls.help, gamepadHelp(gamepadLabels(profile)));
  assert.notEqual(controls.labels.signature, gamepadLabels(defaults).signature);
  controls.update(0);
  button = [0];
  controls.update(1);
  assert.equal(interactions, 0);
  button = [11];
  controls.update(2);
  assert.equal(interactions, 1);
  controls.dispose();
});

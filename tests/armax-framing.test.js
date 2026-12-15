import test from 'node:test';
import assert from 'node:assert/strict';
import { Object3D, OrthographicCamera, Vector3 } from 'three';
import { ARMAX_FIGHTERS } from '../src/armax-data.js';
import { ARMAX_BOSSES, ARMAX_ENEMIES } from '../src/armax-expansion-data.js';
import { armaxBackdrop, armaxBounds, armaxFrame, createArmaxFraming, FLOOR } from '../src/armax-framing.js';
import { armaxPortraitPositions, armaxSpriteLayout } from '../src/armax-view.js';

const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-8, `${a} ≠ ${b}`);
const desktop = { width: 1280, height: 720, touch: false };
const phone = { width: 390, height: 844, touch: true };
const displays = [
  desktop,
  phone,
  { width: 568, height: 320, touch: true },
  { width: 3440, height: 1440 },
  { width: 768, height: 1024 },
];
const deckLine = (frame) => (frame.top - FLOOR) / frame.height;
const actor = (x, width, height, y = 0) => {
  const sprite = new Object3D();
  sprite.position.set(x, FLOOR + y, 0);
  sprite.scale.set(width, height, 1);
  return sprite;
};
const pair = (a, b) => ({
  players: [
    { x: a, profile: ARMAX_FIGHTERS[0] },
    { x: b, profile: ARMAX_FIGHTERS[3] },
  ],
  projectiles: [],
  round: 1,
  frame: 0,
});

test('The entire cast, including airborne fighters and stationary bosses, fits between the HUD and deck at either wall', () => {
  const profiles = [...ARMAX_FIGHTERS, ...ARMAX_BOSSES, ...ARMAX_ENEMIES].filter((p) => p.assetAvailable);
  for (const opponent of profiles)
    for (const side of [-1, 1]) {
      const x = side * (opponent.encounter?.stationary ? 2.25 : 6.5);
      const state = pair(x - 0.72 * side, x);
      state.players[1].profile = opponent;
      const sizes = state.players.map(({ profile }) =>
        armaxSpriteLayout(profile, { width: profile.nativeSize[0], height: profile.nativeSize[1] }),
      );
      for (const jump of [0, 2.55]) {
        state.players[0].y = jump;
        state.players[1].y = 0;
        const xs = armaxPortraitPositions(state.players, sizes);
        const portraits = sizes.map((s, i) =>
          actor(xs[i], i ? -s.width : s.width, s.height, state.players[i].y - s.foot),
        );
        const bounds = armaxBounds(state, portraits);
        for (const display of displays) {
          const frame = armaxFrame({ ...display, bounds, distance: 0.72 });
          near(frame.width / frame.height, display.width / display.height);
          assert.ok(frame.left < bounds.left && frame.right > bounds.right);
          assert.ok(FLOOR + bounds.high < frame.safeTop && frame.bottom < FLOOR - 0.39);
          near(
            deckLine(frame),
            display.width < display.height ? (display.touch ? 0.61 : 0.7) : display.touch ? 0.78 : 0.815,
          );
          const art = armaxBackdrop(frame, 1672 / 941, -0.064 * side);
          near(art.width / art.height, 1672 / 941);
          near(art.y - 0.3 * art.height, FLOOR);
          assert.ok(art.x - art.width / 2 < frame.left && art.x + art.width / 2 > frame.right);
          assert.ok(art.y - art.height / 2 < frame.bottom && art.y + art.height / 2 > frame.top);
        }
      }
    }
});

test('Close-ups ease with simulation steps only and instantly give an incoming danger room', () => {
  const bounds = { left: -2.1, right: 2.1, high: 3.7 };
  const initial = armaxFrame({ ...desktop, bounds, distance: 5 });
  const next = { ...desktop, bounds, distance: 1, previous: initial };
  const closed = armaxFrame({ ...desktop, bounds, distance: 1 });
  const first = armaxFrame({ ...next, steps: 1 });
  assert.ok(3.62 / closed.height > 0.45 && 3.62 / closed.height < 0.52);
  assert.ok(first.height < initial.height && first.height > closed.height);
  assert.deepEqual(armaxFrame({ ...next, steps: 0 }), initial);
  near(armaxFrame({ ...next, steps: 2 }).height, armaxFrame({ ...next, previous: first, steps: 1 }).height);
  const warning = armaxFrame({ ...next, bounds: { ...bounds, left: -7.6, right: 7.6 }, steps: 1 });
  assert.ok(warning.left < -7.6 && warning.right > 7.6);
  near(deckLine(first), deckLine(warning));
  const closePhone = armaxFrame({ ...phone, bounds, distance: 1 });
  assert.ok(3.62 / closePhone.height > 0.34);
  const replay = armaxFrame({ width: 568, height: 320, touch: true, bounds, distance: 1, replayTop: 190 });
  assert.ok(((replay.top - FLOOR + 0.39) * 320) / replay.height < 190);
});

test('Reduced motion holds a stationary overview during pursuit and jumps', () => {
  for (const display of displays) {
    const still = { ...display, reduced: true };
    const one = armaxFrame({ ...still, bounds: { left: 2.5, right: 7.9, high: 3.8 }, distance: 1 });
    const two = armaxFrame({
      ...still,
      bounds: { left: -7.9, right: 6.9, high: 6.4 },
      distance: 12,
      previous: one,
      steps: 10,
    });
    assert.deepEqual(one, two);
    near(one.centre, 0);
  }
});

test('Camera bounds include warnings, partner, devices and challenge destination, excluding invisible bodies', () => {
  const state = pair(-1, 1);
  const portraits = [actor(-1, 1.8, 3.7), actor(1, -1.8, 3.6), actor(-6.2, 2.1, 3.1, 0.25)];
  const halek = state.players[1];
  halek.action = {
    triage: [{ x: 5.7, number: 1, delay: 0 }],
    areaRadius: 0.74,
    probe: { x: 6.3, radius: 0.55 },
    frame: 1,
    startup: 48,
    active: 4,
  };
  let bounds = armaxBounds(state, portraits);
  near(bounds.left, -7.25);
  near(bounds.right, 6.95);
  const frame = armaxFrame({ ...desktop, halek: true, bounds, distance: 2 });
  assert.ok(frame.bottom < FLOOR - 1.31);
  portraits[2].visible = false;
  halek.action = null;
  state.players[0].kit = { marker: { x: 4.5, frames: 10 } };
  state.teams = [{ screen: { x: -6 } }, { assist: true, partner: { x: 3 } }];
  bounds = armaxBounds(state, portraits);
  near(bounds.left, -6.22);
  near(bounds.right, 5.15);
  state.projectiles.push({ x: -7.3, y: 1.5, radius: 0.48 });
  bounds = armaxBounds(state, portraits, 6.5);
  near(bounds.left, -7.83);
  near(bounds.right, 7.24);
});

test('Live and late-mounted SVGs share the camera projection through pause, replay seek, staging and rotation', (t) => {
  const original = globalThis.MutationObserver;
  let notify,
    disconnected = false;
  globalThis.MutationObserver = class {
    constructor(f) {
      notify = f;
    }
    observe(parent, options) {
      assert.equal(parent, wrap);
      assert.deepEqual(options, { childList: true });
    }
    disconnect() {
      disconnected = true;
    }
  };
  t.after(() => {
    if (original) globalThis.MutationObserver = original;
    else delete globalThis.MutationObserver;
  });
  const overlay = () => ({
    getAttribute(k) {
      return this[k];
    },
    setAttribute(k, v) {
      this[k] = v;
    },
  });
  const svg = overlay(),
    late = overlay();
  const overlays = [svg],
    match = { dataset: { touch: 'true' } };
  const wrap = { querySelectorAll: () => [...overlays], querySelector: () => null };
  const camera = new OrthographicCamera(-8, 8, 9, 0, 0.1, 50);
  const backdrop = new Object3D();
  const composition = { portraits: [actor(-1, 1.7, 3.62), actor(1, 2, 3.72)], captions: [] };
  const framing = createArmaxFraming({
    camera,
    container: { parentElement: wrap, closest: () => match },
    backdrop,
    aspect: 16 / 9,
    composition,
  });
  const state = pair(-1, 1);
  function check() {
    for (const layer of overlays) {
      assert.equal(layer.preserveAspectRatio, 'none');
      const [left, top, w, h] = layer.viewBox.split(' ').map(Number);
      for (const { x } of state.players) {
        const p = new Vector3(x, FLOOR, 0).project(camera);
        near((x - left) / w, (p.x + 1) / 2);
        near((9 - FLOOR - top) / h, (1 - p.y) / 2);
      }
    }
  }
  framing.resize(390, 844);
  framing.paint(state, null, false);
  const before = svg.viewBox;
  state.paused = true;
  overlays.push(late);
  notify();
  check();
  framing.paint(state, null, false);
  assert.equal(svg.viewBox, before);
  framing.resize(844, 390, 274);
  framing.paint(state, null, false);
  assert.notEqual(svg.viewBox, before);
  check();
  framing.resize(390, 844);
  state.paused = false;
  state.frame = 40;
  composition.shade = new Object3D();
  composition.portraits.push(actor(-6.1, 2.6, 3.1));
  const duo = { kind: 'duo', frame: 8 };
  framing.paint(state, duo, false);
  check();
  assert.ok(composition.shade.scale.y > camera.top - camera.bottom);
  assert.ok(camera.left < -7.4);
  composition.portraits.pop();
  const wide = svg.viewBox;
  duo.frame++;
  framing.paint(state, duo, false);
  assert.notEqual(svg.viewBox, wide);
  framing.resize(568, 320, 190);
  const title = actor(0, 4.8, 1.2, 7.18 - FLOOR);
  composition.captions.push(title);
  framing.paint(state, duo, false);
  assert.ok(Math.abs(title.position.x) - title.scale.x / 2 > 2);
  assert.ok(title.position.x - title.scale.x / 2 > camera.left && title.position.x + title.scale.x / 2 < camera.right);
  // On a live duo the central caption sits below the touch target.
  let reads = 0;
  match.querySelector = () => ({
    getBoundingClientRect: () => {
      reads++;
      return { bottom: 178 };
    },
  });
  framing.resize(1280, 850);
  for (let i = 0; i < 3; i++) {
    title.position.set(0, 12, 0);
    title.scale.set(2.6, 0.65, 1);
    duo.frame++;
    framing.paint(state, duo, false);
    const topPx = ((camera.top - title.position.y - title.scale.y / 2) / (camera.top - camera.bottom)) * 850;
    assert.ok(topPx >= 181.99);
  }
  assert.equal(reads, 1);
  composition.captions.pop();
  framing.resize(390, 844);
  state.frame = 0;
  framing.paint(structuredClone(state), null, false);
  assert.equal(svg.viewBox, before);
  framing.dispose();
  assert.equal(disconnected, true);
});

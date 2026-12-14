import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { ARMAX_FIGHTERS as roster } from '../src/armax-data.js';
import {
  createArmaxMatch,
  stepArmaxMatch,
  pauseArmaxMatch,
  requestArmaxFinisher,
  skipArmaxFinisher,
} from '../src/armax-engine.js';
import { createArmaxAudio } from '../src/armax-audio.js';
import { TEAM_RULES } from '../src/armax-team.js';
import { teamCue } from '../src/armax-team-view.js';
import { armaxActionCue, armaxSpriteLayout, FLOOR } from '../src/armax-view.js';
import { armaxSequence, armaxDrone } from '../src/armax-sequence.js';
import { createSequenceView, sequenceStaging } from '../src/armax-sequence-view.js';
import { createDroneView } from '../src/armax-drone-view.js';

function fixture() {
  const state = createArmaxMatch({
    fighters: [roster[0], roster[3]],
    partners: [roster[8], roster[4]],
    teamMode: 'hybrid',
    mode: 'local',
    repertoire: true,
  });
  const tones = [];
  const group = {
    enabled: true,
    audible: () => group.enabled,
    stop() {},
    tone(frequency) {
      tones.push([frequency, armaxSequence(state)?.frame ?? state.frame]);
    },
  };
  const audio = createArmaxAudio({ createEffectGroup: () => group });
  const sync = () => audio.sync(state);
  sync();
  tones.length = 0;
  const run = (count, first = {}, second = {}) => {
    for (let i = 0; i < count; i++) {
      stepArmaxMatch(state, i === 0 ? [first, second] : []);
      sync();
      sync();
    }
  };
  state.players[0].meter = 300;
  return { state, sync, run, tones, group };
}

function layout(profile) {
  const [width, height] = profile.nativeSize;
  return armaxSpriteLayout(profile, { width, height });
}

function stage() {
  const items = [];
  const contacts = [];
  const mesh = (shape, order, options) => {
    const item = new THREE.Mesh(shape, new THREE.MeshBasicMaterial(options));
    item.renderOrder = order;
    items.push(item);
    return item;
  };
  const plane = new THREE.PlaneGeometry(),
    ring = new THREE.RingGeometry(),
    body = plane.clone(),
    disk = new THREE.CircleGeometry();
  const options = {
    mesh,
    body,
    plane,
    ring,
    disk,
    floor: FLOOR,
    overlayLayer: () => ({
      clear: () => {
        contacts.length = 0;
      },
      show: (...args) => contacts.push(args),
    }),
  };
  const show = createSequenceView(options);
  const paint = (state, reduced = false) => {
    const sequence = armaxSequence(state);
    const profile = sequence && sequence.kind !== 'solo' && state.teams[sequence.owner].partner.profile;
    const reserve = profile ? { layout: layout(profile), texture: new THREE.Texture() } : null;
    return show(
      sequence,
      state.players.map((p) => p.x),
      state.players.map((p) => layout(p.profile)),
      reserve,
      reduced,
      1,
    );
  };
  const visible = () => items.filter((i) => i.visible);
  return { items, visible, body, contacts, paint, showDrone: createDroneView(options) };
}

test('the three real contacts drive sound and geometry with the fight clock frozen', () => {
  const { state, run, sync, tones } = fixture();
  const { paint, contacts, items, visible } = stage();
  state.players[1].x = state.players[0].x + 0.8;
  run(TEAM_RULES.duoStartup, { team: 'duo' });
  assert.equal(teamCue(state.players[0], state.teams[0], true).text, 'SUPER DUO');
  assert.equal(armaxSequence(state), null);
  run(1);
  const frame = state.frame;
  const damage = [];
  let previous = roster[3].life + roster[3].shield;
  let count;
  for (let i = 0; i < TEAM_RULES.duoDuration; i++) {
    assert.equal(state.frame, frame);
    const sequence = armaxSequence(state);
    assert.equal(sequence.frame, i);
    const target = state.players[1],
      total = target.hp + target.shield;
    if (total < previous) {
      damage.push(i);
      assert.equal(sequence.contact, 0);
      previous = total;
    }
    paint(state);
    assert.equal(contacts.length, sequence.contact < 12 ? 1 : 0);
    if (!i) count = items.length;
    assert.equal(items.length, count);
    if (i === 24) {
      pauseArmaxMatch(state);
      sync();
      run(4);
      assert.deepEqual(armaxSequence(state), sequence);
      pauseArmaxMatch(state, false);
      sync();
    }
    run(1);
  }
  assert.deepEqual(damage, [0, 24, 48]);
  assert.deepEqual(tones.slice(-4), [
    [220, 24],
    [660, 24],
    [147, 48],
    [880, 48],
  ]);
  assert.equal(armaxSequence(state), null);
  paint(state);
  assert.equal(visible().length, 0);
});

test('an unconfirmed, interrupted or muted duo does not schedule its second and third impacts', () => {
  for (const reason of ['distance', 'interrupted', 'muted']) {
    const { state, run, tones, group, sync } = fixture();
    if (reason !== 'distance') state.players[1].x = state.players[0].x + 0.7;
    if (reason === 'muted') group.enabled = false;
    run(80, { team: 'duo' }, reason === 'interrupted' ? { attack: 'L' } : {});
    group.enabled = true;
    sync();
    run(30);
    assert.ok(!tones.some(([frequency]) => [220, 147].includes(frequency)));
    if (reason === 'muted') assert.equal(tones.length, 0);
  }
});

test('native portraits and both facing directions remain in frame at either wall during a duo', () => {
  for (const owner of [0, 1])
    for (const sign of [-1, 1])
      for (const wall of [-1, 1]) {
        for (const [a, b, c] of [
          [4, 4, 8],
          [8, 8, 4],
          [1, 0, 3],
          [3, 4, 5],
        ]) {
          const layouts = [layout(roster[a]), layout(roster[b])];
          const partner = { layout: layout(roster[c]) };
          const positions = [wall * 5.9 - sign * 0.4, wall * 5.9 + sign * 0.4];
          for (const frame of [16, 24, 48]) {
            const sequence = {
              owner,
              kind: 'duo',
              frame,
              contact: frame % 24,
              duration: 72,
              phase: frame < 30 ? 'partner' : 'lead',
            };
            const { xs, rear, dir } = sequenceStaging(sequence, positions, layouts, partner, false);
            assert.ok((xs[1 - owner] - xs[owner]) * dir > (layouts[0].width + layouts[1].width) / 2);
            assert.ok((xs[owner] - rear) * dir >= (layouts[owner].width + partner.layout.width * 0.94) / 2);
            assert.ok(Math.abs(rear) + partner.layout.width * 0.5 < 8);
            xs.forEach((x, i) => assert.ok(Math.abs(x) + layouts[i].width * 0.5 < 8));
          }
        }
      }
});

test('post-result protection uses a living reserve, skips cleanly and grants no impact on either path', () => {
  for (const eligible of [true, false]) {
    const { state, tones, run, sync } = fixture();
    const { paint, visible, body, contacts } = stage();
    state.wins[1] = 1;
    state.players[0].hp = state.teams[0].partner.hp = 0;
    if (!eligible) state.teams[1].partner.hp = 0;
    run(1);
    const result = structuredClone(state.result);
    tones.length = 0;
    assert.equal(requestArmaxFinisher(state), true);
    sync();
    const { kind, duration } = armaxSequence(state);
    assert.equal(kind, eligible ? 'team' : 'solo');
    assert.equal(duration, eligible ? 120 : 300);
    const before = paint(state, true);
    run(duration * 0.4);
    assert.deepEqual(paint(state, true), before);
    assert.equal(visible().filter((o) => o.geometry === body).length, eligible ? 1 : 0);
    run(duration * 0.4);
    paint(state);
    assert.equal(contacts.length, 0);
    assert.deepEqual(tones, [
      [330, 0],
      [440, duration * 0.3],
      [660, duration * 0.7],
    ]);
    skipArmaxFinisher(state);
    sync();
    paint(state);
    assert.equal(visible().length, 0);
    assert.deepEqual(state.result, result);
    assert.equal(tones.length, 3);
  }
});

test('the destructible drone counts down at its fixed anchor, then gives a distinct low interception cue', () => {
  for (const destroy of [true, false]) {
    const { state, run, tones } = fixture();
    const { showDrone, visible } = stage();
    run(1, {}, { attack: 'S2' });
    assert.equal(armaxActionCue(state.players[1].action), 'target');
    run(30);
    const shot = armaxDrone(state, 1);
    assert.ok(shot);
    assert.equal(armaxActionCue(state.players[1].action), null);
    showDrone(state, true);
    const meter = visible().find(
      (item) => item.geometry.type === 'RingGeometry' && item.geometry.parameters.thetaSegments === 40,
    );
    const count = meter.geometry.drawRange.count;
    assert.equal(meter.position.x, shot.x);
    run(6);
    showDrone(state, true);
    assert.ok(meter.geometry.drawRange.count < count);
    if (destroy) run(10, { attack: 'L', down: true });
    else run(30);
    assert.equal(armaxDrone(state, 1), undefined);
    showDrone(state, false);
    assert.equal(visible().length, destroy ? 3 : 0);
    assert.equal(tones.filter(([frequency]) => frequency === 920).length, destroy ? 1 : 0);
    assert.equal(tones.filter(([frequency]) => frequency === 1140).length, destroy ? 0 : 1);
    run(24);
    showDrone(state, true);
    assert.equal(visible().length, 0);
  }
});

test('Nacre distinguishes grabs, utility channels, targeting, defence and attacks without a false slash', () => {
  const active = { kind: 'S', frame: 14, startup: 13, active: 3, damage: 80 };
  assert.equal(armaxActionCue({ ...active, kind: 'throw', level: 'throw' }), 'grip');
  assert.equal(armaxActionCue({ ...active, effect: 'reload', frame: 22, damage: 0 }), 'channel');
  assert.equal(armaxActionCue({ ...active, effect: 'drone' }), 'target');
  assert.equal(armaxActionCue({ ...active, effect: 'deployable', damage: 0 }), 'device');
  assert.equal(armaxActionCue({ ...active, reactive: true }), null);
  assert.equal(armaxActionCue({ ...active, ranged: true }), 'focus');
  assert.equal(armaxActionCue({ ...active, ranged: true, emitted: true }), null);
  assert.equal(armaxActionCue(active), 'slash');
});

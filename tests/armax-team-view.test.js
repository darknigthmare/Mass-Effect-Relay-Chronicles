import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { ARMAX_FIGHTERS as roster } from '../src/armax-data.js';
import { createArmaxMatch, stepArmaxMatch } from '../src/armax-engine.js';
import { armaxSpriteLayout, FLOOR } from '../src/armax-view.js';
import { TEAM_RULES, teamProfile } from '../src/armax-team.js';
import { cuePositions, teamCue, prepareArmaxCast, createArmaxTeamView } from '../src/armax-team-view.js';

const players = [roster[0], roster[1]];
const reserves = [roster[1], roster[0]];
const textureFor = ({ nativeSize: [width, height] }) => new THREE.Texture({ width, height });

function prepare() {
  const resources = new Set();
  const textures = players.map(textureFor);
  const partners = reserves.map((profile) => ({ profile, texture: textureFor(profile) }));
  const cast = prepareArmaxCast(players, textures, partners, resources, armaxSpriteLayout);
  return { resources, cast, textures, partners };
}

function setup(teamMode) {
  const state = createArmaxMatch({ fighters: players, partners: reserves, mode: 'local', teamMode });
  state.players.forEach((p) => (p.meter = 50));
  return state;
}
function run(state, count, team) {
  for (let i = 0; i < count; i++) stepArmaxMatch(state, i === 0 && team ? [{ team }, { team }] : []);
}

test('Each side keeps its own native images and new foot offsets through simultaneous mirror tags', () => {
  const { cast, resources, textures, partners } = prepare();
  assert.equal(resources.size, 4);
  const state = setup('tag');
  run(state, TEAM_RULES.tagTransfer - 1, 'tag');
  for (const [i, p] of state.players.entries()) {
    assert.equal(teamCue(p, state.teams[i]).text, 'RETRAIT');
    assert.equal(cast[i].get(p.profile.id).texture, textures[i]);
  }
  run(state, 1);
  for (const [i, p] of state.players.entries()) {
    assert.equal(teamCue(p, state.teams[i]).text, 'RELAIS');
    const { texture, layout } = cast[i].get(p.profile.id);
    assert.equal(texture, partners[i].texture);
    assert.notEqual(texture, textures[1 - i]);
    assert.deepEqual(layout, armaxSpriteLayout(p.profile, texture.image));
    assert.deepEqual(texture.repeat.toArray(), layout.repeat);
    assert.deepEqual(texture.offset.toArray(), layout.offset);
    assert.ok(resources.has(texture));
    const original = cast[i].get(state.teams[i].partner.profile.id);
    assert.equal(original.texture, textures[i]);
  }
  run(state, TEAM_RULES.tagDuration - TEAM_RULES.tagTransfer);
  assert.equal(teamCue(state.players[0], state.teams[0]), null);
});

test('All ten spoken lines come from the original sheet, collapse on small screens and clear on interruption', () => {
  for (const { id } of roster) {
    const { line } = teamProfile(id).taunt;
    const actor = { action: { kind: 'taunt', line } };
    assert.equal(teamCue(actor, null, false).text, line);
    assert.equal(teamCue(actor, null, true).text, '…');
    actor.action = null;
    assert.equal(teamCue(actor, null, false), null);
  }
});

test('Simultaneous speech and assistance captions never overlap or leave the viewport at either wall', () => {
  const actor = { action: { kind: 'taunt', line: 'Message' } };
  const wide = teamCue(actor, null, false),
    short = teamCue(actor, null, true);
  const assist = teamCue({}, { assist: { phase: 'entry' } });
  for (const cues of [
    [wide, wide],
    [wide, assist],
    [assist, short],
    [short, short],
  ]) {
    for (const left of [-7.1, -6.5, 0, 6.5, 7.1])
      for (const right of [-7.1, -6.5, 0, 6.5, 7.1]) {
        const [a, b] = cuePositions(cues, [left, right]);
        assert.ok(Math.abs(a) + cues[0].width / 2 < 8);
        assert.ok(Math.abs(b) + cues[1].width / 2 < 8);
        assert.ok(Math.abs(a - b) > (cues[0].width + cues[1].width) / 2);
        assert.equal(a < b, left <= right);
      }
  }
});

// Exercise the actual Three meshes without a WebGL context. Only the 2D
// glyph drawing calls need a stand-in in Node.
function scene(t) {
  const draw = () => {};
  const ctx = {
    beginPath: draw,
    clearRect: draw,
    roundRect: draw,
    fill: draw,
    stroke: draw,
    fillText: draw,
    measureText: () => ({ width: 90 }),
  };
  const old = globalThis.document;
  globalThis.document = { createElement: () => ({ getContext: () => ctx }) };
  t.after(() => {
    if (old) globalThis.document = old;
    else delete globalThis.document;
  });
  const { cast, resources } = prepare();
  const objects = [];
  const mesh = (geometry, order, options) => {
    const object = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial(options));
    object.renderOrder = order;
    objects.push(object);
    return object;
  };
  const body = new THREE.PlaneGeometry(),
    plane = new THREE.PlaneGeometry(),
    ring = new THREE.RingGeometry(),
    disk = new THREE.CircleGeometry(),
    crescent = new THREE.RingGeometry();
  const render = createArmaxTeamView({
    cast,
    mesh,
    body,
    plane,
    ring,
    disk,
    crescent,
    floor: FLOOR,
    resources,
    overlayLayer: () => ({ clear: draw, show: draw }),
  });
  const paint = (state, reduced = false) =>
    render(
      state,
      state.players.map((p) => p.x),
      reduced,
      false,
    );
  const visible = (geometry) => objects.filter((o) => o.visible && o.geometry === geometry);
  return {
    paint,
    resources,
    bodies: () => visible(body),
    markers: () => visible(ring),
    arcs: () => visible(crescent),
    screens: () => visible(plane).filter((o) => !o.material.map),
  };
}

test('Interrupted, forced and reduced-motion transfers do not leave an outgoing portrait', (t) => {
  const state = setup('tag');
  const { paint, bodies, markers } = scene(t);
  run(state, TEAM_RULES.tagTransfer, 'tag');
  paint(state);
  assert.equal(bodies().length, 2);
  paint(state, true);
  assert.equal(bodies().length, 0);
  assert.equal(markers().length, 2);
  state.teams[0].tag.forced = true;
  state.teams[1].tag = null;
  assert.equal(teamCue(state.players[0], state.teams[0]).text, 'RELÈVE');
  paint(state);
  assert.equal(bodies().length, 0);
  assert.equal(markers().length, 1);
});

test('Assist phases preserve ground targets, keep a persistent screen and reuse caption textures', (t) => {
  const state = setup('assist');
  const { paint, bodies, resources, markers, arcs, screens } = scene(t);
  run(state, 18, 'assist');
  paint(state, true);
  assert.equal(bodies().length, 2);
  assert.equal(resources.size, 6);
  assert.equal(teamCue(state.players[0], state.teams[0]).text, 'ARRIVÉE');
  assert.deepEqual(
    markers().map((o) => o.position.x),
    state.teams.map((team) => team.partner.x),
  );
  assert.equal(arcs().length, 0);
  run(state, 1);
  paint(state, true);
  assert.equal(arcs().length, 2);
  assert.equal(teamCue(state.players[0], state.teams[0]).text, 'SOUTIEN');
  run(state, 18);
  paint(state);
  assert.equal(teamCue(state.players[0], state.teams[0]).text, 'SORTIE');
  assert.equal(arcs().length, 0);
  run(state, 24);
  paint(state);
  assert.equal(bodies().length, 0);
  assert.equal(markers().length, 0);
  assert.deepEqual(
    screens().map((o) => o.position.x),
    [state.teams[0].screen.x, state.teams[0].screen.x],
  );
  assert.equal(resources.size, 6);
  state.teams[0].screen = null;
  paint(state);
  assert.equal(screens().length, 0);
});

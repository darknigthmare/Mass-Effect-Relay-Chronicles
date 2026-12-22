import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import * as THREE from 'three';
import { ARMAX_STAGES } from '../src/armax-data.js';
import { armaxStageProp, createArmaxStage } from '../src/armax-stage.js';

const json = (path) => JSON.parse(readFileSync(new URL('../' + path, import.meta.url)));
const world = json('DLC/LesDettesDeNacre/nacre-world.json');
const { entries } = json('docs/armax/lot22/prop-asset-manifest.json');
const near = (a, b) => assert.ok(Math.abs(a - b) < 0.00001, `${a} ≠ ${b}`);

function scene(stageId, image) {
  const backdrop = new THREE.Mesh();
  const propTexture = image && new THREE.Texture({ width: image.width, height: image.height });
  const resources = new Set();
  const objects = [];
  function mesh(geometry, order, options) {
    const item = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ transparent: true, ...options }));
    item.renderOrder = order;
    objects.push(item);
    resources.add(geometry);
    resources.add(item.material);
    return item;
  }
  const view = createArmaxStage({ stageId, propTexture, backdrop, resources, mesh });
  const snapshot = () => [backdrop, ...objects].map((m) => [m.position.x, m.position.y, m.material.opacity]);
  return { ...view, propTexture, backdrop, objects, resources, snapshot };
}

test('Nacre assigns the selected native prop and revision to each of the twenty arenas', () => {
  assert.equal(ARMAX_STAGES.length, 20);
  for (const { id } of ARMAX_STAGES) {
    const stage = world.stages.find((s) => s.id === id);
    const prop = armaxStageProp(id);
    const entry = entries.find((p) => p.id === prop.id);
    assert.deepEqual(stage.propIds, [prop.id]);
    assert.equal(prop.name, entry.name);
    assert.equal('public/' + prop.sprite, entry.path);
    assert.ok(existsSync(new URL('../' + entry.path, import.meta.url)));
    assert.deepEqual(prop.bounds, entry.visibleBoundsAt51);
  }
  assert.equal(armaxStageProp('nacre_stage_21'), null);
});

test('Parallax keeps the native aspect and floor anchor at both walls, with trim below phase cues', () => {
  for (const { id } of ARMAX_STAGES) {
    const prop = armaxStageProp(id);
    const entry = entries.find((p) => p.id === prop.id);
    const { objects, backdrop, paint, resources, propTexture } = scene(id, entry);
    assert.ok(resources.has(propTexture));
    assert.ok(objects.every((o) => o.renderOrder < 1));
    const art = objects.find((o) => o.material.map === propTexture);
    const trim = objects.find((o) => o.renderOrder === 0);
    const size = new THREE.Box3().setFromObject(art).getSize(new THREE.Vector3());
    near(size.x / size.y, entry.width / entry.height);
    const [l, , r, b] = prop.bounds;
    const unit = size.y / entry.height;
    for (const x of [-6.5, 6.5]) {
      paint({ frame: 1, players: [{ x }, { x }] }, false, 1);
      near(art.position.y + (entry.height / 2 - b) * unit, prop.floor);
      assert.ok(art.position.x + (l - entry.width / 2) * unit > -8);
      assert.ok(art.position.x + (r - entry.width / 2) * unit < 8);
      assert.ok(new THREE.Box3().setFromObject(trim).max.y < 0.45);
      const layers = world.stages.find((s) => s.id === id).parallaxLayers;
      const pan = -Math.sign(x) * 0.8;
      near(backdrop.position.x, pan * layers[0].parallaxFactorProposal);
      near(art.position.x + (l + r - entry.width) * 0.5 * unit, prop.x + pan * layers[2].parallaxFactorProposal);
      near(trim.position.x, pan * layers[4].parallaxFactorProposal);
    }
  }
});

test('The scene has no independent clock, pauses with combat and honours reduced motion', () => {
  const { paint, snapshot, resources } = scene('nacre_stage_01', entries[0]);
  const count = resources.size;
  const first = { frame: 5, players: [{ x: 0 }, { x: 1 }] };
  const later = { frame: 205, players: [{ x: -6 }, { x: 1 }] };
  const original = structuredClone(first);
  paint(first, false, 1);
  const initial = snapshot();
  paint({ ...first, paused: true }, false, 1);
  assert.deepEqual(snapshot(), initial);
  paint(later, false, 1);
  assert.notDeepEqual(snapshot(), initial);
  paint(first, false, 1);
  assert.deepEqual(snapshot(), initial);
  paint(first, true, 1);
  const still = snapshot();
  paint(later, true, 1);
  assert.deepEqual(snapshot(), still);
  paint(later, false, 0);
  const dimmed = snapshot();
  assert.ok(dimmed.some(([, , opacity]) => opacity === 0));
  paint(first, false, 0);
  assert.deepEqual(snapshot(), dimmed);
  assert.deepEqual(first, original);
  assert.equal(resources.size, count);
});

test('A missing optional prop or an unknown stage leaves the arena usable', () => {
  for (const id of ['nacre_stage_18', undefined]) {
    const { objects, paint } = scene(id);
    paint({ frame: 0, players: [{ x: -2 }, { x: 2 }] }, false, 1);
    assert.ok(objects.every((m) => !m.material.map));
  }
});

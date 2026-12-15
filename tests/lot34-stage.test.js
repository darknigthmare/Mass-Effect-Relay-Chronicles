import assert from 'node:assert/strict';
import test from 'node:test';
import { Scene, Group } from 'three';
import { createEncounterStage } from '../src/encounter-stage.js';
import { ENCOUNTERS } from '../src/game-data.js';
import { WORLD_ZONES } from '../src/world-data.js';
import { getLevelLayout } from '../src/level-layout-data.js';
import { getVisualAccessibilityPolicy, DEFAULT_DISPLAY_PREFERENCES } from '../src/completion-accessibility.js';

const active = Object.freeze({ phase: 'active', elapsed: 1.62, duration: 0 });
function fixture(id = 'ilos:boss', point = { x: 11, z: -3 }) {
  const scene = new Scene();
  const scenery = new Group();
  scene.add(scenery);
  const stage = createEncounterStage(scene, Object.freeze(point), id, (x, z) => {
    assert.deepEqual([x, z], [point.x, point.z]);
    return 0.25;
  });
  const group = scene.getObjectByName('encounter-stage');
  const [ring, motes] = group.children;
  return { scene, scenery, stage, group, ring, motes, uniforms: ring.material.uniforms };
}

test('Les 21 contacts de campagne ont une signature distincte sur leurs coordonnées de terrain', () => {
  const signatures = new Set();
  for (const zone of Object.keys(ENCOUNTERS)) {
    const map = WORLD_ZONES[zone];
    const layout = getLevelLayout(zone);
    const pois = map.pois.filter((p) => p.type === 'encounter');
    assert.equal(pois.length, ENCOUNTERS[zone].length);
    for (const [order, poi] of pois.entries()) {
      const point = layout?.arenas[poi.id] ?? map.arena;
      const { stage, group, motes, uniforms } = fixture(poi.id, point);
      assert.equal(group.visible, false);
      stage.update(active);
      assert.ok(group.visible);
      assert.equal(group.position.x, point.x);
      assert.equal(group.position.z, point.z);
      assert.ok(group.position.y > 0.25 && group.position.y < 0.35);
      assert.equal(uniforms.order.value, order);
      signatures.add([motes.name, uniforms.tint.value.getHex(), motes.geometry.instanceCount].join('/'));
      stage.dispose();
    }
  }
  assert.equal(signatures.size, 21);
});

test('Les exercices, enquêtes, assignations et identifiants mal formés ne créent aucune scène', () => {
  const scene = new Scene();
  for (const id of [
    null,
    1,
    'citadel:encounter-1',
    'therum:vehicle-exercise',
    'feros:side-1',
    'ilos:boss:',
    'ilos:boss:1',
    'constructor:boss',
    'eden-prime:encounter-3',
  ]) {
    assert.equal(createEncounterStage(scene, { x: 0, z: 0 }, id, assert.fail), null);
  }
  assert.equal(createEncounterStage(scene, { x: NaN, z: 20 }, 'ilos:boss', assert.fail), null);
  assert.deepEqual(scene.children, []);
});

test('Balayage à l’entrée, expansion en victoire, repli en défaite, puis disparition', () => {
  for (const phase of ['victory', 'defeat']) {
    const { stage, uniforms: u } = fixture();
    const opening = (elapsed) => stage.update({ phase: 'entry', elapsed, duration: 1.2 });
    const finish = (elapsed) => stage.update({ phase, elapsed, duration: 1.1 });
    opening(0);
    assert.equal(u.reveal.value, 0);
    opening(0.6);
    assert.ok(u.sweep.value > 0.99);
    const halfway = u.radius.value;
    opening(1.2);
    const rim = u.radius.value;
    assert.ok(halfway > 0 && halfway < rim);
    stage.update(active);
    assert.equal(u.sweep.value, 0);
    finish(0);
    assert.equal(u.radius.value, rim);
    finish(0.55);
    assert.ok(phase === 'defeat' ? u.radius.value < rim : u.radius.value > rim);
    assert.ok(phase === 'defeat' ? u.tint.value.r > u.tint.value.g : u.tint.value.r < u.tint.value.g);
    finish(1.1);
    assert.equal(u.reveal.value, 0);
    stage.dispose();
  }
});

test('Une pause ou un passage de menu ne fait pas avancer la projection', () => {
  const { stage, group, uniforms } = fixture();
  stage.update(active);
  const before = JSON.stringify(uniforms);
  for (let frame = 0; frame < 180; frame++) stage.update(active);
  assert.equal(JSON.stringify(uniforms), before);
  stage.update(null);
  assert.equal(group.visible, false);
  stage.update(active);
  assert.equal(JSON.stringify(uniforms), before);
  stage.update({ ...active, elapsed: active.elapsed + 0.5 });
  assert.equal(uniforms.time.value, active.elapsed + 0.5);
  stage.dispose();
});

test('La réduction des animations neutralise la dérive et le balayage. Les effets peuvent aussi être désactivés.', () => {
  const { stage, group, motes, uniforms } = fixture('virmire:encounter-1');
  for (const policy of [getVisualAccessibilityPolicy(DEFAULT_DISPLAY_PREFERENCES, true), { ambientPulse: false }, {}]) {
    const entry = { phase: 'entry', elapsed: 0.6, duration: 1.2, reducedMotion: !Object.keys(policy).length };
    stage.update(entry, policy);
    assert.ok(group.visible);
    assert.equal(motes.visible, false);
    assert.equal(uniforms.sweep.value, 0);
    assert.equal(uniforms.time.value, 0);
    const previous = JSON.stringify(uniforms);
    stage.update({ ...entry, elapsed: 1 }, policy);
    assert.equal(JSON.stringify(uniforms), previous);
  }
  stage.update(active, { particles: false });
  assert.ok(!motes.visible && group.visible);
  stage.update(active, getVisualAccessibilityPolicy({ ...DEFAULT_DISPLAY_PREFERENCES, effectIntensity: 0 }));
  assert.equal(group.visible, false);
  stage.update(active, getVisualAccessibilityPolicy({ ...DEFAULT_DISPLAY_PREFERENCES, effectIntensity: 0.5 }));
  assert.ok(group.visible && motes.visible);
  assert.equal(uniforms.strength.value, 0.5);
  stage.dispose();
});

test('Chaque passage utilise deux maillages sans écriture de profondeur et libère toutes les ressources une seule fois', () => {
  const { stage, scene, scenery, group, ring, motes } = fixture('noveria:encounter-1');
  const { stage: repeat, motes: again } = fixture('noveria:encounter-1');
  assert.equal(group.children.length, 2);
  assert.ok(motes.geometry.isInstancedBufferGeometry);
  assert.equal(motes.geometry.instanceCount, motes.geometry.attributes.seed.count);
  assert.deepEqual(motes.geometry.attributes.seed.array, again.geometry.attributes.seed.array);
  const released = [];
  for (const mesh of [ring, motes]) {
    assert.ok(mesh.material.transparent && mesh.material.depthTest && !mesh.material.depthWrite);
    assert.ok(mesh.renderOrder < 0 && !mesh.castShadow);
    for (const resource of [mesh.material, mesh.geometry])
      resource.addEventListener('dispose', () => released.push(resource));
  }
  repeat.dispose();
  stage.update(active);
  stage.dispose();
  stage.dispose();
  stage.update(active);
  assert.equal(released.length, 4);
  assert.equal(new Set(released).size, 4);
  assert.deepEqual(scene.children, [scenery]);
  assert.equal(group.children.length, 0);
});

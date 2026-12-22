import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import * as THREE from 'three';
import { WorldView } from '../src/world.js';
import { fitCommanderWalk, fitCrewCrop } from '../src/world-sprite-scale.js';

const close = (value, reference) => assert.ok(Math.abs(value - reference) < 1e-8, `${value} ≠ ${reference}`);
const makeActor = (key, width = 2.1, height = 2.85) => ({
  key,
  id: key,
  height,
  body: new THREE.Mesh(new THREE.PlaneGeometry(width, height), new THREE.MeshBasicMaterial()),
});

test('the measured crops belong to these two field sheets', async () => {
  for (const [file, expected] of [
    ['crew-atlas', '1544973931df785f2ed577a4e2cad7a15d499641d12d84fe17991f8c335d4c38'],
    ['shepard-walk-atlas', 'dcf4aca4d2cb99d42589fe4bfa5cea5ac2ddc6fdea45bab1fd27b6ba4ce8c476'],
  ]) {
    const bytes = await readFile(new URL('../public/assets/' + file + '.png', import.meta.url));
    assert.equal(
      createHash('sha256').update(bytes).digest('hex'),
      expected,
      'Recheck the alpha bounds with scripts/lot31-echelle-browser.mjs after changing a sheet.',
    );
  }
});

test('the four left steps have the same visible height as the first front pose, without moving the UVs', () => {
  const world = Object.create(WorldView.prototype);
  Object.assign(world, {
    _loadAtlas() {},
    spriteCache: new Map(),
    keys: new Set(),
    cameraOffset: new THREE.Vector3(0, 0, 1),
    atlases: { walk: new THREE.Texture({ width: 1269, height: 1240 }) },
  });
  world.enableWalkAtlas();
  const actor = makeActor('shepard');
  const bounds = [
    [5, 291],
    [5, 293],
    [5, 294],
    [5, 292],
  ];
  for (let i = 0; i < 4; i++) {
    world.time = (i + 0.5) / 8;
    actor.body.rotation.z = -0.016;
    const texture = world._walkingTexture(actor, -1, 0);
    close(texture.offset.x, (46 + i * 300) / 1269);
    close(texture.offset.y, 1 - 1239 / 1240);
    const unit = (actor.body.scale.y * actor.height) / 318;
    const [first, after] = bounds[i];
    close(unit * (after - first), (actor.height * 304) / 313);
    close(unit, (actor.body.scale.x * 2.1) / 298);
    close(actor.body.position.y + (318 / 2 - after) * unit, 0.05);
    assert.equal(actor.body.rotation.z, 0);
  }
  // The directional idle and the sprint can reuse the same geometry.
  world.keys.add('ShiftLeft');
  world.time = 5;
  world._walkingTexture(actor, 0, 0, false);
  close((actor.body.scale.y * 286) / 318, 304 / 313);
  world._walkingTexture(actor, 0, 1, false);
  assert.equal(actor.walkDirection, 'left');
});

test('alternate sheets and crop definitions do not inherit the measurements', () => {
  const actor = makeActor('shepard');
  const image = { width: 1269, height: 1240 };
  for (const args of [
    [{ ...image, width: 1000 }, 46, 1, 298, 313],
    [image, 48, 1, 298, 313],
    [image, 46, 316, 298, 313],
    [image, 46, 1, 299, 313],
  ]) {
    assert.equal(fitCommanderWalk(actor, ...args), false);
    assert.deepEqual(actor.body.scale.toArray(), [1, 1, 1]);
    assert.equal(actor.body.position.y, 0);
  }
});

test('crew margins line up with the ground and preserve the intended exploration pulse', () => {
  for (const [key, width, height, margin] of [
    ['garrus', 2.1, 2.85, 6],
    ['wrex', 2.55, 3.25, 2],
  ]) {
    const actor = makeActor(key, width, height);
    actor.body.material.map = new THREE.Texture({ width: 384, height: 512 });
    for (const pulse of [0, 0.016, 0.065]) {
      actor.body.position.y = height / 2 + 0.05 + pulse;
      fitCrewCrop(actor);
      close(actor.body.position.y - height / 2 + (margin * height) / 512, 0.05 + pulse);
      close((actor.body.scale.x * width) / height, 384 / 512);
    }
  }
  for (const key of ['wrex', 'garrus', 'kaidan']) {
    const actor = makeActor(key);
    actor.body.material.map = new THREE.Texture(
      key === 'kaidan' ? { width: 384, height: 512 } : { width: 1536, height: 1024 },
    );
    fitCrewCrop(actor);
    assert.equal(actor.body.position.y, 0);
    assert.equal(actor.body.scale.x, 1);
  }
});

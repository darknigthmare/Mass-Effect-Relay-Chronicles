import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { initialCustomization, CUSTOMIZATION_OPTIONS } from '../src/customization.js';
import { tintCustomizationPixels, hasVisualCustomization } from '../src/customization-render.js';
import { faceLandmark } from '../src/shepard-features.js';

function poses(appearance) {
  const metadata = JSON.parse(
    readFileSync(new URL(`../public/assets/shepard-${appearance}-animation.json`, import.meta.url)),
  );
  const walking =
    metadata.frames ??
    ['front', 'back', 'right', 'left'].flatMap((direction, row) =>
      Array.from({ length: 4 }, (_, index) => ({ direction, index, rect: [0, 0, 298, [313, 304, 297, 318][row]] })),
    );
  return [
    ...walking.map((f) => ({ ...f, appearance, frameIndex: f.index })),
    ...Object.values(metadata.combat.frames).map((f) => ({ ...f, appearance, inCombat: true, frameId: f.id })),
  ];
}

// Isolate the channels on synthetic samples. The browser suite separately
// compares all native textures coming from the two actual pairs of atlases.
function sampleImage(pose) {
  const { x, y } = faceLandmark(pose.appearance, pose);
  const [, , width, height] = pose.rect;
  const data = new Uint8ClampedArray(width * height * 4);
  for (let dy = -16; dy <= 12; dy++)
    for (let dx = -9; dx <= 10; dx++) {
      data.set(dy < -7 ? [55, 42, 38, 245] : [168, 124, 94, 253], 4 * ((y + dy) * width + x + dx));
    }
  return { width, height, data };
}

for (const appearance of ['male', 'female']) {
  const frames = poses(appearance);
  test(`${appearance} · repères locaux sur les vingt poses et éclairage du regard dans l’axe des yeux visibles`, () => {
    assert.equal(frames.length, 20);
    for (const frame of frames) {
      const { x, y, gap, back } = faceLandmark(appearance, frame);
      const img = sampleImage(frame),
        before = img.data.slice(),
        settings = initialCustomization(appearance);
      const [u, v, w, h] = frame.headRegion ?? [0, 0, 1, 0.24];
      assert.ok(x >= u * img.width && x + gap < (u + w) * img.width && y >= v * img.height && y < (v + h) * img.height);
      tintCustomizationPixels(img, settings, frame);
      assert.deepEqual(img.data, before);
      settings.face.eyeColor = 'grey';
      tintCustomizationPixels(img, settings, frame);
      if (back) {
        assert.deepEqual(img.data, before);
        continue;
      }
      const point = (y * img.width + x) * 4;
      assert.notDeepEqual(img.data.slice(point, point + 3), before.slice(point, point + 3));
      for (let i = 0; i < before.length; i++)
        if (before[i] !== img.data[i]) {
          assert.notEqual(i % 4, 3);
          const dx = (Math.floor(i / 4) % img.width) - x,
            dy = Math.floor(i / 4 / img.width) - y;
          assert.ok(Math.min(Math.hypot(dx, dy), Math.hypot(dx - gap, dy)) < 5);
        }
    }
  });
  test(`${appearance} · chaque variante visible produit son propre rendu sans peindre le vide`, () => {
    const front = frames.find((f) => f.direction === 'front' && !f.inCombat),
      original = sampleImage(front);
    for (const [field, group] of Object.entries({
      preset: 'facePresets',
      skinTone: 'skinTones',
      eyeColor: 'eyeColors',
      hairColor: 'hairColors',
      hairStyle: 'hairStyles',
    })) {
      const seen = new Set();
      for (const option of CUSTOMIZATION_OPTIONS[group]) {
        const settings = initialCustomization(appearance),
          baseline = settings.face[field] === option.id;
        settings.face[field] = option.id;
        assert.equal(hasVisualCustomization(settings, appearance), !baseline);
        const { data } = tintCustomizationPixels(sampleImage(front), settings, front);
        const bytes = [];
        for (let i = 0; i < data.length; i += 4) {
          assert.equal(data[i + 3], original.data[i + 3]);
          if (data[i + 3]) bytes.push(...data.subarray(i, i + 3));
          else assert.equal(data[i] + data[i + 1] + data[i + 2], 0);
        }
        seen.add(bytes.join(','));
      }
      assert.equal(seen.size, CUSTOMIZATION_OPTIONS[group].length, field);
    }
  });
  test(`${appearance} · le casque fermé masque les variantes du visage, y compris au sol`, () => {
    for (const frame of frames.filter((f) => f.inCombat)) {
      const current = initialCustomization(appearance);
      current.armor.helmet = 'combat';
      const helmet = tintCustomizationPixels(sampleImage(frame), current, frame);
      Object.assign(current.face, {
        eyeColor: 'green',
        hairStyle: 'swept',
        preset: 'veteran',
        hairColor: 'white',
        skinTone: 'deep',
      });
      assert.deepEqual(tintCustomizationPixels(sampleImage(frame), current, frame), helmet);
    }
  });
}
test('Aucun repère emprunté à une autre présentation ou à une pose inconnue', () => {
  for (const frame of [
    {},
    { direction: 'front', frameIndex: 4 },
    { direction: 'constructor', frameIndex: 0 },
    { inCombat: true, frameId: 'femshep-combat-down' },
    { inCombat: true, frameId: 'shepard-combat-other' },
  ])
    assert.equal(faceLandmark('male', frame), null);
  assert.equal(faceLandmark('__proto__', { direction: 'front', frameIndex: 1 }), null);
});

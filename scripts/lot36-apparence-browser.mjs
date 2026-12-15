import { strict as assert } from 'node:assert';
import { mkdir, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { chromium } from 'playwright';
import { newGame, decodeSave, encodeSave, SAVE_KEY } from '../src/state.js';
import { initialCustomization } from '../src/customization.js';

const production = process.argv.includes('--production');
const out = process.env.LOT36_OUTPUT || 'test-results/lot36-apparence';
const url = new URL(production ? '/' : '/?qa', process.env.GAME_URL || 'http://127.0.0.1:4337/').href;
const sha = (data) => createHash('sha256').update(data).digest('hex');
const report = {
  baseCommit: 'a6bcfd6fed58811fb2900d8cdbc4aa92d2f1f2cc',
  url,
  production,
  errors: [],
  scenarios: [],
  captures: [],
  checks: [],
};
await mkdir(out, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH || '/usr/bin/chromium',
  args: [
    '--no-sandbox',
    '--no-zygote',
    '--use-gl=angle',
    '--use-angle=swiftshader',
    '--enable-unsafe-swiftshader',
    '--disable-gpu-compositing',
  ],
});
report.browser = browser.version();

// QA only. Replay each authored pose on the game's mesh, then compare the
// unscaled Three.js texture against the workshop renderer, pixel by pixel.
async function inspectTextures() {
  const { renderCustomizationSprite } = await import('/src/customization-render.js');
  const { faceLandmark } = await import('/src/shepard-features.js');
  const qa = window.__RELAY_TEST__,
    s = qa.getState(),
    w = qa.getWorld(),
    a = w.actors[0];
  const appearance = s.appearance;
  const cfg = w.characterAnimations[a.key];
  const canvas = (width, height) => Object.assign(document.createElement('canvas'), { width, height });
  const plate = canvas(800, 960),
    ctx = plate.getContext('2d');
  ctx.fillStyle = '#061725';
  ctx.fillRect(0, 0, 800, 960);
  ctx.font = '18px sans-serif';
  ctx.fillStyle = '#b9e8ff';
  ctx.fillText(
    'SHEPARD   /   ' + (appearance === 'male' ? 'MASCULIN' : 'FÉMININ') + '    ·    16 PAS ET 4 POSES DE COMBAT',
    19,
    31,
  );
  ctx.imageSmoothingEnabled = false;
  const samples = [];
  const snap = (name, t, src, opt) => {
    const { width, height } = t,
      mark = faceLandmark(appearance, opt);
    if (!mark) throw Error('Missing markers ' + name);
    const get = (target) =>
      target.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, width, height).data;
    const orig = get(src),
      actual = get(t),
      expected = get(renderCustomizationSprite(src, s.customization, { ...opt, appearance }));
    let alpha = 0,
      painted = 0,
      mismatch = 0,
      leak = 0;
    for (let i = 0; i < actual.length; i += 4) {
      if (actual[i + 3] !== orig[i + 3]) alpha++;
      if (actual[i] !== expected[i] || actual[i + 1] !== expected[i + 1] || actual[i + 2] !== expected[i + 2])
        mismatch++;
      if (actual[i] !== orig[i] || actual[i + 1] !== orig[i + 1] || actual[i + 2] !== orig[i + 2]) {
        painted++;
        const x = (i / 4) % width,
          y = Math.floor(i / 4 / width);
        const [u, v, sw, sh] = opt.headRegion || [0, 0, 1, 0.25];
        if (x / width < u || y / height < v || x / width >= u + sw || y / height >= v + sh) leak++;
      }
    }
    const col = samples.length % 4,
      row = Math.floor(samples.length / 4),
      ox = col * 200 + 9,
      oy = 44 + row * 181;
    const side = 72 * mark.scale;
    const left = Math.round(
      Math.max(
        0,
        Math.min(
          width - side,
          mark.x - mark.cos * mark.mirror * (mark.back ? 0 : mark.gap ? 7 : 13) * mark.scale - side / 2,
        ),
      ),
    );
    const top = Math.round(
      Math.max(0, Math.min(height - side, mark.y - mark.sin * (mark.gap ? 7 : 13) * mark.scale - side * 0.43)),
    );
    ctx.fillStyle = '#102d43';
    ctx.fillRect(ox, oy, 181, 173);
    ctx.drawImage(t, left, top, side, side, ox + 18, oy + 4, 144, 144);
    ctx.fillStyle = '#95dee7';
    ctx.font = '14px sans-serif';
    ctx.fillText(name, ox + 13, oy + 163);
    samples.push({ name, width, height, painted, alpha, mismatch, leak });
  };
  const time = w.time;
  for (const [direction, label] of [
    ['front', 'Face'],
    ['back', 'Dos'],
    ['right', 'Droite'],
    ['left', 'Gauche'],
  ]) {
    for (let i = 0; i < 4; i++) {
      a.walkDirection = direction;
      if (appearance === 'female') {
        const f = cfg.frames.find((f) => f.direction === direction && f.index === i);
        if (!w._applyAnimationFrame(a, 'motion-' + a.key, f)) throw Error('field frame');
      } else {
        const { x, z } = w.cameraOffset;
        const [dx, dz] = { front: [x, z], back: [-x, -z], right: [z, -x], left: [-z, x] }[direction];
        w.time = (i + 0.1) / w.walkConfig.fps;
        a.body.material.map = w._walkingTexture(a, dx, dz, true);
        if (a.walkDirection !== direction || a.body.material.map.userData.relayWalkIndex !== i) throw Error('walk');
      }
      const raw = a.body.material.map,
        iw = raw.image.width,
        ih = raw.image.height;
      const src = canvas(Math.round(raw.repeat.x * iw), Math.round(raw.repeat.y * ih));
      src
        .getContext('2d')
        .drawImage(
          raw.image,
          Math.round(raw.offset.x * iw),
          Math.round((1 - raw.offset.y - raw.repeat.y) * ih),
          src.width,
          src.height,
          0,
          0,
          src.width,
          src.height,
        );
      w._applyCommanderCustomization(a);
      snap(label + ' · ' + (i + 1), a.body.material.map.image, src, { direction, frameIndex: i });
    }
  }
  w.time = time;
  for (const [pose, label] of [
    ['aim', 'Visée'],
    ['power', 'Pouvoir'],
    ['hit', 'Impact'],
    ['down', 'Au sol'],
  ]) {
    const f = cfg.combat.frames[pose],
      [x, y, width, height] = f.rect;
    const src = canvas(width, height);
    src.getContext('2d').drawImage(w.atlases['combat-' + a.key].image, x, y, width, height, 0, 0, width, height);
    a.recoveryTime = 0;
    if (!w._applyAnimationFrame(a, 'combat-' + a.key, f)) throw Error('combat frame');
    w._applyCommanderCustomization(a);
    snap(label, a.body.material.map.image, src, {
      direction: 'front',
      inCombat: true,
      frameId: f.id,
      headRegion: f.headRegion,
      headAxis: f.headAxis,
    });
  }
  w.setParty(s.party);
  w.update(0, { render: false });
  return { samples, image: plate.toDataURL('image/png') };
}

async function scenario(appearance) {
  const female = appearance === 'female';
  const page = await browser.newPage({ viewport: { width: 1440, height: 940 } });
  page.setDefaultTimeout(60000);
  await page.routeWebSocket(/\/\?token=/, () => {});
  page.on('pageerror', (e) => report.errors.push(e.message));
  page.on('response', (r) => {
    if (r.status() >= 400) report.errors.push(r.url());
  });
  const action = (name, id) => '[data-do="' + name + '"]' + (id ? '[data-id="' + id + '"]' : '');
  const click = async (selector) =>
    page
      .locator(selector)
      .first()
      .evaluate((b) => {
        if (b.disabled) throw Error(b.outerHTML);
        b.click();
      });
  const current = async () => decodeSave(await page.evaluate((k) => localStorage.getItem(k), SAVE_KEY));
  const shot = async (name, bytes) => {
    const file = 'apparence-' + appearance + '-' + name + (bytes ? '.png' : '.jpg');
    bytes ??= await page.screenshot({ type: 'jpeg', quality: 92 });
    await writeFile(out + '/' + file, bytes);
    report.captures.push({ file: production ? out + '/' + file : 'docs/lot36/qa/' + file, sha256: sha(bytes) });
  };
  const rendered = async () => page.locator('[data-custom-canvas][data-ready="true"]').evaluate((c) => c.toDataURL());
  const load = async (state) => {
    await page
      .locator('#save-import')
      .setInputFiles({ name: 'portrait.json', mimeType: 'application/json', buffer: Buffer.from(encodeSave(state)) });
    await page.locator('#transition.active').waitFor({ state: 'attached' });
    await page.clock.fastForward(5100);
    await page.keyboard.press('Escape');
    await click(action('customization'));
    return rendered();
  };
  const t = Date.now();
  await page.clock.install({ time: new Date(t) });
  await page.clock.pauseAt(new Date(t + 3600000));
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  assert.equal(await page.evaluate(() => !!window.__RELAY_TEST__), !production);
  const original = newGame({ appearance, guidedPrologue: true });
  const source = await load(original);
  const face = {
    preset: 'veteran',
    hairStyle: female ? 'tied' : 'swept',
    eyeColor: 'green',
    hairColor: female ? 'black' : 'blond',
    skinTone: female ? 'tan' : 'brown',
  };
  const sample = { appearance, face, changes: [], original: sha(source) };
  report.scenarios.push(sample);
  let last = source;
  for (const [field, value] of Object.entries(face)) {
    await click(action('custom-choice', value) + '[data-field="face.' + field + '"]');
    const image = await rendered();
    assert.notEqual(sha(image), sha(last), field);
    sample.changes.push({ field, sha256: sha(image) });
    last = image;
  }
  console.log(appearance, 'réglages');
  const portrait = () => page.locator('.custom-portrait-frame .custom-face-art').evaluate((n) => n.outerHTML);
  const savedPortrait = await portrait();
  assert.match(savedPortrait, /Vétéran.*iris vert/);
  sample.portrait = sha(savedPortrait);
  await shot('atelier');
  await click(action('custom-detail'));
  const detail = () =>
    page.locator('[data-face-detail][data-crop]').evaluate((c) => ({ image: c.toDataURL(), crop: c.dataset.crop }));
  const visible = await detail();
  await shot('detail');
  await click(action('custom-compare'));
  assert.equal(sha(await rendered()), sample.original);
  await click(action('custom-compare'));
  assert.equal(sha((await detail()).image), sha(visible.image));
  assert.deepEqual((await current()).customization, initialCustomization(appearance));
  await click(action('custom-view', 'back'));
  assert.notEqual(sha((await detail()).image), sha(visible.image));
  await click(action('custom-pose', 'down'));
  await detail();
  if (female) await shot('sol');
  await click(action('custom-apply'));
  const applied = await current();
  assert.deepEqual(applied.customization.face, face);
  assert.deepEqual(applied.inventory, original.inventory);
  assert.equal(sha(await load(applied)), sha(last));
  assert.equal(sha(await portrait()), sample.portrait);
  await click(action('custom-detail'));
  assert.deepEqual(await detail(), visible);
  if (!female) {
    await page.setViewportSize({ width: 390, height: 844 });
    await page
      .locator('.custom-detail-switch')
      .evaluate((b) => b.scrollIntoView({ block: 'center', behavior: 'instant' }));
    assert.ok(await page.locator('.custom-stage').evaluate((n) => n.getBoundingClientRect().right <= innerWidth));
    await shot('mobile');
  }
  sample.reloaded = true;
  sample.unchangedInventory = true;
  if (!production) {
    await page.waitForFunction(
      () => {
        const w = window.__RELAY_TEST__.getWorld(),
          a = w.actors[0];
        return !!(
          w.atlases['combat-' + a?.key]?.image?.width &&
          w.atlases.walk?.image?.width &&
          w.atlases['motion-femshep']?.image?.width
        );
      },
      null,
      { polling: 100 },
    );
    const plate = await page.evaluate(inspectTextures);
    await shot('poses', Buffer.from(plate.image.split(',')[1], 'base64'));
    sample.frames = plate.samples;
    assert.equal(sample.frames.length, 20);
    for (const f of sample.frames)
      assert.ok(f.mismatch === 0 && f.leak === 0 && f.alpha === 0 && f.painted > 30, JSON.stringify(f));
  }
  await page.close();
}
try {
  for (const appearance of ['male', 'female']) await scenario(appearance);
  assert.deepEqual(report.errors, []);
  if (!production)
    report.checks.push({
      id: 'CHC-apparence-de-shepard',
      passed: true,
      complete: true,
      observed:
        'Deux présentations, cinq réglages contrôlés individuellement et 40 textures de marche ou de combat comparées entre atelier et terrain. Sauvegardes relues sans changer les objets ni les attributs de combat.',
      note: 'Les cinq réglages du visage suivent Shepard sur le portrait et les 40 poses. Loupe de contrôle dans l’atelier.',
      limits:
        'Les traits et les coiffures sont stylisés par ombrage dans la silhouette existante. Les cheveux ne dépassent pas le contour du sprite et les iris restent très petits. Aucune fidélité artistique à une édition commerciale n’est certifiée.',
      implementationPaths: [
        'src/shepard-features.js',
        'src/customization-visuals.js',
        'src/customization-ui.js',
        'src/customization-ui.css',
        'src/customization-render.js',
        'src/world.js',
        'src/main.js',
        'src/shepard-panel.js',
      ],
    });
  report.passed = true;
} finally {
  await browser.close();
  await writeFile(out + '/' + (production ? 'public' : 'apparence') + '.json', JSON.stringify(report, null, 2) + '\n');
}

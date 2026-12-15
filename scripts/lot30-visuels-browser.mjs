// World dimensions come from a Playwright-only Vite page. Workshop actions run
// through the compiled game's public controls in an independent context.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { otherEpisodes, reviewCriteria } from './lot30-visuels-checks.mjs';
import { GEAR_CATALOG } from '../src/loadout.js';
import { armorVisualOrigin } from '../src/customization-visuals.js';

const dev = new URL(process.env.DEV_URL || 'http://127.0.0.1:4360/');
const game = new URL(process.env.GAME_URL || 'http://127.0.0.1:4361/');
const output = process.env.VISUAL_OUTPUT || 'test-results/lot30-visuels';
const sha = (data) => createHash('sha256').update(data).digest('hex');
const report = { passed: false, at: new Date().toISOString(), errors: [], captures: [], criteria: [] };

report.baseline = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
report.node = process.version;
report.command = 'node scripts/lot30-visuels-browser.mjs';
report.sources = {};
const inputs = [
  'scripts/lot30-visuels-browser.mjs',
  'scripts/lot30-visuels-checks.mjs',
  'tests/lot30-visuels.test.js',
  'src/customization-visuals.js',
  'src/customization-ui.js',
  'src/customization-ui.css',
  'src/customization-render.js',
  'src/customization.js',
  'src/loadout.js',
  'src/world.js',
  'src/universe-equipment.js',
  ...['shepard-male', 'shepard-female', 'companion-garrus', 'companion-wrex', 'enemy-geth-destroyer'].map(
    (id) => 'public/assets/' + id + '-animation.json',
  ),
];
for (const path of inputs) report.sources[path] = sha(await readFile(new URL('../' + path, import.meta.url)));
const poses = ['aim', 'power', 'hit', 'down'];

async function capture(page, label) {
  console.log(label);
  const file = label + '.png';
  const data = await page.screenshot({ path: join(output, file), animations: 'disabled' });
  report.captures.push({ file, sha256: sha(data), viewport: page.viewportSize() });
}

async function scaleReview(page) {
  const source = await (await fetch(new URL('src/world.js', dev))).text();
  const three = source.match(/from "([^"]*three\.js[^"]*)"/)?.[1];
  assert.ok(three, 'DEV_URL doit pointer sur Vite en développement');
  const url = new URL('__lot30-visuels__', dev);
  await page.route(url.href, (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><meta charset="utf-8"><link rel="icon" href="data:,"><style>body{margin:0}#terrain{position:relative;width:100vw;height:100vh}</style><div id="terrain"></div>',
    }),
  );
  await page.goto(url.href);
  await page.evaluate(async (three) => {
    const THREE = await import(three);
    const { WorldView } = await import('/src/world.js');
    const { ENEMIES, actorFor } = await import('/src/game-data.js');
    const { getLevelLayout } = await import('/src/level-layout-data.js');
    const { createBattle } = await import('/src/combat.js');
    const { newGame } = await import('/src/state.js');
    const world = new WorldView(document.querySelector('#terrain'));
    const keys = ['shepard', 'femshep', 'garrus', 'wrex', 'geth-destroyer'];
    const files = ['shepard-male', 'shepard-female', 'companion-garrus', 'companion-wrex', 'enemy-geth-destroyer'];
    await Promise.all(
      files.map(async (file, i) => {
        const response = await fetch('/assets/' + file + '-animation.json');
        world.registerCharacterAnimation(keys[i], await response.json());
      }),
    );
    const crates = [],
      original = world._crate;
    world._crate = function (x, z, ...rest) {
      const index = this.stage.children.length;
      original.call(this, x, z, ...rest);
      const box = new THREE.Box3().setFromObject(this.stage.children[index]);
      crates.push({ x, z, height: box.max.y - box.min.y });
    };
    window.review = {
      world,
      keys,
      // Read the real material on a coplanar path. Compare it to the old
      // depth test and to the full disk on a clear surface.
      contact() {
        const { renderer } = world;
        const actor = [...world.battleActors.values()].find((actor) => actor.key === 'wrex');
        const disk = actor.shadow.clone();
        disk.material = actor.shadow.material.clone();
        const scene = new THREE.Scene();
        scene.background = new THREE.Color(0xffffff);
        const plane = new THREE.Mesh(new THREE.PlaneGeometry(5, 5), new THREE.MeshBasicMaterial({ color: 0xffffff }));
        plane.rotation.x = -Math.PI / 2;
        plane.position.y = 0.005 + 0.03;
        scene.add(plane, disk);
        const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 500);
        camera.position.set(23, 29, 27);
        camera.lookAt(0, 0, 0);
        const target = new THREE.WebGLRenderTarget(192, 192);
        const bytes = new Uint8Array(192 * 192 * 4);
        const sample = () => {
          renderer.setRenderTarget(target);
          renderer.render(scene, camera);
          renderer.readRenderTargetPixels(target, 0, 0, 192, 192, bytes);
          renderer.setRenderTarget(null);
          let dark = 0;
          for (let i = 0; i < bytes.length; i += 4) if (bytes[i] < 240) dark++;
          return dark;
        };
        const adjusted = sample();
        plane.position.y += .15;
        const occluded = sample();
        plane.position.y -= .15;
        disk.material.polygonOffset = false;
        const previous = sample();
        plane.visible = false;
        const unobstructed = sample();
        target.dispose();
        plane.geometry.dispose();
        plane.material.dispose();
        disk.material.dispose();
        return { previous, adjusted, unobstructed, occluded };
      },
      open(zone, appearance) {
        const party = ['shepard', 'garrus', 'wrex'],
          state = newGame({ appearance });
        crates.length = 0;
        world.setCommanderAppearance(appearance);
        world.setZone(zone, { party });
        world.setMode('explore');
        world.update(0, { render: false });
        const arena = getLevelLayout(zone).arenas[zone + ':encounter-1'];
        world.setPosition(arena);
        world.setBattle(
          createBattle({
            party: party.map((id) => actorFor(id, state)),
            enemies: [{ ...ENEMIES.destroyer, id: 'destroyer-0' }],
            seed: 519,
            mode: 'wait',
          }),
        );
        world.setMode('combat');
        world.update(0, { render: false });
        const distance = (c) => Math.hypot(c.x - arena.x, c.z - arena.z);
        return {
          zone,
          appearance,
          arena,
          crates: crates.sort((a, b) => distance(a) - distance(b)).slice(0, 3),
          measurements: [],
        };
      },
    };
  }, three);
  await page.waitForFunction(() =>
    window.review.keys.every((key) => window.review.world.atlases['combat-' + key]?.image),
  );
  report.arenas = [];
  for (const [zone, appearance] of [
    ['noveria', 'male'],
    ['feros', 'female'],
  ]) {
    const arena = await page.evaluate((args) => window.review.open(...args), [zone, appearance]);
    report.arenas.push(arena);
    for (const pose of [...poses, 'cover']) {
      const values = await page.evaluate((pose) => {
        const { world } = window.review,
          actors = [...world.battleActors.values()];
        for (const actor of actors) {
          actor.state.cover = pose === 'cover';
          actor.alive = pose !== 'down';
          actor.combatPose = pose === 'cover' ? 'aim' : pose;
          actor.combatPoseTime = 1;
        }
        world.update(0, { render: pose === 'aim' });
        return actors.map((actor) => {
          const { body } = actor,
            map = body.material.map;
          const { width: w, height: h } = map.image;
          const canvas = document.createElement('canvas');
          const width = (canvas.width = Math.round(map.repeat.x * w));
          const height = (canvas.height = Math.round(map.repeat.y * h));
          const ctx = canvas.getContext('2d');
          ctx.drawImage(
            map.image,
            Math.round(map.offset.x * w),
            Math.round((1 - map.offset.y - map.repeat.y) * h),
            width,
            height,
            0,
            0,
            width,
            height,
          );
          const pixels = ctx.getImageData(0, 0, width, height).data;
          let first = height,
            last = -1;
          for (let i = 0; i < width * height; i++)
            if (pixels[i * 4 + 3] >= 51) {
              const row = Math.floor(i / width);
              first = Math.min(first, row);
              last = Math.max(last, row);
            }
          const unit = (body.geometry.parameters.height * body.scale.y) / height;
          const round = (n) => Number(n.toFixed(5));
          return {
            key: actor.key,
            pose,
            frame: actor.animationFrame,
            visibleHeight: round((last - first + 1) * unit),
            groundClearance: round(body.position.y + (height / 2 - last - 1) * unit),
          };
        });
      }, pose);
      arena.measurements.push(...values);
      if (pose === 'aim') {
        await capture(page, zone);
        if (zone === 'feros') {
          report.contact = await page.evaluate(() => window.review.contact());
          assert.ok(report.contact.unobstructed > 0);
          assert.equal(report.contact.adjusted, report.contact.unobstructed);
          assert.equal(report.contact.occluded, 0);
        }
      }
    }
  }
  assert.deepEqual(await page.evaluate(() => window.review.world.assetErrors), []);
}
async function workshopReview(page) {
  // Freeze the game clock before opening the static editor. The DOM, canvas
  // and asynchronously fetched atlases still come from the production bundle.
  const clock = Date.now();
  await page.clock.install({ time: new Date(clock) });
  await page.clock.pauseAt(new Date(clock + 3600000));
  const click = async (name, id) =>
    page
      .locator(`[data-do="${name}"]${id ? '[data-id="' + id + '"]' : ''}`)
      .first()
      .press('Enter');
  const choose = (field, id) => page.locator(`[data-field="${field}"][data-id="${id}"]`).press('Enter');
  const response = await page.goto(game.href, { waitUntil: 'domcontentloaded' });
  report.workshop = {
    indexSHA256: sha(await response.body()),
    clock: 'paused',
    compositing: 'software',
    entry: 'new/customization-create',
    files: await page.evaluate(() =>
      [...document.querySelectorAll('script[src],link[rel=stylesheet]')].map(
        (el) => new URL(el.src || el.href).pathname,
      ),
    ),
  };
  assert.equal(
    await page.evaluate(() => Boolean(window.__RELAY_TEST__ || document.querySelector('script[src*="@vite/client"]'))),
    false,
  );
  await click('new');
  await click('customization-create');
  console.log('atelier');
  const field = (name) => page.locator(`[data-visual-change="${name}"]`);
  const preview = async () =>
    page.locator('[data-custom-canvas][data-ready=true]').evaluate((canvas) => {
      const { width, height } = canvas;
      const data = canvas.getContext('2d').getImageData(0, 0, width, height).data;
      let left = width,
        right = -1,
        top = height,
        bottom = -1,
        count = 0;
      for (let i = 0; i < width * height; i++)
        if (data[4 * i + 3] > 80) {
          const x = i % width,
            y = Math.floor(i / width);
          count++;
          left = Math.min(left, x);
          right = Math.max(right, x);
          top = Math.min(top, y);
          bottom = Math.max(bottom, y);
        }
      if (count < 100 || left <= 0 || right >= width - 1 || top <= 0 || bottom >= height - 1)
        throw new Error('Aperçu vide ou rogné');
      return {
        frame: canvas.dataset.frame,
        width,
        height,
        count,
        bounds: [left, top, right, bottom],
        image: canvas.toDataURL(),
      };
    });
  const original = await preview();
  console.log('terrain');

  await choose('face.hairStyle', 'tied');
  assert.match(await field('face.hairStyle').innerText(), /Portrait et zones visibles en jeu/);
  const styled = await preview();
  assert.notEqual(sha(styled.image), sha(original.image));
  console.log('coiffure');
  await choose('face.skinTone', 'deep');
  assert.match(await field('face.skinTone').innerText(), /zones visibles en jeu/);
  const skin = await preview();
  assert.notEqual(sha(skin.image), sha(styled.image));
  await capture(page, 'portrait');
  await click('custom-compare');
  assert.equal(sha((await preview()).image), sha(original.image));
  await click('custom-compare');
  assert.equal(sha((await preview()).image), sha(skin.image));
  console.log('comparaison terrain');
  await click('custom-reset');
  await click('custom-tab', 'armor');
  await click('custom-show-all');
  const origins = [];
  const catalog = JSON.parse(await readFile(new URL('../docs/content-catalog.json', import.meta.url), 'utf8'));
  for (const item of GEAR_CATALOG.filter((i) => i.slot === 'armor')) {
    const origin = armorVisualOrigin(item);
    const entry = catalog.entries.find((row) => row.id === origin.catalogId);
    assert.equal(entry.sourceId, origin.sourceId);
    assert.equal(entry.episode, origin.episode);
    assert.equal(entry.sourceUrl, item.sourceUrl);
    await click('custom-inspect', item.id);
    console.log(item.id);

    const info = page.locator(`[data-inspection-id="${item.id}"] [data-armor-source]`);
    assert.equal(await info.getAttribute('data-armor-source'), origin.sourceId);
    assert.match(
      await info.innerText(),
      item.armorSpecies === 'human' ? /conserve la silhouette N7/ : /réservé à un équipier/,
    );
    if (item.id === 'onyx-human-i') {
      await info.evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
      await capture(page, 'protection');
    }
    origins.push(origin);
  }
  report.origins = origins;
  report.otherEpisodes = otherEpisodes();
  await choose('armor.helmet', 'combat');
  assert.match(await field('armor.helmet').innerText(), /Combat uniquement/);
  await click('custom-pose', 'power');
  const helmet = await preview();
  await click('custom-compare');
  const bare = await preview();
  assert.notEqual(sha(bare.image), sha(helmet.image));
  await click('custom-compare');
  assert.equal(sha((await preview()).image), sha(helmet.image));
  const imageHash = (frame) => sha(Buffer.from(frame.image.split(',')[1], 'base64'));
  report.comparisons = {
    terrain: { initial: imageHash(original), hairstyle: imageHash(styled), hairstyleUnchanged: false, skin: imageHash(skin), compareRestored: true },
    combat: { noHelmet: imageHash(bare), helmet: imageHash(helmet), compareRestored: true },
  };
  await capture(page, 'combat');
  await click('custom-reset');
  report.previews = [];
  for (const appearance of ['male', 'female']) {
    await click('custom-tab', 'character');
    await click('custom-appearance', appearance);
    await click('custom-tab', 'armor');
    await click('custom-pose', 'field');
    for (const view of ['front', 'right', 'back', 'left', ...poses]) {
      const combat = poses.includes(view);
      await click(combat ? 'custom-pose' : 'custom-view', view);
      const { image, ...data } = await preview();
      console.log(appearance, view);
      const expected = combat
        ? (appearance === 'male' ? 'shepard' : 'femshep') + '-combat-' + view
        : appearance === 'male'
          ? 'male-field-' + view
          : 'femshep-walk-' + view + '-0';
      assert.equal(data.frame, expected);
      report.previews.push({ appearance, view, ...data, pngSHA256: sha(Buffer.from(image.split(',')[1], 'base64')) });
    }
  }
  console.log('aperçus');
  assert.equal(new Set(report.previews.map((item) => item.pngSHA256)).size, 16);
  await page.setViewportSize({ width: 390, height: 844 });
  await click('custom-pose', 'field');
  await click('custom-tab', 'character');
  await choose('face.eyeColor', 'green');
  for (const selector of [
    '.customization-screen',
    '.custom-controls',
    '.custom-inspector',
    '[data-visual-change="face.eyeColor"]',
    '.customization-preview',
  ]) {
    assert.ok(
      await page.locator(selector).evaluate((node) => node.clientWidth > 0 && node.scrollWidth <= node.clientWidth + 1),
      selector,
    );
  }
  await field('face.eyeColor').evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
  await capture(page, 'portrait-etroit');
}

await mkdir(output, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH || '/usr/bin/chromium',
  args: [
    '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
    '--disable-accelerated-2d-canvas', '--disable-gpu-compositing',
  ],
});
report.chromium = browser.version();
try {
  for (const check of [scaleReview, workshopReview]) {
    const page = await browser.newPage({
      viewport: check === scaleReview ? { width: 860, height: 540 } : { width: 1280, height: 800 },
    });
    page.setDefaultTimeout(240000);
    page.on('pageerror', (e) => report.errors.push(e.message));
    page.on('requestfailed', (r) => report.errors.push(r.url() + ' ' + r.failure()?.errorText));
    await check(page);
    await page.close();
  }
  assert.deepEqual(report.errors, []);
  report.criteria = reviewCriteria(report);
  report.passed = true;
} catch (error) {
  report.errors.push(error.stack);
  process.exitCode = 1;
} finally {
  await browser.close();
  await writeFile(join(output, 'visuels.json'), JSON.stringify(report, null, 2) + '\n');
  console.log(JSON.stringify({ passed: report.passed, errors: report.errors }));
}

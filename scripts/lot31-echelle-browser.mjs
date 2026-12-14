import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';

const url = new URL('__lot31-echelle__', process.env.DEV_URL || 'http://127.0.0.1:4362/');
const output = process.env.SCALE_OUTPUT || 'test-results/lot31-echelle';
const hash = (bytes) => createHash('sha256').update(bytes).digest('hex');
const report = {
  passed: false,
  errors: [],
  criteria: [],
  at: new Date().toISOString(),
  baseline: execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(),
  sources: {},
  captures: [],
};
for (const file of [
  'src/world.js',
  'src/world-sprite-scale.js',
  'scripts/lot31-echelle-browser.mjs',
  'public/assets/crew-atlas.png',
  'public/assets/shepard-walk-atlas.png',
  'public/assets/shepard-female-walk-atlas.png',
  'public/assets/shepard-female-animation.json',
]) {
  report.sources[file] = hash(await readFile(new URL('../' + file, import.meta.url)));
}
await mkdir(output, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH || '/usr/bin/chromium',
  args: [
    '--use-gl=angle',
    '--use-angle=swiftshader',
    '--enable-unsafe-swiftshader',
    '--disable-accelerated-2d-canvas',
    '--disable-gpu-compositing',
  ],
});
try {
  report.chromium = browser.version();
  const page = await browser.newPage({ viewport: { width: 1060, height: 680 } });
  page.setDefaultTimeout(120000);
  page.on('pageerror', (error) => report.errors.push(error.message));
  page.on('requestfailed', (request) => report.errors.push(request.url()));
  await page.route(url.href, (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><meta charset="utf-8"><link rel="icon" href="data:,"><style>body{margin:0}#world{position:relative;width:100vw;height:100vh}</style><div id="world"></div>',
    }),
  );
  await page.goto(url.href);
  await page.evaluate(async () => {
    const { WorldView } = await import('/src/world.js');
    const world = new WorldView(document.querySelector('#world'));
    for (const [key, file] of [
      ['shepard', 'shepard-male'],
      ['femshep', 'shepard-female'],
      ['garrus', 'companion-garrus'],
      ['wrex', 'companion-wrex'],
      ['geth-destroyer', 'enemy-geth-destroyer'],
    ]) {
      world.registerCharacterAnimation(key, await (await fetch('/assets/' + file + '-animation.json')).json());
    }
    world.visualAccessibility = { ...world.visualAccessibility, ambientPulse: false };
    const party = ['shepard', 'garrus', 'wrex'];
    world.setZone('noveria', { party });
    world.setMode('explore');
    function measure(actor) {
      const { body } = actor,
        map = body.material.map,
        image = map.image;
      const w = Math.round(map.repeat.x * image.width),
        h = Math.round(map.repeat.y * image.height);
      const x = Math.round(map.offset.x * image.width),
        y = Math.round((1 - map.offset.y - map.repeat.y) * image.height);
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(image, x, y, w, h, 0, 0, w, h);
      const pixels = ctx.getImageData(0, 0, w, h).data;
      let first = h,
        last = -1;
      for (let i = 0; i < w * h; i++)
        if (pixels[4 * i + 3] >= 51) {
          const row = Math.floor(i / w);
          first = Math.min(first, row);
          last = Math.max(last, row);
        }
      const unit = (body.scale.y * body.geometry.parameters.height) / h;
      const round = (value) => +value.toFixed(6);
      return {
        key: actor.key,
        crop: [x, y, w, h],
        rows: [first, last + 1],
        height: round((last + 1 - first) * unit),
        foot: round(body.position.y + (h / 2 - last - 1) * unit),
        aspect: round((body.scale.x * body.geometry.parameters.width) / w / unit),
      };
    }
    window.review = { world, measure, party };
  });
  await page.waitForFunction(() =>
    [
      'walk',
      'motion-femshep',
      'crew',
      'combat-shepard',
      'combat-femshep',
      'combat-garrus',
      'combat-wrex',
      'combat-geth-destroyer',
    ].every((k) => window.review.world.atlases[k]?.image),
  );
  report.walk = [];
  for (const appearance of ['male', 'female']) {
    const frames = await page.evaluate((appearance) => {
      const { world, measure } = window.review;
      world.setCommanderAppearance(appearance);
      const actor = world.actors[0],
        rows = [];
      const rate = appearance === 'male' ? world.walkConfig.fps : world.characterAnimations.femshep.fps || 7;
      for (const key of ['KeyS', 'KeyW', 'KeyD', 'KeyA']) {
        world.keys.add(key);
        for (let index = 0; index < 4; index++) {
          world.time = (index + 0.25) / rate;
          world.update(0.008, { render: false });
          rows.push({ direction: actor.walkDirection, index, ...measure(actor) });
        }
        world.keys.clear();
      }
      return rows;
    }, appearance);
    report.walk.push(...frames);
    assert.equal(new Set(frames.map((row) => row.crop.join(','))).size, 16);
    for (const row of frames) {
      assert.ok(Math.abs(row.foot - 0.05) < 0.001, JSON.stringify(row));
      assert.ok(Math.abs(row.height - 2.77) < 0.01);
      assert.equal(row.aspect, 1);
    }
  }
  report.crew = await page.evaluate(() => {
    const { world, measure } = window.review;
    world.setCommanderAppearance('male');
    // A normal unequipped commander uses the last direction at rest.
    // Stop to isolate the companions' baseline from their intentional step.
    world.commanderWeapon = null;
    world.update(0);
    return world.actors.map(measure);
  });
  for (const actor of report.crew) {
    assert.ok(Math.abs(actor.foot - 0.05) < 0.001, JSON.stringify(actor));
    assert.equal(actor.aspect, 1);
  }
  const capture = async (file) => {
    const data = await page.screenshot({ path: join(output, file) });
    report.captures.push({ file, sha256: hash(data) });
  };
  await capture('terrain.png');
  report.battle = await page.evaluate(async () => {
    const { world, measure, party } = window.review;
    const { createBattle } = await import('/src/combat.js');
    const { newGame } = await import('/src/state.js');
    const { actorFor, ENEMIES } = await import('/src/game-data.js');
    const { getLevelLayout } = await import('/src/level-layout-data.js');
    world.keys.clear();
    world.setPosition(getLevelLayout('noveria').arenas['noveria:encounter-1']);
    const state = newGame();
    world.setBattle(
      createBattle({
        party: party.map((id) => actorFor(id, state)),
        enemies: [{ ...ENEMIES.destroyer, id: 'destroyer-0' }],
        seed: 519,
        mode: 'wait',
      }),
    );
    world.setMode('combat');
    world.update(0);
    return [...world.battleActors.values()].map(measure);
  });
  assert.equal(report.battle.length, 4);
  for (const actor of report.battle) {
    const before = report.crew.find((item) => item.key === actor.key);
    if (before) assert.ok(Math.abs(before.height / actor.height - 1) < 0.03);
    assert.ok(Math.abs(actor.foot - 0.05) < 0.001);
    assert.equal(actor.aspect, 1);
  }
  await capture('combat.png');
  assert.deepEqual(await page.evaluate(() => window.review.world.assetErrors), []);
  assert.deepEqual(report.errors, []);
  report.criteria.push({
    id: 'QA-rapport-de-tailles',
    passed: true,
    complete: false,
    observed:
      '32 images de marche dans quatre directions, deux apparences et passage du groupe de trois au combat face au Destructeur à Novéria. Au repos, pieds à 0,050 et proportions des textures préservées.',
    limits:
      'Les références externes donnent des silhouettes et des plans en perspective sans étalon commun. La vérification technique porte sur les unités de scène.',
  });
  report.passed = true;
} catch (error) {
  report.errors.push(error.stack);
  process.exitCode = 1;
} finally {
  await browser.close();
  await writeFile(join(output, 'visuels.json'), JSON.stringify(report, null, 2) + '\n');
  console.log(JSON.stringify({ passed: report.passed, errors: report.errors, crew: report.crew }));
}

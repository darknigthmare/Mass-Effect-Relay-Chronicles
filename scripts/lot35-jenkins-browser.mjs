// Run with Vite in development. Only the launch position is prepared.
// Browser controls select the dossier, the order, the retry and the support reply.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright';
import {
  newGame,
  confirmCampaignBriefing,
  applyResolveCitadel,
  travelCampaign,
  encodeSave,
  decodeSave,
  SAVE_KEY,
} from '../src/state.js';
import { readTopic } from '../src/story.js';
import { WORLD_ZONES } from '../src/world-data.js';
import { fightCampaignBattle } from './helpers/campaign-battle.mjs';

const first = 'eden-prime:encounter-1';
const squad = ['shepard', 'kaidan', 'jenkins'];
const after = ['shepard', 'kaidan', 'ashley'];
const viewport = { width: 1280, height: 720 };
const url = new URL('/?qa', process.env.GAME_URL || 'http://127.0.0.1:4335/').href;
const out = process.env.LOT35_QA_DIR || 'test-results/lot35-browser';
await mkdir(out, { recursive: true });
const atlas = JSON.parse(await readFile('public/assets/companion-jenkins-animation.json', 'utf8')).combat;
const report = {
  baseCommit: 'b596a85c75dbb6629991523ddfb743116dac66d5',
  passed: false,
  errors: [],
  checks: [],
  captures: [],
  samples: [],
  url,
  viewport,
  scope:
    'Partie guidée préparée au premier contact. Chromium, WebGL logiciel, ATB actif en difficulté normale et horloge accélérée. Seconde tentative jouée par la routine de campagne.',
};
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
const page = await browser.newPage({ viewport, deviceScaleFactor: 1 });
page.setDefaultTimeout(90000);
page.on('pageerror', (error) => report.errors.push(error.message));
page.on('response', (r) => {
  if (r.status() >= 400) report.errors.push(r.url() + ' ' + r.status());
});
const click = (selector) =>
  page.evaluate((s) => {
    const el = document.querySelector(s);
    if (!el || el.disabled || !el.getClientRects().length) throw Error('Commande indisponible ' + s);
    el.click();
  }, selector);
const disk = async () => decodeSave(await page.evaluate((key) => localStorage.getItem(key), SAVE_KEY));
const capture = async (id) => {
  const name = 'jenkins-' + id + '.jpg';
  const bytes = await page.screenshot({ path: join(out, name), type: 'jpeg', quality: 93 });
  assert.ok(bytes.length > 50000, 'Capture vide ' + id);
  report.captures.push({
    ...viewport,
    file: 'docs/lot35/qa/' + name,
    sha256: createHash('sha256').update(bytes).digest('hex'),
  });
};

function launchSave() {
  const s = newGame({ guidedPrologue: true, mode: 'active', difficulty: 'normal' });
  s.settings.sound = false;
  s.settings.reducedMotion = false;
  assert.ok(readTopic(s, 'jenkins', 'eden-prime').ok);
  assert.ok(confirmCampaignBriefing(s).ok);
  assert.ok(applyResolveCitadel(s, 'nihlus', 'colony').ok);
  assert.ok(travelCampaign(s, 'eden-prime').ok);
  const { x, z } = WORLD_ZONES['eden-prime'].pois.find((p) => p.id === first);
  s.position = { x, z };
  return encodeSave(s);
}

// Read through the renderer. The body uses a pose-sized canvas here, so
// verify both the source atlas and the actual sampled canvas, including edges.
async function atlasCheck() {
  const result = await page.evaluate(({ frames }) => {
    const world = window.__RELAY_TEST__.getWorld(),
      image = world.atlases['combat-jenkins'].image;
    const { width, height } = image,
      canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(image, 0, 0);
    const data = ctx.getImageData(0, 0, width, height).data;
    const poses = Object.values(frames).map(({ pose, rect: [x, y, w, h] }) => ({
      pose,
      x,
      y,
      w,
      h,
      alphaPixels: 0,
      padding: [w, h, w, h],
    }));
    let outside = 0;
    for (let i = 0; i < width * height; i++) {
      if (data[i * 4 + 3] < 51) continue;
      const px = i % width,
        py = Math.floor(i / width);
      const region = poses.find(({ x, y, w, h }) => px >= x && px < x + w && py >= y && py < y + h);
      if (!region) {
        outside++;
        continue;
      }
      region.alphaPixels++;
      const { x, y, w, h } = region,
        m = [px - x, py - y, x + w - px - 1, y + h - py - 1];
      for (let j = 0; j < 4; j++) region.padding[j] = Math.min(region.padding[j], m[j]);
    }
    return { source: new URL(image.src).pathname, width, height, threshold: 51, outside, poses };
  }, atlas);
  assert.ok(result.source.endsWith('/' + atlas.file));
  assert.deepEqual([result.width, result.height], [atlas.width, atlas.height]);
  assert.equal(result.outside, 0);
  for (const f of result.poses) {
    assert.ok(f.alphaPixels > 1000);
    assert.ok(f.padding.every((v) => v >= 8));
  }
  return result;
}

async function pose(id, expected) {
  const sample = await page.evaluate(() => {
    const qa = window.__RELAY_TEST__,
      w = qa.getWorld(),
      b = qa.getBattle();
    w.update(0);
    const view = w.battleActors.get('jenkins'),
      body = view.body,
      mat = body.material,
      map = mat.map;
    const { width, height } = map.image;
    const ctx = map.image.getContext('2d', { willReadFrequently: true });
    const bytes = ctx.getImageData(0, 0, width, height).data;
    let alphaPixels = 0,
      borderPixels = 0;
    for (let i = 0; i < width * height; i++) {
      if (bytes[4 * i + 3] < 51) continue;
      alphaPixels++;
      if (i % width === 0 || i % width === width - 1 || i < width || i >= width * (height - 1)) borderPixels++;
    }
    const positions = body.geometry.attributes.position;
    const corners = Array.from({ length: positions.count }, (_, i) => {
      const p = body.position
        .clone()
        .fromBufferAttribute(positions, i)
        .applyMatrix4(body.matrixWorld)
        .project(w.camera);
      return [Math.round(((1 + p.x) * innerWidth) / 2), Math.round(((1 - p.y) * innerHeight) / 2)];
    });
    const actor = b.actors.find((a) => a.id === 'jenkins');
    const event = b.events
      .filter(
        (e) => (e.type === 'damage' && e.targetId === 'jenkins') || (e.type === 'action' && e.actorId === 'jenkins'),
      )
      .at(-1);
    return {
      encounter: b.encounterId,
      phase: b.staging.phase,
      elapsed: Number(b.elapsed.toFixed(2)),
      frame: view.animationFrame,
      rendered: map.userData.relayAnimationFrame.id,
      rect: map.userData.weaponMount.rect,
      canvas: [width, height],
      corners,
      alphaPixels,
      borderPixels,
      visible:
        w.mode === 'combat' &&
        view.group.visible &&
        body.visible &&
        mat.visible &&
        mat.opacity > 0 &&
        w.renderer.info.render.calls > 0,
      alive: view.alive,
      hp: actor.hp,
      shield: Number(actor.shield.toFixed(2)),
      event: event && [event.type, event.actorId, event.actionId],
      assetErrors: w.assetErrors,
    };
  });
  report.samples.push({ id, ...sample });
  const frame = atlas.frames[expected];
  assert.equal(sample.encounter, first);
  assert.equal(sample.frame, frame.id);
  assert.equal(sample.rendered, frame.id);
  assert.deepEqual(sample.rect, frame.rect);
  assert.deepEqual(sample.canvas, frame.rect.slice(2));
  assert.equal(sample.borderPixels, 0);
  assert.ok(sample.alphaPixels > 1000 && sample.visible);
  assert.ok(sample.corners.every(([x, y]) => x > 0 && x < viewport.width && y > 0 && y < viewport.height));
  assert.equal(sample.alive, expected !== 'down');
  assert.equal(sample.hp === 0, expected === 'down');
  if (expected === 'power') assert.deepEqual(sample.event, ['action', 'jenkins', 'reposition']);
  if (expected === 'hit') assert.equal(sample.event[0], 'damage');
  assert.deepEqual(sample.assetErrors, []);
  await capture(id);
}

const advance = async (seconds = 0, until = null) =>
  page.evaluate(
    ({ seconds, until }) => {
      const qa = window.__RELAY_TEST__,
        world = qa.getWorld(),
        b = qa.getBattle();
      const actor = b.actors.find((a) => a.id === 'jenkins');
      for (let i = 0; i < Math.round(seconds * 10) && !b.winner; i++) {
        qa.step(0.1);
        world.update(0.05, { render: false });
        world.update(0.05, { render: false });
        // Sample a health loss, after the simultaneous shield effects have ended.
        if (until === 'hit' && actor.hp === actor.maxHp) continue;
        if (until && world.battleActors.get('jenkins').animationFrame === 'jenkins-combat-' + until) return;
      }
      if (until) throw Error('Pose absente ' + until);
    },
    { seconds, until },
  );

const stage = (seconds) =>
  page.evaluate((dt) => {
    const qa = window.__RELAY_TEST__;
    for (let i = 1; i < Math.ceil(dt / 0.05); i++) qa.getWorld().update(0.05, { render: false });
    qa.stageStep(dt);
  }, seconds);
const screen = () => page.evaluate(() => window.__RELAY_TEST__.getUI().screen);
const reply = (id) => click('[data-do="dialogue-choice"][data-reply-id="' + id + '"]');
const characterStatus = () =>
  page.evaluate(() => {
    const qa = window.__RELAY_TEST__,
      state = qa.getState(),
      w = qa.getWorld();
    return {
      stage: document.querySelector('[data-jenkins-service]')?.dataset.jenkinsService,
      party: state.party,
      loss: state.lost,
      flag: state.flags.jenkinsLost === true,
      record: state.jenkinsService,
      active: w.actors.some((a) => a.key === 'jenkins' && a.group.visible) || w.battleActors.has('jenkins'),
      actorButton: !!document.querySelector('[data-do="crew-select"][data-id="jenkins"]'),
    };
  });

try {
  const time = Date.now();
  await page.clock.install({ time: new Date(time) });
  await page.clock.pauseAt(new Date(time + 3600000));
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page
    .locator('#save-import')
    .setInputFiles({ name: 'eden.json', mimeType: 'application/json', buffer: Buffer.from(launchSave()) });
  await page.locator('#transition.active').waitFor({ state: 'attached' });
  await page.clock.fastForward(5100);
  assert.equal(await page.evaluate(() => window.__RELAY_TEST__.getWorld().getNearby()?.id), first);
  await page.keyboard.press('KeyC');
  report.deployment = await characterStatus();
  assert.equal(report.deployment.stage, 'deployed');
  assert.deepEqual(report.deployment.party, squad);
  assert.ok(report.deployment.active && !report.deployment.actorButton);
  assert.match(await page.locator('.squad-footer').innerText(), /Kaidan et Jenkins/i);
  await click('[data-do=jenkins-service]');
  await reply('colony');
  assert.match(await page.locator('[data-jenkins-service]').innerText(), /découverte prothéenne/);
  assert.deepEqual((await disk()).jenkinsService, { call: 'colony', memorial: null });
  await capture('liaison');
  await page.keyboard.press('Escape');
  await page.keyboard.press('KeyE');
  await stage(1.3);
  report.atlas = await atlasCheck();
  await pose('visee', 'aim');
  await advance(5);
  await click('#combat-jenkins');
  await click('[data-do=battle-action][data-id=reposition]');
  await advance(0.4);
  await page.clock.fastForward(175);
  await pose('action', 'power');
  await advance(0.9);
  await pose('apres-action', 'aim');
  await advance(120, 'hit');
  await page.clock.fastForward(175);
  await pose('impact', 'hit');
  await advance(0.6);
  await pose('apres-impact', 'aim');
  await advance(240, 'down');
  await advance(0.6);
  await page.clock.fastForward(175);
  await pose('ko', 'down');
  const ko = await disk();
  assert.deepEqual(ko.party, squad);
  assert.deepEqual(ko.lost, []);
  assert.ok(!ko.flags.jenkinsLost && !ko.cleared.includes(first));
  report.atKO = { party: ko.party, lost: ko.lost, cleared: ko.cleared };
  await advance(300);
  await stage(1.3);
  assert.equal(await screen(), 'defeat');
  await click('[data-do=retry]');
  await stage(1.3);
  await pose('reprise', 'aim');
  assert.equal(report.samples.at(-1).hp, report.samples[0].hp);
  const won = await fightCampaignBattle(page);
  assert.equal(won.winner, 'party');
  await stage(1.3);
  assert.equal(await screen(), 'victory');
  assert.deepEqual((await disk()).lost, []);
  report.beforeClaim = await page.evaluate(() => {
    const b = window.__RELAY_TEST__.getBattle();
    return { winner: b.winner, jenkinsHP: b.actors.find((a) => a.id === 'jenkins').hp };
  });
  assert.ok(report.beforeClaim.jenkinsHP > 0);
  await click('[data-do=claim-victory]');
  const pending = await disk();
  assert.deepEqual(pending.party, ['shepard', 'kaidan']);
  assert.deepEqual(pending.lost, ['jenkins']);
  assert.ok(pending.flags.jenkinsLost && pending.cleared.includes(first));
  report.afterClaim = {
    party: pending.party,
    lost: pending.lost,
    flag: pending.flags.jenkinsLost,
    cleared: pending.cleared,
  };
  await reply('comfort');
  await page.keyboard.press('KeyC');
  assert.equal((await characterStatus()).stage, 'lost');
  await click('[data-do=jenkins-service]');
  assert.equal(await page.evaluate(() => window.__RELAY_TEST__.getUI().dialogue.portrait), 'shepard');
  await reply('name');
  await page.reload({ waitUntil: 'domcontentloaded' });
  await click('[data-do=continue]');
  await page.locator('#transition.active').waitFor({ state: 'attached' });
  await page.clock.fastForward(5100);
  await page.keyboard.press('KeyC');
  report.restored = await characterStatus();
  assert.deepEqual(report.restored, {
    stage: 'lost',
    party: after,
    loss: ['jenkins'],
    flag: true,
    record: { call: 'colony', memorial: 'name' },
    active: false,
    actorButton: false,
  });
  assert.equal(await page.locator('[data-do=jenkins-service]').count(), 0);
  assert.match(await page.locator('[data-jenkins-service]').innerText(), /habitants aux fenêtres/);
  await click('[data-jenkins-service] summary');
  assert.match(await page.locator('[data-jenkins-service]').innerText(), /découverte prothéenne/);
  await capture('memoire');
  assert.deepEqual(report.errors, []);
  report.checks.push(
    {
      id: 'CHR-jenkins',
      passed: true,
      complete: true,
      observed:
        'Jenkins est déployé avec Shepard et Kaidan. Après son KO, une défaite et une nouvelle tentative rétablissent ses PV. La victoire est acquise avec ' +
        report.beforeClaim.jenkinsHP +
        ' PV pour Jenkins. Seule sa validation consigne la perte. Au rechargement après le soutien à Ashley, le groupe et les deux entrées du dossier sont conservés.',
      note: 'Liaison facultative avant le premier contact, puis dossier de Shepard et transmission archivée.',
      limits:
        'La perte est rattachée au premier groupe geth de cette campagne. La scène originale avec les drones n’est pas rejouée.',
      implementationPaths: [
        'src/jenkins-service.js',
        'src/main.js',
        'src/state.js',
        'src/eden-prologue.js',
        'src/frontier-characters.js',
      ],
    },
    {
      id: 'SPR-jenkins-combat',
      passed: true,
      complete: true,
      observed:
        'Visée, contournement, impact et KO affichés sur le premier combat. Retour vérifié à la visée après chaque pose temporaire et après la nouvelle tentative. Aucun pixel de silhouette au seuil 51 hors des quatre cadres du PNG ou sur un bord des quatre textures rendues.',
      note: 'Quatre poses existantes contrôlées dans Chromium avec le HUD de campagne et l’ordre « Contournement » en jeu.',
      limits:
        'Quatre poses fixes de trois quarts, une caméra de combat et une définition contrôlée. Aucune animation continue ni comparaison visuelle avec le jeu d’origine.',
      implementationPaths: [
        'src/world.js',
        'src/companion-animation-data.js',
        'src/weapon-presentation.js',
        'src/combat.js',
        'src/encounter-motion.js',
        'src/encounter-direction.js',
      ],
    },
  );
  report.passed = true;
  console.log(
    'Jenkins',
    report.samples.map(({ id, frame }) => [id, frame]),
    report.restored,
  );
} catch (error) {
  report.errors.push(error.message);
  console.error(
    await page
      .evaluate(() => ({
        screen: window.__RELAY_TEST__?.getUI().screen,
        visible: document.body.innerText.slice(0, 270),
      }))
      .catch(() => null),
  );
  throw error;
} finally {
  await writeFile(join(out, 'jenkins.json'), JSON.stringify(report, null, 2) + '\n');
  await browser.close();
}

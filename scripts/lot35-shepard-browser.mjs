// Public dossier flow is shared with the packaged build. Only the development
// checks below force animation events and HP to isolate the recovery transition.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import { encounterFixture } from '../tests/helpers/lot34-encounters.js';
import { decisionFixtures, scenarios, signal, returnAboard } from '../tests/helpers/lot35-decisions.js';
import { SAVE_KEY, decodeSave, encodeSave } from '../src/state.js';
import { initialCustomization } from '../src/customization.js';
import { fightCampaignBattle } from './helpers/campaign-battle.mjs';

const production = process.argv.includes('--production');
const url = new URL(production ? '/' : '/?qa', process.env.GAME_URL || 'http://127.0.0.1:4335/').href;
const out = process.env.LOT35_OUTPUT || 'test-results/lot35-shepard';
await mkdir(out, { recursive: true });
const report = {
  baseCommit: 'b596a85c75dbb6629991523ddfb743116dac66d5',
  production,
  url,
  errors: [],
  captures: [],
  scenarios: [],
  checks: [],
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
const hash = (bytes) => createHash('sha256').update(bytes).digest('hex');
const poi = 'eden-prime:encounter-2';
async function scenario(appearance) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  page.setDefaultTimeout(30000);
  page.on('pageerror', (e) => report.errors.push(e.message));
  page.on('response', (r) => {
    if (r.status() >= 400) report.errors.push(r.url());
  });
  const click = async (selector) =>
    page
      .locator(selector)
      .first()
      .evaluate((b) => {
        if (b.disabled) throw Error('Disabled ' + b.outerHTML);
        b.scrollIntoView({ block: 'center', behavior: 'instant' });
        b.click();
      });
  const action = (id) => click('[data-do="' + id + '"]');
  const shot = async (id) => {
    const name = 'shepard-' + appearance + '-' + id + '.jpg';
    const bytes = await page.screenshot({ path: out + '/' + name, type: 'jpeg', quality: 91 });
    report.captures.push({
      file: production ? out + '/' + name : 'docs/lot35/qa/' + name,
      sha256: hash(bytes),
      ...page.viewportSize(),
    });
  };
  const read = async () => decodeSave(await page.evaluate((key) => localStorage.getItem(key), SAVE_KEY));
  const load = async (s) => {
    assert.ok(decodeSave(encodeSave(s)));
    await page
      .locator('#save-import')
      .setInputFiles({ name: 'partie.json', mimeType: 'application/json', buffer: Buffer.from(encodeSave(s)) });
    await page.locator('#transition.active').waitFor({ state: 'attached' });
    await page.clock.fastForward(5100);
  };
  const female = appearance === 'female';
  const state = Object.assign(encounterFixture(poi), {
    name: female ? 'Rina' : 'Alex',
    appearance,
    classId: female ? 'engineer' : 'adept',
    origin: female ? 'colonist' : 'earthborn',
    psychologicalProfile: female ? 'ruthless' : 'war-hero',
    customization: initialCustomization(appearance),
  });
  Object.assign(state.customization.face, {
    skinTone: female ? 'tan' : 'brown',
    hairStyle: female ? 'tied' : 'cropped',
    hairColor: female ? 'black' : 'grey',
    eyeColor: 'green',
    preset: female ? 'colonist' : 'veteran',
  });
  state.customization.armor.primary = female ? 'alliance' : 'olive';
  const result = {
    appearance,
    name: state.name,
    origin: state.origin,
    profile: state.psychologicalProfile,
    classId: state.classId,
  };
  report.scenarios.push(result);
  const time = Date.now();
  await page.clock.install({ time: new Date(time) });
  await page.clock.pauseAt(new Date(time + 3600000));
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  assert.equal(await page.evaluate(() => !!window.__RELAY_TEST__), !production);
  await load(state);
  console.log(appearance, 'dossier');
  await page.keyboard.press('Escape');
  await action('dossier');
  assert.equal(await page.locator('.commander-name').innerText(), state.name);
  const face = async (selector) =>
    page
      .locator(selector + ' svg.custom-face-art')
      .evaluate((n) => n.outerHTML.replaceAll(/(?:record|dialogue|loadout)-face/g, 'profile'));
  const portrait = await face('.commander-portrait');
  assert.match(portrait, /iris vert/);
  result.portrait = hash(portrait);
  await page.locator('.personal-scan canvas[data-ready="true"]').waitFor({ state: 'attached' });
  await page.locator('.personal-entries').evaluate((n) => n.scrollIntoView({ block: 'end', behavior: 'instant' }));
  assert.equal(await page.locator('[data-do="personal-record"]:disabled').count(), 2);
  await shot('dossier');
  if (female) {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.locator('.personal-entries').evaluate((n) => n.scrollIntoView({ block: 'center', behavior: 'instant' }));
    assert.ok(await page.locator('.personal-log').evaluate((n) => n.scrollWidth <= n.clientWidth + 1));
    await shot('mobile');
    await page.setViewportSize({ width: 1280, height: 800 });
  }
  await action('personal-record');
  assert.equal(await face('.dialogue-portrait'), portrait);
  assert.equal(
    await page
      .locator('.speaker')
      .innerText()
      .then((t) => t.toLowerCase()),
    ((female ? 'Commandante ' : 'Commandant ') + state.name).toLowerCase(),
  );
  result.prompt = await page.locator('.dialogue-text').innerText();
  assert.match(result.prompt, female ? /Mindoir.*télémétrie/ : /Terre.*concentration/);
  // Render Eden Prime again after resizing the viewport under the paused test clock.
  await page.clock.runFor(48);
  await shot('entree');
  await click('[data-do="dialogue-choice"][data-index="2"]');
  assert.equal((await read()).shepardLog, undefined);
  await action('personal-record');
  await click('[data-do="dialogue-choice"][data-index="' + (female ? 1 : 0) + '"]');
  const saved = await read();
  assert.deepEqual(saved.shepardLog, { 0: female ? 'quiet' : 'names' });
  for (const k of ['name', 'origin', 'appearance', 'classId', 'psychologicalProfile', 'customization'])
    assert.deepEqual(saved[k], state[k]);
  const text = await page.locator('.dialogue-text').innerText();
  await action('dialogue-choice');
  await action('dossier-back');
  await click('.screen-foot [data-do="close"],.button-row [data-do="close"]');
  await action('equipment');
  assert.equal(await face('.eq-portrait'), portrait);
  await load(saved);
  await action('squad');
  await action('dossier');
  await action('personal-record');
  assert.equal(await page.locator('.dialogue-text').innerText(), text);
  assert.equal(await page.locator('[data-do="dialogue-choice"]').count(), 1);
  await action('dialogue-choice');
  await action('dossier-back');
  assert.equal(await page.locator('[data-do="crew-confirm"]').count(), 1);
  await action('close');
  result.replayed = true;
  if (production) {
    console.log(appearance, 'rapports');
    const { crisis } = decisionFixtures(scenarios[0]);
    signal(crisis, female ? 'aa-tower' : 'bomb-site', female ? 'save-ashley' : 'save-kaidan');
    const late = returnAboard(crisis);
    await load(late);
    await action('journal');
    await click('[data-do="journal-tab"][data-id="reports"]');
    const summary = await page.locator('[data-decision-report]').innerText();
    assert.match(summary, /Virmire/i);
    assert.match(summary, female ? /évacué Ashley/ : /évacué Kaidan/);
    const log = await page.locator('.journal-reports').innerText();
    assert.match(log, female ? /secouru Ashley/ : /secouru Kaidan/);
    assert.doesNotMatch(log, /Objectif accompli · décision/);
    result.summary = summary;
    await shot('rapports');
    await page.close();
    return;
  }
  console.log(appearance, 'combat');
  await page.keyboard.press('KeyE');
  await page.evaluate(() => window.__RELAY_TEST__.stageStep(1.6));
  await page.waitForFunction(
    () => {
      const w = window.__RELAY_TEST__.getWorld();
      return !!w.atlases['combat-' + w.battleActors.get('shepard')?.key]?.image?.width;
    },
    null,
    { polling: 100 },
  );
  result.poses = await page.evaluate(() => {
    const qa = window.__RELAY_TEST__,
      b = qa.getBattle(),
      w = qa.getWorld(),
      s = b.actors.find((a) => a.id === 'shepard'),
      actor = w.battleActors.get(s.id);
    const enemy = b.actors.find((a) => a.team === 'enemy').id;
    const hp = s.hp;
    const samples = [];
    function sample() {
      const source = actor.body.material.map;
      const frame = w._combatAnimationConfig(actor).frames[actor.animationFrame.split('-').at(-1)];
      const [x, y, width, height] = frame.rect;
      const map = source.userData.relayCustomizationSource || source;
      const { width: iw, height: ih } = map.image;
      const rect = [
        map.offset.x * iw,
        (1 - map.offset.y - map.repeat.y) * ih,
        map.repeat.x * iw,
        map.repeat.y * ih,
      ].map(Math.round);
      const body = actor.body;
      samples.push({
        key: actor.key,
        frame: actor.animationFrame,
        rect,
        frameRect: frame.rect,
        zeroRoll: body.rotation.z === 0,
        aspect:
          Math.abs(
            (body.geometry.parameters.width * body.scale.x) / (body.geometry.parameters.height * body.scale.y) -
              width / height,
          ) < 0.0001,
        cropped: rect.join() === frame.rect.join() || rect.join() === [0, 0, width, height].join(),
        tinted: !!source.userData.relayCustomizationSource,
      });
    }
    for (const pose of ['aim', 'power', 'hit', 'down']) {
      s.hp = pose === 'down' ? 0 : hp;
      s.cover = false;
      w.setBattle(b);
      if (pose === 'hit') w.playEvent({ type: 'damage', targetId: s.id });
      else if (pose !== 'down')
        w.playEvent({ type: 'action', actorId: s.id, actionId: pose === 'power' ? 'warp' : 'shoot', targetId: enemy });
      w.update(0, { render: false });
      sample();
    }
    s.hp = hp;
    w.setBattle(b);
    for (let i = 0; i < 12; i++) {
      w.update(0.05, { render: false });
      if ([0, 3, 8, 11].includes(i)) sample();
    }
    return samples;
  });
  console.log(result.poses.map((p) => p.frame));
  assert.deepEqual(
    result.poses.map((p) => p.frame.split('-').at(-1)),
    ['aim', 'power', 'hit', 'down', 'down', 'hit', 'aim', 'aim'],
  );
  for (const p of result.poses) {
    assert.equal(p.key, female ? 'femshep' : 'shepard');
    assert.ok(p.zeroRoll && p.cropped && p.aspect && p.tinted, JSON.stringify(p));
  }
  const victory = await fightCampaignBattle(page);
  assert.equal(victory.winner, 'party');
  // Exercise the exit branch with a downed commander, independent of ally AI.
  result.exit = await page.evaluate(() => {
    const qa = window.__RELAY_TEST__,
      w = qa.getWorld();
    qa.getBattle().actors.find((a) => a.id === 'shepard').hp = 0;
    if (!qa.claim()) throw Error('claim');
    const actor = w.actors[0],
      frames = [];
    for (let i = 0; i < 14; i++) {
      w.update(0.05, { render: false });
      if ([0, 4, 8, 13].includes(i))
        frames.push([actor.animationFrame, actor.recoveryTime ?? null, actor.body.rotation.z]);
    }
    const cleared = qa.getState().cleared;
    w.startCommanderRecovery();
    w.update(0.05, { render: false });
    w.keys.add('KeyW');
    w.update(0.05, { render: false });
    w.keys.delete('KeyW');
    const cancelled = actor.recoveryTime === undefined;
    w.visualAccessibility = { ...w.visualAccessibility, reducedMotion: true };
    w.startCommanderRecovery();
    w.update(0.05);
    return { frames, cleared, cancelled, still: actor.recoveryTime === undefined, errors: w.assetErrors };
  });
  assert.deepEqual(
    result.exit.frames.slice(0, 3).map((f) => f[0].split('-').at(-1)),
    ['down', 'hit', 'aim'],
  );
  assert.ok(result.exit.frames.every((f) => f[2] === 0));
  assert.equal(result.exit.frames.at(-1)[1], null);
  assert.ok(result.exit.cleared.includes(poi) && result.exit.cancelled && result.exit.still);
  assert.deepEqual(result.exit.errors, []);
  await page.close();
}
try {
  for (const appearance of ['female', 'male']) await scenario(appearance);
  assert.deepEqual(report.errors, []);
  if (!production)
    report.checks = [
      {
        id: 'CHR-shepard',
        passed: true,
        complete: true,
        observed:
          'Deux identités importées et relues en jeu. Le dossier, les dialogues et l’équipement emploient le même portrait. Les deux sprites reçoivent la personnalisation. La classe, le nom, l’origine et le profil survivent à la relecture.',
        note: 'Portrait partagé et journal personnel à trois périodes, avec reprise après sauvegarde.',
        limits:
          'Le portrait vectoriel détaille le visage. Sur le terrain, les silhouettes du dépôt et la palette assurent la continuité visuelle. Les traits fins ne sont pas redessinés à cette échelle.',
        implementationPaths: [
          'src/shepard-panel.js',
          'src/shepard-panel.css',
          'src/shepard-log.js',
          'src/main.js',
          'src/loadout-ui.js',
          'src/state.js',
          'src/customization-ui.js',
          'src/customization-render.js',
        ],
      },
      {
        id: 'SPR-shepard-combat',
        passed: true,
        complete: true,
        observed:
          'Les huit cadrages respectent les rectangles et proportions des atlas et la pose au sol reste horizontale. Les deux présentations se relèvent en combat et au retour sur le terrain. Mouvement et réduction des animations interrompent la relève.',
        note: 'Relève animée de 0,55 s avec appui intermédiaire et retour à la posture active.',
        limits:
          'Animation par poses existantes. La QA déclenche les événements de rendu et impose les PV de contrôle, y compris après une victoire jouée avec les ordres ATB.',
        implementationPaths: ['src/encounter-motion.js', 'src/world.js', 'src/main.js'],
      },
    ];
  report.passed = true;
} finally {
  await browser.close();
  await writeFile(out + '/' + (production ? 'public' : 'shepard') + '.json', JSON.stringify(report, null, 2) + '\n');
}

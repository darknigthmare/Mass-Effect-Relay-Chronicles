import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { mkdir, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { drillsFor, localStudio, studioKey, loadDrill, drillOrders, drillOutcome } from '../src/comic-atb.js';
import { chronicleStorageKey, createChronicle, decodeChronicle } from '../src/chronicles.js';
import { UNIVERSE_WORKS } from '../src/universe-data.js';
const url = process.env.GAME_URL || 'http://127.0.0.1:4332/';
const output = process.env.LOT31_ATB_DIR || 'test-results/lot31-coordination';
await mkdir(output, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH || '/usr/bin/chromium',
  args: [
    '--disable-gpu-compositing',
    '--disable-accelerated-2d-canvas',
    '--no-sandbox',
    '--use-gl=angle',
    '--use-angle=swiftshader',
    '--enable-unsafe-swiftshader',
    '--mute-audio',
  ],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 840 }, hasTouch: true, reducedMotion: 'reduce' });
page.setDefaultTimeout(45000);
const report = {
  passed: false,
  url,
  browser: browser.version(),
  clock: 'Horloge Chromium pilotée entre les ordres. Son coupé.',
  checks: [],
  captures: [],
  errors: [],
};
page.on('pageerror', (err) => report.errors.push(err.message));
page.on('response', (res) => {
  if (res.status() >= 400 && !res.url().endsWith('/favicon.ico'))
    report.errors.push(res.status() + ' ' + new URL(res.url()).pathname);
});
const win = page.locator('dialog.drill-window[open]');
const press = async (key, extra = '') => win.locator(`[data-drill="${key}"]${extra}`).first().press('Enter');
const read = (key) => page.evaluate((k) => localStorage.getItem(k), key);
const choose = async (id, value) => page.locator('#chronicle-' + id).selectOption(value);
const launch = async () => {
  await page.locator('[data-do=comic-drills]').first().press('Enter');
  await win.waitFor();
};
const close = async () => {
  await page.keyboard.press('Escape');
  await page.clock.fastForward(30);
  await page.locator('dialog.drill-window').waitFor({ state: 'detached' });
};
async function capture(name) {
  const file = 'coordination-' + name + '.png';
  const data = await page.screenshot({ path: join(output, file) });
  report.captures.push({ file, ...page.viewportSize(), sha256: createHash('sha256').update(data).digest('hex') });
}
const inspect = () =>
  win.evaluate((el) => ({
    id: el.dataset.drillId,
    result: el.dataset.result,
    actors: [...el.querySelectorAll('.drill-lane')].map((l) => l.querySelector('strong')?.textContent || null),
    choices: [...el.querySelectorAll('[data-drill=order]')].map((b) => [
      Number(b.dataset.index),
      b.dataset.move,
      b.querySelector('span').textContent,
      !b.disabled,
    ]),
    log: [...el.querySelectorAll('.drill-ledger li')].map((l) => l.textContent),
    pace: Number(el.querySelector('[data-drill=pace][aria-pressed=true]').dataset.value),
    overflow: el.scrollWidth - el.clientWidth,
    clock: el.querySelector('[data-drill-clock]')?.textContent || '',
    pause: el.querySelector('[data-drill=pause]')?.textContent || '',
    ticks: el.querySelector('progress')?.value || 0,
  }));
async function resolve() {
  for (let i = 0; i < 20; i++) {
    await page.clock.fastForward(250);
    if (!(await win.locator('progress').count())) return;
  }
  assert.fail('Préparation bloquée');
}
const cases = {
  RED: ['red', 'red-dossier-duo'],
  EVO: ['evo-aftermath', 'evo-4-role-artefact'],
  INV: ['inv', 'inv-briefing-commun'],
  HOM: ['hom-4-liara', 'hom-liara-archive-access'],
  FOU: ['fou-5', 'fou-duo-triage'],
  INC: ['inc'],
  INQ: ['inq'],
  CON: ['con'],
  HWB: ['hwb'],
  DIS: ['dis', 'dis-fiche-de-couverture'],
  BLA: [''],
};
try {
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  assert.equal(await page.evaluate(() => Object.hasOwn(window, '__RELAY_TEST__')), false);
  await page.locator('[data-do=chronicles]').first().press('Enter');
  await page.locator('#chronicle-media').waitFor();
  const campaign = await read('relay-chronicles.save.v1');
  const now = Date.now();
  await page.clock.install({ time: new Date(now) });
  await page.clock.pauseAt(new Date(now + 60000));
  for (const [mediaId, [periodId, dossier]] of Object.entries(cases)) {
    console.log(mediaId, periodId, dossier);
    const studio = mediaId === 'BLA';
    const context = { mediaId, periodId, galaxy: UNIVERSE_WORKS.find((w) => w.id === mediaId).galaxy };
    const def = studio ? localStudio() : drillsFor(context).find((d) => !dossier || d.id === dossier);
    const key = studio ? studioKey : chronicleStorageKey(context);
    async function saved() {
      const bytes = await read(key);
      if (studio) return loadDrill(def, JSON.parse(bytes));
      const session = decodeChronicle(bytes);
      assert.ok(session, 'Chronique invalide');
      const { comicDrills, ...rest } = session;
      assert.deepEqual(rest, createChronicle(context));
      return loadDrill(def, comicDrills[def.id]);
    }
    async function openPeriod() {
      await choose('media', mediaId);
      if (periodId && (await page.locator('#chronicle-period').inputValue()) !== periodId)
        await choose('period', periodId);
      await launch();
    }
    if (mediaId === 'HWB') await page.setViewportSize({ width: 390, height: 844 });
    await openPeriod();
    if (dossier && (await win.getAttribute('data-drill-id')) !== dossier)
      await win.locator('select').selectOption(dossier);
    const initial = await inspect();
    assert.equal(initial.id, def.id);
    assert.deepEqual(
      initial.actors.filter(Boolean),
      def.crew.map((a) => a.name),
    );
    assert.ok(initial.overflow <= 1);
    if (mediaId === 'RED') await capture('duo');
    await press('pace', '[data-value="0.5"]');
    const index = def.crew.length - 1;
    await press('order', `[data-index="${index}"][data-move=skill]`);
    for (let f = 0; f < 3; f++) await page.clock.fastForward(200);
    await page.keyboard.press('Space');
    const pause = await inspect();
    assert.ok(pause.clock.includes(' s / ') && pause.ticks > 0 && pause.pause === 'Reprendre', JSON.stringify(pause));
    await page.clock.fastForward(5000);
    assert.deepEqual(await inspect(), pause);
    assert.equal((await saved()).charge, pause.ticks);
    if (mediaId === 'HWB') await capture('cap');
    await close();
    await choose('media', '');
    await openPeriod();
    assert.deepEqual(await inspect(), pause);
    await press('pace', '[data-value="1.5"]');
    await press('pause');
    await resolve();
    const one = await inspect();
    const s = await saved();
    assert.equal(s.history.length, 1);
    assert.deepEqual(
      one.actors,
      def.lanes.map((_, i) => def.crew[s.positions.indexOf(i)]?.name || null),
    );
    assert.deepEqual(
      one.choices,
      drillOrders(def, s).map((m) => [m.index, m.action, m.label, m.enabled]),
    );
    assert.equal(one.log.length, 1);
    assert.equal(one.pace, 1.5);
    assert.ok(one.overflow <= 1);
    await close();
    await choose('media', '');
    await openPeriod();
    assert.deepEqual(await inspect(), one);
    const observed = `${def.title} · ${def.crew.map((a) => a.name).join(' et ')} · ${one.choices.length} ordres identiques après rechargement.`;
    report.checks.push({
      id: mediaId + '-SYS-GROUP',
      passed: true,
      observed,
      dossier: def.id,
      before: initial.actors,
      after: one.actors,
      orders: one.choices,
    });
    await press('ask');
    await press('cancel');
    assert.deepEqual(await inspect(), one);
    let end = s;
    while (!end.ended) {
      const m = drillOrders(def, end)
        .filter((m) => m.enabled)
        .sort((a, b) => b.secured - a.secured || a.cost - b.cost || a.ticks - b.ticks)[0];
      await press('order', `[data-index="${m.index}"][data-move="${m.action}"]`);
      await resolve();
      end = await saved();
    }
    const result = await inspect();
    assert.equal(result.result, drillOutcome(end));
    assert.ok(end.success >= 4);
    assert.equal(result.log.length, 5);
    await close();
    await launch();
    assert.deepEqual(await inspect(), result);
    report.checks.push({
      id: mediaId + '-SYS-ATB',
      passed: true,
      dossier: def.id,
      observed: `Pause à ${pause.clock} à ×0,5. Reprise à ×1,5, ${end.success}/5. Bilan et journal conservés, campagne inchangée.`,
      result: result.result,
      log: result.log,
    });
    if (studio) {
      const unrelated = () =>
        page.evaluate(
          (k) =>
            Object.fromEntries(
              Object.entries(localStorage).filter(
                ([id]) =>
                  id !== k && (id.startsWith('relay-chronicles.save') || id.startsWith('relay-chronicles.chronicle.')),
              ),
            ),
          studioKey,
        );
      const original = await unrelated();
      async function returnToStudio() {
        await close();
        await page.reload({ waitUntil: 'domcontentloaded' });
        await page.locator('[data-do=chronicles]').first().press('Enter');
        await openPeriod();
      }
      await page.clock.resume();
      await returnToStudio();
      assert.equal(await win.locator('[data-drill=edit]').count(), 2);
      assert.deepEqual(await saved(), end);
      await press('edit', '[data-value=freeze]');
      const text = await win.locator('[data-drill-cut]').textContent();
      const cut = await read(key);
      assert.equal((await saved()).cut, 'freeze');
      await returnToStudio();
      assert.equal(await win.locator('[data-drill=edit]').count(), 0);
      assert.equal(await win.locator('[data-drill-cut]').textContent(), text);
      assert.equal(await read(key), cut);
      assert.deepEqual(await inspect(), result);
      assert.deepEqual(await unrelated(), original);
      // A failure to persist the next change must not silently discard it on Escape.
      await page.evaluate((key) => {
        const write = Storage.prototype.setItem;
        Storage.prototype.setItem = function (k, bytes) {
          if (k === key) throw new DOMException('Quota de test', 'QuotaExceededError');
          return write.call(this, k, bytes);
        };
        window.restoreStorage = () => {
          Storage.prototype.setItem = write;
          delete window.restoreStorage;
        };
      }, studioKey);
      await press('pace', '[data-value="1"]');
      await page.keyboard.press('Escape');
      await win.locator('[data-drill=discard]').waitFor();
      assert.equal(await read(key), cut);
      await press('discard');
      await page.locator('dialog.drill-window').waitFor({ state: 'detached' });
      await launch();
      assert.deepEqual(await inspect(), result);
      await press('pace', '[data-value="1"]');
      await press('close');
      await win.locator('[data-drill=discard]').waitFor();
      await page.evaluate(() => window.restoreStorage());
      await win.locator('.drill-save-error [data-drill=close]').press('Enter');
      await page.locator('dialog.drill-window').waitFor({ state: 'detached' });
      await launch();
      assert.deepEqual(await inspect(), { ...result, pace: 1 });
      assert.equal((await saved()).cut, 'freeze');
      assert.deepEqual(await unrelated(), original);
      report.quota =
        'Échec simulé de setItem au studio, refus de sortie silencieuse par Échap et bouton, abandon explicite puis réessai vérifiés.';
      report.checks.push({
        id: 'BLA-SYS-SAVE',
        passed: true,
        observed:
          'Deux rechargements du jeu, avant et après le montage. Une seule conclusion locale, cinq ordres inchangés, sauvegardes des autres périodes et de la campagne intactes.',
        cut: text,
      });
    }
    if (mediaId === 'RED') {
      await press('ask');
      await press('restart');
      assert.deepEqual(await inspect(), initial);
      for (let i = 0; i < 2; i++) {
        await press('order', '[data-move=relay]');
        await resolve();
      }
      assert.equal((await inspect()).result, 'lost');
      await win.locator('select').selectOption({ index: 0 });
      assert.deepEqual((await inspect()).log, []);
      await win.locator('select').selectOption(dossier);
      assert.equal((await inspect()).result, 'lost');
      assert.equal(await win.locator('.drill-strip .now').count(), 0);
      await close();
      const exported = await read(key);
      assert.equal(Object.keys(decodeChronicle(exported).comicDrills).at(-1), dossier);
      await choose('media', '');
      await page
        .locator('#chronicle-import')
        .setInputFiles({ name: 'dossier.json', mimeType: 'application/json', buffer: Buffer.from(exported) });
      await page.locator('[data-do="universe-tab"][data-id="reading"][aria-pressed="true"]').waitFor();
      await launch();
      assert.equal((await inspect()).result, 'lost');
      report.restartAndLoss = true;
      report.import = 'Reprise après défaite et import de la chronique par le sélecteur de fichier.';
    }
    await close();
    // Leaving the Reading tab avoids starting the next work’s first page on selection.
    if (mediaId === 'RED') await page.locator('[data-do="universe-tab"][data-id="references"]').press('Enter');
    if (mediaId === 'HWB') await page.setViewportSize({ width: 1280, height: 840 });
    assert.equal(await read('relay-chronicles.save.v1'), campaign);
  }
  assert.deepEqual(report.errors, []);
  assert.equal(report.checks.length, 23);
  report.passed = true;
} catch (e) {
  report.failure = e.message;
  await page.screenshot({ path: join(output, 'diagnostic.png') }).catch(() => {});
  throw e;
} finally {
  await writeFile(join(output, 'coordination.json'), JSON.stringify(report, null, 2) + '\n');
  await browser.close();
}

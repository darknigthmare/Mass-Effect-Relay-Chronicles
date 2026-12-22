import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { ARMAX_CANONICAL_ENTRIES as entries, ARMAX_CANONICAL_META as meta } from '../src/armax-canonical-data.js';
import { filterCanonicalEntries } from '../src/armax-canonical-archive.js';

const url = process.env.GAME_URL || 'http://127.0.0.1:4192/';
const out = resolve(process.env.ARMAX_QA_DIR || 'test-results/armax-canonical');
await mkdir(out, { recursive: true });
const manifestPath = resolve('docs/armax/lot32/asset-manifest.json');
const manifestBytes = await readFile(manifestPath);
const manifest = JSON.parse(manifestBytes);
const lotAssets = manifest.entries.filter(entry => entry.assetPath);
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const selfHostMode = process.env.ARMAX_SELF_HOST || '';
const buildKind = process.env.RELAY_BUILD_KIND
  || (selfHostMode === 'production' ? 'vite-production-preview'
    : selfHostMode === '1' ? 'vite-development' : 'external-server-unspecified');
const report = {
  url, browser: null, source: meta,
  environment: {
    buildKind,
    productionPreview: buildKind === 'vite-production-preview',
    selfHosted: ['1', 'production'].includes(selfHostMode),
    selfHostMode: selfHostMode || null,
    nodeVersion: process.version,
    platform: process.platform,
    manifestPath,
    manifestSha256: hash(manifestBytes),
    sourceBaseCommit: manifest.baseCommit,
  },
  checks: [], assetChecks: [], screenshots: [], errors: [], passed: false,
};
let browser, page, panel, server;
const field = name => page.locator('[name="canonical-' + name + '"]');
const action = name => page.locator('[data-canonical-action="' + name + '"]');
const armax = name => page.locator('[data-armax="' + name + '"]:visible').first();
const check = name => { report.checks.push(name); console.log('PASS', name); };
const values = () => field('item').evaluate(select => [...select.options].map(option => option.value));
const local = () => page.evaluate(() => JSON.stringify(Object.fromEntries(Object.entries(localStorage))));
const decode = () => panel.locator('figure img').evaluate(image => image.decode().then(() => ({
  src: image.src, width: image.naturalWidth, height: image.naturalHeight,
})));
const screenshot = async name => {
  const overflow = await panel.evaluate(screen => screen.scrollWidth - screen.clientWidth);
  assert.ok(overflow <= 1, name + ' horizontal overflow: ' + overflow);
  const path = resolve(out, name + '.png');
  await page.screenshot({ path });
  report.screenshots.push({
    name, path, viewport: page.viewportSize(), horizontalOverflow: overflow,
    selectedId: await panel.getAttribute('data-canonical-id'),
  });
};
try {
  const browserArgs = process.env.PLAYWRIGHT_ARGS_JSON
    ? JSON.parse(process.env.PLAYWRIGHT_ARGS_JSON)
    : ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
  assert.ok(Array.isArray(browserArgs) && browserArgs.every(arg => typeof arg === 'string'),
    'PLAYWRIGHT_ARGS_JSON doit contenir un tableau de chaînes.');
  report.environment.executablePath = process.env.PLAYWRIGHT_EXECUTABLE_PATH || chromium.executablePath();
  report.environment.browserArgs = browserArgs;
  report.environment.headless = true;
  browser = await chromium.launch({
    headless: true,
    executablePath: report.environment.executablePath,
    args: browserArgs,
  });
  report.browser = browser.version();
  page = await browser.newPage({ viewport: { width: 1440, height: 1050 }, hasTouch: true });
  panel = page.locator('.armax-canonical');
  page.on('pageerror', error => report.errors.push(error.message));
  if (selfHostMode === 'production') {
    // Vite's public preview API serves the existing dist build, without a dev server.
    const { preview } = await import('vite');
    server = await preview({
      preview: { host: '127.0.0.1', port: Number(new URL(url).port) || 4192, strictPort: true, open: false },
    });
    report.environment.serverApi = 'vite.preview';
    report.environment.buildOutputDir = resolve(server.config.root, server.config.build.outDir);
  } else if (selfHostMode === '1') {
    const { createServer } = await import('vite');
    server = await createServer({
      server: { host: '127.0.0.1', port: Number(new URL(url).port) || 4192, strictPort: true, hmr: false },
    });
    await server.listen();
    report.environment.serverApi = 'vite.createServer';
  }
  await page.goto(url);
  report.environment.scriptUrls = await page.locator('script[src]').evaluateAll(scripts => scripts.map(script => script.src));
  report.environment.qaHarnessExposed = await page.evaluate(() => '__RELAY_TEST__' in window);
  if (report.environment.productionPreview) {
    assert.ok(report.environment.scriptUrls.some(src => /\/assets\/[^/]+\.js(?:$|\?)/.test(src)),
      'Le serveur de production doit servir le bundle compilé sous assets/.');
    assert.ok(report.environment.scriptUrls.every(src => !/\/@vite\/client|\/src\//.test(src)),
      'Le parcours de production ne doit pas charger les modules Vite de développement.');
    assert.equal(report.environment.qaHarnessExposed, false,
      'Le harness de développement ne doit pas être exposé en production.');
    report.environment.productionBundleVerified = true;
  }
  await page.locator('[data-do="armax"]').first().click();
  await page.locator('.armax-lobby').waitFor();
  const before = await local();
  await armax('canonical').click();
  await panel.waitFor();
  assert.equal((await values()).length, 216);
  await decode();
  assert.match(await panel.locator('[data-canonical-count]').textContent(), new RegExp(meta.withImage + ' avec visuel'));
  check('216 identités canoniques accessibles depuis l’accueil et compteurs concordants');

  await field('query').fill('general recolteur');
  assert.deepEqual(await values(), filterCanonicalEntries(entries, { query: 'general recolteur' }).map(entry => entry.id));
  assert.equal(await panel.locator('h2').textContent(), 'Général récolteur');
  await decode();
  await screenshot('canonical-desktop');
  check('recherche sans accents et silhouette candidate chargée dans la fiche exacte');

  await action('reset').click();
  await field('category').selectOption('costume');
  await field('work').selectOption('ME2');
  await field('presence').selectOption('present');
  const expected = filterCanonicalEntries(entries, { category: 'costume', work: 'ME2', presence: 'present' });
  assert.deepEqual(await values(), expected.map(entry => entry.id));
  await field('item').selectOption(expected.at(-1).id);
  await action('next').click();
  assert.equal(await field('item').inputValue(), expected[0].id);
  await action('prev').click();
  assert.equal(await field('item').inputValue(), expected.at(-1).id);
  check('filtres combinés et navigation précédente/suivante limitée aux résultats');

  await field('presence').selectOption('missing');
  assert.ok((await values()).length > 0);
  assert.equal(await panel.locator('figure img').count(), 0);
  assert.equal(await panel.locator('[data-canonical-downloads]').isVisible(), false);
  assert.equal(await panel.locator('[data-visual-status]').textContent(), 'Illustration à produire');
  assert.equal(await panel.locator('[data-canonical-download]').getAttribute('href'), null);
  await screenshot('canonical-missing');
  check('fiche manquante explicite sans image ni téléchargement hérité de la sélection précédente');

  await field('query').fill('introuvable galactique 704982');
  assert.equal((await values()).length, 0);
  assert.ok(await panel.locator('[data-canonical-empty]').isVisible());
  assert.equal(await panel.locator('[data-canonical-sheet]').isVisible(), false);
  assert.equal(await panel.getAttribute('data-canonical-id'), null);
  await action('reset').click();
  assert.equal((await values()).length, 216);
  check('état sans résultat et remise à zéro des filtres');

  await field('query').fill('Homme Trouble');
  await field('item').selectOption('chr_me2_illusive_man');
  const standing = await decode();
  assert.match(standing.src, /standing/);
  await field('image').selectOption('1');
  const seated = await decode();
  assert.match(seated.src, /seated/);
  assert.equal(await panel.getAttribute('data-canonical-id'), 'chr_me2_illusive_man');
  const event = page.waitForEvent('download');
  await panel.locator('[data-canonical-download]').click();
  const download = await event;
  assert.equal(await download.failure(), null);
  const downloaded = await readFile(await download.path());
  const image = entries.find(entry => entry.id === 'chr_me2_illusive_man').images[1];
  const source = await readFile(resolve('public', image));
  assert.equal(createHash('sha256').update(downloaded).digest('hex'), createHash('sha256').update(source).digest('hex'));
  check('deux poses d’une même identité et téléchargement des octets natifs de la pose choisie');

  await panel.locator('.armax-canonical-disclosure summary').last().click();
  const last = panel.locator('.armax-canonical-disclosure a').last();
  await last.focus();
  await page.keyboard.press('Tab');
  assert.equal(await armax('selection').evaluate(element => element === document.activeElement), true);
  await page.keyboard.press('Shift+Tab');
  assert.equal(await last.evaluate(element => element === document.activeElement), true);
  const savedQuery = await field('query').inputValue();
  await page.keyboard.press('Escape');
  await page.locator('.armax-lobby').waitFor();
  assert.equal(await armax('canonical').evaluate(element => element === document.activeElement), true);
  await armax('canonical').click();
  assert.equal(await field('query').inputValue(), savedQuery);
  assert.equal(await field('image').inputValue(), '1');
  check('liens accessibles au clavier, boucle Tab, retour Échap et reprise de la consultation');

  await action('reset').click();
  const broken = entries.find(entry => entry.id === 'wpn_me2_m12_locust');
  const brokenUrl = '**/' + broken.images[0];
  await page.route(brokenUrl, route => route.abort(), { times: 1 });
  await field('item').selectOption(broken.id);
  await panel.locator('[data-canonical-action="retry"]').waitFor();
  assert.equal(await panel.locator('[data-canonical-downloads]').isVisible(), false);
  await action('retry').click();
  await decode();
  assert.ok(await panel.locator('[data-canonical-downloads]').isVisible());
  check('échec de chargement récupérable et rétablissement du bon téléchargement');

  await action('reset').click();
  assert.equal(lotAssets.length, manifest.counts.newPngFiles);
  const desktopCaptures = new Map([
    ['chr_mea_adhi_wild', 'canonical-desktop-adhi-wild'],
    ['chr_mea_adhi_trained_outlaws', 'canonical-desktop-adhi-trained'],
    ['wpn_me2_m920_cain', 'canonical-desktop-cain'],
  ]);
  for (const asset of lotAssets) {
    const entry = entries.find(candidate => candidate.id === asset.id);
    assert.ok(entry, asset.id + ' doit être présente dans la galerie.');
    assert.ok(asset.assetPath.startsWith('public/'), asset.id + ' chemin public attendu.');
    const relativePath = asset.assetPath.slice('public/'.length);
    const imageIndex = entry.images.indexOf(relativePath);
    assert.ok(imageIndex >= 0, asset.id + ' doit exposer le PNG du lot32 dans le sélecteur.');
    await field('item').selectOption(asset.id);
    if (imageIndex > 0) await field('image').selectOption(String(imageIndex));
    const decoded = await decode();
    await panel.locator('[data-canonical-downloads]').waitFor({ state: 'visible' });
    assert.equal(await panel.getAttribute('data-canonical-id'), asset.id);
    assert.equal(decoded.src, new URL(relativePath, url).href);
    assert.deepEqual([decoded.width, decoded.height], asset.dimensions,
      asset.id + ' dimensions natives décodées conformes au manifeste.');
    assert.equal(await panel.locator('[data-canonical-download]').evaluate(link => link.href), decoded.src);
    const remote = await page.evaluate(async src => {
      const response = await fetch(src, { cache: 'no-store' });
      if (!response.ok) throw new Error('HTTP ' + response.status + ' pour ' + src);
      const bytes = await response.arrayBuffer();
      const digest = await crypto.subtle.digest('SHA-256', bytes);
      return {
        status: response.status, byteSize: bytes.byteLength,
        contentType: response.headers.get('content-type'),
        sha256: [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, '0')).join(''),
      };
    }, decoded.src);
    const native = await readFile(resolve(asset.assetPath));
    const nativeSha256 = hash(native);
    assert.match(remote.contentType || '', /^image\/png(?:;|$)/i, asset.id + ' type MIME PNG.');
    assert.equal(remote.byteSize, native.length, asset.id + ' taille HTTP égale au fichier natif.');
    assert.equal(remote.sha256, nativeSha256, asset.id + ' SHA HTTP égal au fichier natif.');
    assert.equal(nativeSha256, asset.sha256, asset.id + ' SHA natif égal au manifeste.');
    report.assetChecks.push({
      id: asset.id, assetPath: asset.assetPath, imageIndex, url: decoded.src,
      dimensions: [decoded.width, decoded.height], http: remote,
      nativeSha256, manifestSha256: asset.sha256, passed: true,
    });
    console.log('PASS LOT32', asset.id, remote.sha256);
    if (desktopCaptures.has(asset.id)) {
      await panel.locator('[data-canonical-sheet]').scrollIntoViewIfNeeded();
      await screenshot(desktopCaptures.get(asset.id));
    }
  }
  report.assetSummary = {
    expected: lotAssets.length, checked: report.assetChecks.length,
    decodedThroughGallery: true, httpNativeManifestMatched: true,
  };

  await page.setViewportSize({ width: 390, height: 844 });
  await panel.evaluate(element => { element.scrollTop = 0; });
  await screenshot('canonical-mobile-filters');
  await field('query').fill('M12 Locust');
  await decode();
  await panel.locator('figure').scrollIntoViewIfNeeded();
  await screenshot('canonical-mobile-art');
  await panel.locator('[data-canonical-details]').scrollIntoViewIfNeeded();
  await screenshot('canonical-mobile-details');
  await action('reset').click();
  await field('item').selectOption('chr_me3_henry_lawson');
  await decode();
  await panel.locator('figure').scrollIntoViewIfNeeded();
  await screenshot('canonical-mobile-henry');
  await page.setViewportSize({ width: 568, height: 320 });
  await panel.evaluate(element => { element.scrollTop = 0; });
  await screenshot('canonical-landscape');
  check('consultation mobile 390 × 844 et paysage 568 × 320 sans débordement horizontal');

  await armax('selection').click();
  await armax('archive').click();
  assert.equal(await page.locator('[name="archive-category"] option').count(), 6);
  for (const [group, count] of [['fighters', 10], ['stages', 20], ['enemies', 20], ['bosses', 20], ['props', 20], ['fx', 20]]) {
    await page.selectOption('[name="archive-category"]', group);
    assert.equal(await page.locator('[name="archive-item"] option').count(), count);
  }
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('select[name="player"] option').count(), 10);
  assert.equal(await local(), before);
  check('archives Nacre et dix combattants inchangés ; aucune mutation des sauvegardes');
  assert.deepEqual(report.errors, []);
  report.passed = true;
} catch (error) {
  report.failure = error.stack || String(error);
  await page?.screenshot({ path: resolve(out, 'canonical-failure.png') }).catch(() => {});
  throw error;
} finally {
  try {
    await browser?.close();
    if (server && selfHostMode === 'production') {
      await new Promise((resolve, reject) => server.httpServer.close(error => error ? reject(error) : resolve()));
      report.environment.selfHostedServerClosed = true;
    } else {
      await server?.close();
    }
  } finally {
    await writeFile(resolve(out, 'verification.json'), JSON.stringify(report, null, 2) + '\n');
  }
}

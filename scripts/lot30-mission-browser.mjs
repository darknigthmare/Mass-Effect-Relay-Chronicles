import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import { SAVE_KEY, decodeSave, encodeSave } from '../src/state.js';
import {
  wrexFixture,
  beneziaFixture,
  sarenFixture,
  survivorFixture,
  contact,
  WREX,
  BENEZIA,
  SAREN,
} from '../tests/helpers/mission-dialogues.js';
import { fightCampaignBattle } from './helpers/campaign-battle.mjs';

const url = new URL(process.env.GAME_URL || 'http://127.0.0.1:4173');
url.searchParams.set('qa', '1');
const out = new URL('../test-results/lot30-mission/', import.meta.url);
await mkdir(out, { recursive: true });
const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH || undefined,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'],
});
const errors = [],
  criteria = [],
  checks = [];
const viewport = { width: 820, height: 610 };
const page = await browser.newPage({ viewport, reducedMotion: 'reduce' });
page.setDefaultTimeout(240000);

page.on('console', (message) => {
  if (message.type() === 'error') console.error(message.text().slice(0, 250));
});
page.on('requestfailed', (req) => console.error(req.url().slice(-110), req.failure()?.errorText));
page.on('pageerror', (error) => {
  console.error(error.message);
  errors.push(error.message);
});
page.on('response', (r) => {
  if (r.status() >= 400) {
    console.error(r.status(), r.url().slice(-130));
    errors.push(r.status() + ' ' + new URL(r.url()).pathname);
  }
});
async function scenario(state, run) {
  try {
    console.log(state.zone, 'loading');
    if (page.url() === 'about:blank') {
      await page.goto(url.href, { waitUntil: 'domcontentloaded' });
      assert.ok(
        await page.evaluate(() => !!window.__RELAY_TEST__),
        'Ce parcours requiert le serveur Vite de développement avec ?qa',
      );
      console.log('Title loaded');
    } else {
      await page.keyboard.press('Escape');
      await page.locator('[data-do=quit]').evaluate((button) => button.click());
    }
    await page.locator('[data-do=import]').waitFor({ state: 'attached' });
    await page
      .locator('#save-import')
      .setInputFiles({ name: 'mission.json', mimeType: 'application/json', buffer: Buffer.from(encodeSave(state)) });
    await page.waitForFunction(
      (zone) =>
        window.__RELAY_TEST__?.getState()?.zone === zone &&
        !window.__RELAY_TEST__.getUI().screen &&
        !window.__RELAY_TEST__.getUI().busy,
      state.zone,
      { polling: 100 },
    );
    assert.equal(await page.evaluate(() => window.__RELAY_TEST__.getState().zone), state.zone);
    console.log(state.zone, 'active');
    const reply = (id) => page.locator(`[data-reply-id="${id}"]`);
    const choose = (id) => reply(id).evaluate((button) => button.click());
    const save = async () => decodeSave(await page.evaluate((key) => localStorage.getItem(key), SAVE_KEY));
    const read = () =>
      page.evaluate(() => ({
        dialogue: document.querySelector('.dialogue')?.dataset.conversationId,
        topic: document.querySelector('.dialogue')?.dataset.currentTopic,
        battle: !!window.__RELAY_TEST__.getBattle(),
      }));
    const capture = (label) => page.screenshot({ path: new URL(label + '.png', out).pathname });
    await run({ page, choose, reply, save, read, capture });
    console.log(state.zone, 'ok');
  } catch (error) {
    console.error(await page.evaluate(() => document.body.innerText.slice(-1400)));
    throw error;
  }
}
async function encounter(state, id, key, choice) {
  await scenario(state, async ({ page, choose, reply, save, read, capture }) => {
    const start = () => page.evaluate((id) => window.__RELAY_TEST__.startBattle(id), id);
    const chat = (topic) => ({ dialogue: 'mission-' + key, topic, battle: false });
    await start();
    assert.deepEqual(await read(), chat('intro'));
    if (key === 'wrex') {
      await choose('leave');
      assert.equal((await save()).missionDialogues.wrex, null);
      await start();
    }
    if (key !== 'benezia') {
      assert.ok(await reply('pressure').isDisabled());
      assert.match(await reply('pressure').innerText(), /points pragmatiques requis/i);
    }
    await choose('ask');
    assert.deepEqual(await read(), chat('detail'));
    await capture(key + '-' + choice);
    await choose(choice);
    assert.deepEqual(await read(), chat('response'));
    console.log(key, 'choice', choice);
    const saved = await save();
    assert.equal(saved.missionDialogues[key], choice);
    assert.ok(!saved.cleared.includes(id));
    const initial = await reply('start').evaluate((button) => {
      button.click();
      const battle = window.__RELAY_TEST__.getBattle();
      const shell = battle?.actors.find((a) => a.sprite === 'saren-final');
      return {
        battle: !!battle,
        dialogue: !!document.querySelector('.dialogue'),
        shield: shell?.shield,
        maxShield: shell?.maxShield,
      };
    });
    assert.ok(initial.battle && !initial.dialogue);
    const observed = { id, choice, initial };
    if (key === 'saren') {
      assert.ok(initial.maxShield > 0);
      assert.equal(initial.shield, choice === 'refused' ? initial.maxShield : initial.maxShield / 2);
    }
    if (key === 'benezia') {
      const result = await fightCampaignBattle(page);
      assert.equal(result.winner, 'party');
      await page.locator('[data-do=claim-victory]').evaluate((button) => button.click());
      assert.deepEqual(await read(), chat('aftermath'));
      assert.ok((await save()).cleared.includes(BENEZIA));
      assert.match(await page.locator('.dialogue-text').innerText(), /silence/);
      await capture('aftermath');
      await choose('return');
      assert.equal((await read()).dialogue, undefined);
      observed.aftermath = { winner: result.winner, actions: result.actionCount };
    }
    checks.push(observed);
  });
}
try {
  if (process.env.LOT30_MISSION_PORTRAIT === '1') {
    const measurements = [];
    await scenario(wrexFixture(), async ({ page, choose, capture }) => {
      await page.evaluate((id) => window.__RELAY_TEST__.startBattle(id), WREX);
      await choose('ask');
      for (const viewport of [
        { width: 820, height: 610 },
        { width: 390, height: 844 },
      ]) {
        await page.setViewportSize(viewport);
        const metrics = await page
          .locator('[data-conversation-id="mission-wrex"] > .dialogue-portrait')
          .evaluate((node) => {
            const { width, height } = node.getBoundingClientRect();
            return { width, height, backgroundSize: getComputedStyle(node).backgroundSize };
          });
        assert.ok(metrics.width > 0 && Math.abs(metrics.width / metrics.height - 3 / 4) < 0.01);
        assert.equal(metrics.backgroundSize, '400% 200%');
        await capture('wrex-' + viewport.width);
        measurements.push({ viewport, ...metrics });
      }
    });
    assert.deepEqual(errors, []);
    const report = {
      passed: true,
      errors,
      measurements,
      browser: browser.version(),
      url: url.href,
      generatedAt: new Date().toISOString(),
      command:
        'LOT30_MISSION_PORTRAIT=1 GAME_URL=' +
        url.origin +
        '/ PLAYWRIGHT_EXECUTABLE_PATH=/usr/bin/chromium node scripts/lot30-mission-browser.mjs',
      scope:
        'Contrôle du cadrage dans le dialogue de Virmire avec le serveur de développement et une sauvegarde importée. Mesure de la cellule du portrait aux deux formats.',
    };
    await writeFile(new URL('mission-wrex.json', out), JSON.stringify(report, null, 2) + '\n');
    console.log(JSON.stringify(report));
  } else {
    await encounter(wrexFixture(), WREX, 'wrex', 'appeal');
    criteria.push({
      id: 'DIA-wrex-virmire',
      passed: true,
      observed:
        'Retour sans bloquer le choix, question sur les cuves et réponse conciliante sauvegardée avant le premier combat. Pression indisponible avec son motif.',
    });
    await encounter(beneziaFixture(), BENEZIA, 'benezia', 'influence');
    criteria.push({
      id: 'DIA-benezia-revelations',
      passed: true,
      observed:
        'Question sur la mémoire, réponse sur le signal, victoire ATB enregistrée et dernier échange après fermeture du combat. Retour au laboratoire.',
    });
    await encounter(sarenFixture(), SAREN, 'saren', 'appeal');
    await encounter(sarenFixture(), SAREN, 'saren', 'refused');
    criteria.push({
      id: 'DIA-saren-final',
      passed: true,
      observed:
        'Deux entrées en combat après négociation. Le bouclier initial passe à la moitié du maximum en cas de persuasion et reste plein après le refus.',
    });
    await scenario(survivorFixture(), async ({ page, read, choose, save, capture }) => {
      const active = await page.evaluate(() =>
        window.__RELAY_TEST__
          .getWorld()
          .getInteractivePOIs()
          .map((point) => point.id)
          .filter((id) => id.includes(':neighbor-'))
          .sort(),
      );
      assert.deepEqual(active, [contact('arcelia'), contact('macha')]);
      await page.evaluate((id) => window.__RELAY_TEST__.interact(id), contact('macha'));
      assert.deepEqual(await read(), { dialogue: 'advance-feros', topic: contact('macha'), battle: false });
      await choose('memory');
      assert.match(await page.locator('.dialogue-text').innerText(), /évier/);
      await capture('macha');
      await page.locator('[data-do=dialogue-choice]').evaluate((button) => button.click());
      assert.equal((await read()).dialogue, undefined);
      assert.equal((await save()).advanceFeros.colonists.davin, 'lethal');
      checks.push({ id: 'feros:boss', active, memory: 'macha' });
    });
    criteria.push({
      id: 'DIA-colons-de-zhu-s-hope',
      passed: true,
      observed:
        'Après le Thorien, seules Arcelia et Macha peuvent répondre dans ce parcours. Davin est absent. Souvenir de Macha puis retour sur le terrain, bilan conservé.',
    });
    assert.deepEqual(errors, []);
    const report = {
      baseCommit: '816ce2368c714c0ab3fc8b2091c97c766b5f7628',
      passed: true,
      errors,
      criteria,
      checks,
      browser: browser.version(),
      viewport,
      url: url.href,
      generatedAt: new Date().toISOString(),
      command:
        'GAME_URL=' +
        url.origin +
        '/ PLAYWRIGHT_EXECUTABLE_PATH=/usr/bin/chromium node scripts/lot30-mission-browser.mjs',
      scope:
        'Vite dev avec accès QA. Sauvegardes préparées par transactions natives et chargées depuis le titre. Déclenchement des rencontres par leur point interactif et lecture de l’état via QA. Les réponses passent par les boutons de dialogue. Combat de Novéria automatisé par les actions ATB du jeu. Deux ouvertures de combat à la Citadelle et une à Virmire. Cette passe ne vérifie pas les trajets à pied ni le rendu de production.',
    };
    await writeFile(new URL('mission.json', out), JSON.stringify(report, null, 2) + '\n');
    console.log(JSON.stringify(report));
  }
} finally {
  await browser.close();
}

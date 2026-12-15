import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';

// The development harness activates the original encounter gate.
// From the gate up to the battle, use only the controls available to the player.
const gates = new Map([
  ['noveria:encounter-1', 'QST-route-de-noveria'],
  ['ilos:encounter-1', 'QST-poursuite-sur-ilos'],
  ['citadel-finale:encounter-1', 'QST-assaut-final-citadelle'],
]);

export function campaignExpeditions({ page, out, idle }) {
  // The campaign's busy flag stays set until the expedition dialog closes.
  const click = async (selector) => {
    const action = page.locator(selector);
    await action.waitFor({ state: 'visible' });
    assert.ok(await action.isEnabled(), selector);
    await action.press('Enter');
  };
  const checks = [],
    captures = [];
  const vehicle = page.locator('dialog.convoy-window[open]');
  const station = page.locator('dialog.siege-window[open]');
  const progress = () =>
    page.evaluate(() => {
      const qa = window.__RELAY_TEST__;
      const { zone, party, cleared, completed, xp, credits, inventory, choices, medigel } = qa.getState();
      return { zone, party, cleared, completed, xp, credits, inventory, choices, medigel };
    });
  async function readSave(zone) {
    const facts = await page.evaluate(async (zone) => {
      const { loadFrom } = await import('/src/state.js');
      const qa = window.__RELAY_TEST__;
      return {
        live: qa.getState().expeditions?.[zone],
        disk: loadFrom(localStorage)?.expeditions?.[zone],
        inBattle: Boolean(qa.getBattle()),
      };
    }, zone);
    assert.equal(facts.inBattle, false, zone + ' · le combat attend la fin du parcours');
    assert.ok(facts.live, zone + ' · pas de progression enregistrée');
    assert.deepEqual(facts.live, facts.disk, zone + ' · reprise de la sauvegarde automatique');
    return facts.live;
  }
  async function capture(name, dialog) {
    const file = 'parcours-' + name + '.png';
    const box = await dialog.evaluate((el) => ({
      width: el.clientWidth,
      height: el.clientHeight,
      overflow: el.scrollWidth - el.clientWidth,
    }));
    assert.ok(box.overflow <= 1, JSON.stringify(box));
    const png = await page.screenshot({ path: new URL(file, out).pathname });
    captures.push({
      file,
      ...page.viewportSize(),
      dialog: box,
      sha256: createHash('sha256').update(png).digest('hex'),
    });
  }
  async function current() {
    const d = await vehicle.evaluate((el) => {
      const visible = {};
      if (el.dataset.status === 'driving')
        for (const field of ['hull', 'shield', 'visibility']) {
          const node = el.querySelector('[data-read="' + field + '"]');
          if (node?.getClientRects().length) visible[field] = parseInt(node.textContent, 10);
        }
      return { ...el.dataset, visible };
    });
    const { zone, status } = d;
    const state = { zone, status, assist: d.assist === 'true', branches: d.branches ? d.branches.split(',') : [] };
    for (const key of ['checkpoint', 's', 'x', 'visibility', 'hull', 'shield']) {
      state[key] = Number(d[key]);
      assert.ok(Number.isFinite(state[key]), key + ' absent du tableau de bord');
    }
    if (status === 'driving')
      assert.deepEqual(d.visible, { hull: state.hull, shield: state.shield, visibility: state.visibility });
    return state;
  }
  async function drive(zone, id) {
    const snow = zone === 'noveria';
    await vehicle.waitFor();
    const start = await current();
    assert.equal(start.zone, zone);
    assert.equal(start.status, 'ready');
    assert.equal(start.checkpoint, 0);
    assert.equal(start.hull, 100);
    assert.ok(start.assist);
    assert.equal(start.visibility, 96);
    const frames = [start];
    const firstBranch = snow ? 'left' : 'right';
    const secondBranch = snow ? 'right' : 'left';
    let resumed, impact, storm, exterior, turn;
    const throttle = async (on) => {
      for (const key of ['ArrowUp', 'ShiftLeft']) {
        if (on) await page.keyboard.down(key);
        else await page.keyboard.up(key);
      }
    };
    await click('[data-convoy=start]');
    await throttle(true);
    let previous = start;
    for (let n = 0; n < 260; n++) {
      let key = null;
      if (!snow) {
        if (previous.s >= 36 && previous.s < 72) key = 'ArrowRight';
        else if (previous.s >= 198 && previous.s < 234) key = 'ArrowLeft';
      }
      if (turn !== key) {
        if (turn) await page.keyboard.up(turn);
        if (key) await page.keyboard.down(key);
        turn = key;
      }
      await page.clock.fastForward(220);
      const s = await current();
      assert.ok(['arrived', 'driving'].includes(s.status), JSON.stringify(s));
      assert.ok(
        s.s >= previous.s && s.hull > 0 && s.hull <= 100 && s.shield >= 0 && s.shield <= 100,
        JSON.stringify(s),
      );
      if (
        s.checkpoint !== previous.checkpoint ||
        s.branches.length !== previous.branches.length ||
        s.hull !== previous.hull
      )
        frames.push(s);
      if (!impact && s.hull < start.hull) impact = s;
      if (snow && !exterior && s.s >= 8) {
        exterior = s;
        await capture('noveria', vehicle);
      }
      if (snow && !storm && s.visibility <= 30 && s.s >= 68) {
        storm = s;
        await capture('blizzard', vehicle);
      }
      if (!snow && !exterior && s.s >= 48) {
        exterior = s;
        await capture('ilos', vehicle);
      }
      if (snow && s.checkpoint === 1 && !resumed) {
        await throttle(false);
        await page.keyboard.press('Escape');
        const paused = await current();
        assert.equal(paused.status, 'paused');
        await page.clock.fastForward(900);
        assert.deepEqual(await current(), paused, 'L’arrêt du véhicule doit suspendre la simulation');
        const beacon = await readSave(zone);
        assert.equal(beacon.checkpoint, 1);
        assert.deepEqual(beacon.branches, [firstBranch]);
        assert.ok(beacon.hull < 100);
        await click('[data-convoy=exit]');
        await idle();
        await page.clock.fastForward(50);
        await vehicle.waitFor({ state: 'detached' });
        assert.deepEqual(await readSave(zone), beacon);
        await page.evaluate((id) => window.__RELAY_TEST__.startBattle(id), id);
        await vehicle.waitFor();
        resumed = await current();
        assert.equal(resumed.checkpoint, 1);
        assert.deepEqual(resumed.branches, beacon.branches);
        assert.equal(resumed.hull, beacon.hull);
        assert.ok(resumed.s > start.s && resumed.s <= s.s);
        await click('[data-convoy=start]');
        await throttle(true);
        previous = resumed;
        continue;
      }
      previous = s;
      if (s.status === 'arrived') break;
    }
    await throttle(false);
    if (turn) await page.keyboard.up(turn);
    const finish = await current();
    assert.equal(finish.status, 'arrived', JSON.stringify(finish));
    assert.deepEqual(finish.branches, [firstBranch, secondBranch]);
    assert.equal(finish.checkpoint, 2);
    assert.equal(finish.s, snow ? 312 : 336);
    assert.ok(frames.find((s) => s.branches.length === 1 && (snow ? s.x < 0 : s.x > 0)));
    assert.ok(frames.find((s) => s.branches.length === 2 && (snow ? s.x > 0 : s.x < 0)));
    assert.ok(exterior);
    if (snow) {
      assert.ok(resumed && impact && storm);
      assert.equal(storm.visibility, 22);
      assert.equal(resumed.visibility, start.visibility);
      assert.equal(impact.hull, 90);
      assert.equal(impact.shield, 35);
      assert.equal(resumed.shield, 100);
      assert.equal(resumed.hull, impact.hull);
    }
    const snapshot = await readSave(zone);
    assert.deepEqual(snapshot.branches, finish.branches);
    assert.equal(snapshot.hull, finish.hull);
    assert.equal(snapshot.checkpoint, finish.checkpoint);
    await click('[data-convoy=continue]');
    await idle();
    const observed = snow
      ? `Sur Novéria, visibilité réduite de ${start.visibility} à ${storm.visibility} m. Coque passée de ${start.hull} à ${impact.hull} %. Reprise à la balise intermédiaire à ${resumed.hull} % et sortie à ${finish.s} m.`
      : `Sur Ilos, deux bifurcations franchies au clavier avec assistance. Voie droite puis gauche, arrivée à ${finish.s} m et reprise de la mission vers Vigil.`;
    return { observed, frames, resumed, storm, exterior, snapshot };
  }
  async function siege() {
    await station.waitFor();
    const orders = ['escort', 'arc', 'rescue'];
    const reports = [];
    for (let phase = 0; phase <= 3; phase++) {
      const info = await station.evaluate((el) => {
        const metric = (key) => el.querySelector('[data-siege-' + key + ']')?.textContent.trim();
        return {
          phase: Number(el.dataset.siegePhase),
          saved: metric('saved'),
          hull: metric('hull'),
          time: metric('time'),
          inBattle: !!window.__RELAY_TEST__.getBattle(),
        };
      });
      assert.equal(info.phase, phase);
      assert.equal(info.inBattle, false);
      assert.equal(info.saved, ['0', '78', '120', '186'][phase]);
      assert.equal(info.hull, ['74', '56', '46', '21'][phase]);
      assert.equal(info.time, ['00:00', '00:50', '01:28', '02:23'][phase]);
      if (phase) {
        const recorded = await readSave('citadel-finale');
        assert.deepEqual(recorded.orders, orders.slice(0, phase));
      }
      reports.push(info);
      if (phase === 2) {
        await page.setViewportSize({ width: 1280, height: 800 });
        for (let i = 0; i < 5; i++) await page.clock.fastForward(210);
        const panorama = station.locator('[data-siege-panorama]');
        assert.ok(await panorama.isVisible());
        const bounds = await panorama.boundingBox();
        assert.ok(bounds.width >= 300 && bounds.height >= 150, JSON.stringify(bounds));
        await capture('citadelle', station);
        await page.setViewportSize({ width: 800, height: 600 });
      }
      if (phase < orders.length) await click(`[data-siege-order="${orders[phase]}"]`);
    }
    const snapshot = await readSave('citadel-finale');
    await click('[data-siege=finish]');
    await idle();
    return {
      observed: `Le panorama du siège précède le combat individuel. L’escorte, l’anneau et le sauvetage modifient les compteurs. Évacuation finale affichée à ${reports.at(-1).saved}, ordres persistants.`,
      reports,
      snapshot,
    };
  }
  async function beforeBattle(id) {
    if (!gates.has(id)) return;
    const before = await progress();
    const { zone } = before;
    const result = zone === 'citadel-finale' ? await siege() : await drive(zone, id);
    assert.deepEqual(await progress(), before, 'Aucune récompense de chapitre anticipée');
    assert.ok(await page.evaluate(() => !!window.__RELAY_TEST__.getBattle()), 'Le premier combat doit reprendre');
    checks.push({ id: gates.get(id), zone, passed: true, ...result });
    console.log(gates.get(id), result.observed);
  }
  function verifyEnding(ending, restored) {
    assert.equal(checks.length, gates.size);
    for (const step of ['vigil', 'conduit']) assert.ok(restored.missionProgress.records.ilos.steps.includes(step));
    assert.ok(restored.cleared.includes('citadel-finale:boss'));
    for (const { zone, snapshot } of checks) {
      assert.deepEqual(ending.expeditions[zone], snapshot);
      assert.deepEqual(restored.expeditions[zone], snapshot);
    }
    assert.equal(captures.length, 4);
    return { checks, captures };
  }
  return { beforeBattle, verifyEnding };
}

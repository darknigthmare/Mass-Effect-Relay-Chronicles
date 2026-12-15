import test from 'node:test';
import assert from 'node:assert/strict';
import { ARMAX_FIGHTERS } from '../src/armax-data.js';
import { ARMAX_BOSSES, ARMAX_ENEMIES } from '../src/armax-expansion-data.js';
import { createArmaxMatch, ARMAX_RULES } from '../src/armax-engine.js';
import { TEAM_RULES } from '../src/armax-team.js';
import { faceCrop, gaugePercent, hudMarkup, powerState, touchControls } from '../src/armax-hud.js';
import { createArmaxDisplay, waitForArmaxUpload } from '../src/armax-display.js';

test('les barres du HUD restent bornées même après KO, surprotection ou sans bouclier', () => {
  assert.equal(gaugePercent(1, 4), 25);
  assert.equal(gaugePercent(-1, 50), 0);
  assert.equal(gaugePercent(1200, 1000), 100);
  assert.equal(gaugePercent(0, 0), 0);
});

test('les niveaux du HUD distinguent le coût de la super, la coordination et le rappel', () => {
  const team = { partner: { hp: 1 } };
  const { maxMeter, superCost } = ARMAX_RULES;
  assert.deepEqual(powerState({ meter: 0 }), { count: 0, duo: false, level: 'Énergie' });
  assert.equal(powerState({ meter: superCost - 1 }, team, 'assist').level, 'Coordination');
  assert.deepEqual(powerState({ meter: superCost }, team, 'hybrid'), { count: 1, duo: false, level: 'Super' });
  const p = { meter: TEAM_RULES.duoCost };
  assert.equal(powerState(p, team, 'assist').level, 'Super');
  assert.equal(powerState(p, team, 'hybrid').level, 'Duo');
  assert.equal(powerState({ meter: maxMeter }, team, 'tag').count, 3);
  for (const blocked of [{ partner: { hp: 0 } }, { cooldown: 1 }, { assist: {} }, { tag: {} }, { duo: {} }]) {
    assert.equal(powerState(p, { ...team, ...blocked }, 'hybrid').level, 'Super');
  }
});

test('les recadrages des portraits et appareils sont centrés sur les planches sans les modifier', () => {
  for (const profile of [...ARMAX_FIGHTERS, ...ARMAX_BOSSES, ...ARMAX_ENEMIES]) {
    const [x, y, w] = faceCrop(profile);
    assert.ok(x > 0 && x < 100 && y > 0 && y < 100 && w >= 100, profile.id);
  }
  assert.deepEqual(
    faceCrop({ id: 'terminal', nativeSize: [100, 200], visualBounds: [10, 50, 80, 150] }),
    [45, 49, 113],
  );
});

test('les commandes proposées suivent le format du duel, sans guide persistant dans le HUD', () => {
  const state = createArmaxMatch({
    fighters: ARMAX_FIGHTERS.slice(0, 2),
    mode: 'local',
    teamMode: 'hybrid',
    repertoire: true,
    partners: ARMAX_FIGHTERS.slice(2, 4),
  });
  const before = structuredClone(state);
  const hud = hudMarkup(state);
  assert.equal((hud.match(/data-player=/g) || []).length, 2);
  assert.equal((hud.match(/data-reserve=/g) || []).length, 2);
  assert.equal((hud.match(/data-power=/g) || []).length, 2);
  assert.match(hud, /aria-label="Pause"/);
  assert.doesNotMatch(hud, /data-armax="guide"|data-armax-attack/);
  assert.deepEqual(state, before);
  const full = touchControls(state);
  for (const cmd of ['partner', 'duo', 'assist']) assert.ok(full.includes('data-armax="' + cmd + '"'));
  assert.match(full, /data-armax-attack="S4"/);
  assert.doesNotMatch(touchControls({}), /data-armax="(partner|duo|assist)"|data-armax-attack="S[234]"/);
});

function displayFixture({ blocked = false } = {}) {
  const scope = new AbortController();
  const events = [];
  const media = Object.assign(new EventTarget(), { matches: false });
  const host = {
    requestFullscreen: async () => {
      if (blocked) throw new Error('denied');
      doc.fullscreenElement = host;
      doc.dispatchEvent(new Event('fullscreenchange'));
    },
  };
  const doc = Object.assign(new EventTarget(), {
    fullscreenEnabled: true,
    documentElement: host,
    fullscreenElement: null,
    defaultView: { matchMedia: () => media },
    exitFullscreen: async () => {
      doc.fullscreenElement = null;
      doc.dispatchEvent(new Event('fullscreenchange'));
    },
  });
  const display = createArmaxDisplay(doc, scope.signal, (action) => events.push(action));
  return { display, doc, scope, host, events, media };
}
test('le tactile suit le périphérique puis le choix explicite du joueur', () => {
  const { display, media, events, scope } = displayFixture();
  assert.equal(display.touch, false);
  media.matches = true;
  media.dispatchEvent(new Event('change'));
  assert.equal(display.touch, true);
  display.toggleTouch();
  assert.equal(display.touch, false);
  media.dispatchEvent(new Event('change'));
  assert.deepEqual(events, ['toggle-touch', 'toggle-touch']);
  scope.abort();
  display.dispose();
});
test('le retour au RPG conserve son plein écran et restaure la fenêtre ouverte par Armax', async () => {
  for (const rpg of [true, false]) {
    const { display, doc, host, events, scope } = displayFixture();
    assert.equal(display.available, true);
    if (rpg) doc.fullscreenElement = host;
    else assert.equal(await display.toggleFullscreen(), true);
    assert.equal(display.fullscreen, true);
    scope.abort();
    display.dispose();
    await Promise.resolve();
    assert.equal(display.fullscreen, rpg);
    assert.deepEqual(events, rpg ? [] : ['fullscreen']);
  }
});
test('un refus du navigateur ou une sortie système laisse la pause utilisable', async () => {
  const { display, doc, scope, events } = displayFixture();
  doc.fullscreenEnabled = false;
  assert.equal(await display.toggleFullscreen(), false);
  doc.fullscreenEnabled = true;
  await display.toggleFullscreen();
  await doc.exitFullscreen();
  assert.equal(display.fullscreen, false);
  assert.deepEqual(events, ['fullscreen', 'fullscreen']);
  scope.abort();
  display.dispose();
  const second = displayFixture({ blocked: true });
  assert.equal(await second.display.toggleFullscreen(), false);
  assert.equal(second.display.fullscreen, false);
  assert.deepEqual(second.events, []);
  second.scope.abort();
  second.display.dispose();
});

test('le premier rendu attend le GPU sans bloquer la sortie et libère son repère dans les deux cas', async (t) => {
  const old = globalThis.requestAnimationFrame;
  t.after(() => {
    if (old) globalThis.requestAnimationFrame = old;
    else delete globalThis.requestAnimationFrame;
  });
  for (const cancel of [false, true]) {
    const fence = {};
    let calls = 0,
      frames = 0,
      freed = 0,
      flushed = 0,
      valid = true;
    globalThis.requestAnimationFrame = (resume) => {
      frames++;
      if (cancel) valid = false;
      queueMicrotask(resume);
    };
    const gl = {
      SYNC_GPU_COMMANDS_COMPLETE: 1,
      TIMEOUT_EXPIRED: 2,
      CONDITION_SATISFIED: 3,
      fenceSync: (kind, flags) => {
        assert.equal(kind, 1);
        assert.equal(flags, 0);
        return fence;
      },
      flush: () => flushed++,
      clientWaitSync: (token, flags, timeout) => {
        assert.equal(token, fence);
        assert.equal(flushed, 1);
        assert.equal(flags, 0);
        assert.equal(timeout, 0);
        return calls++ < 2 ? gl.TIMEOUT_EXPIRED : gl.CONDITION_SATISFIED;
      },
      deleteSync: (token) => {
        assert.equal(token, fence);
        freed++;
      },
    };
    await waitForArmaxUpload(gl, () => valid);
    assert.deepEqual([calls, frames, freed], cancel ? [1, 1, 1] : [3, 2, 1]);
  }
});

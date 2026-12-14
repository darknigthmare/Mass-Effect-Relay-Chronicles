import test from 'node:test';
import assert from 'node:assert/strict';
import { ARMAX_FIGHTERS } from '../src/armax-data.js';
import { createArmaxMatch } from '../src/armax-engine.js';
import { pauseMarkup, bindPause } from '../src/armax-pause.js';

const duel = (mode, options = {}) => createArmaxMatch({ fighters: ARMAX_FIGHTERS.slice(0, 2), mode, ...options });
const actions = (html) => Array.from(html.matchAll(/data-armax="([^"]+)"/g), (match) => match[1]);

test('la pause adapte ses actions au joueur, au laboratoire et aux conditions de sortie', () => {
  const open = ['resume', 'guide'];
  const close = ['toggle-touch', 'selection', 'exit'];
  const cpu = duel('cpu');
  const training = duel('training');
  assert.deepEqual(actions(pauseMarkup(cpu)), [...open, 'restart', ...close]);
  assert.deepEqual(actions(pauseMarkup(duel('local'))), [...open, 'guide-p2', 'restart', ...close]);
  assert.deepEqual(actions(pauseMarkup(training)), [...open, 'practice-panel', 'restart', ...close]);
  const challenge = pauseMarkup(training, { challenge: { spec: { name: 'A & B' } } });
  assert.deepEqual(actions(challenge), [...open, 'restart', ...close]);
  assert.match(challenge, /A &amp; B/);
  assert.match(challenge, /Rejouer le défi/);
  const bracket = pauseMarkup(cpu, { tournament: {} });
  assert.deepEqual(actions(bracket), [...open, 'tournament-forfeit', ...close]);
  assert.doesNotMatch(bracket, /tentative/);
  const rush = pauseMarkup(cpu, { rush: {} });
  assert.deepEqual(actions(rush), [...open, ...close]);
  assert.match(rush, /Quitter ce duel coûte une tentative/);
});

test('la pause reflète le duel et les partenaires actuels, sans modifier la simulation', () => {
  const match = duel('local', { repertoire: true, teamMode: 'hybrid', partners: ARMAX_FIGHTERS.slice(2, 4) });
  match.round = 2;
  match.roundFrames = 61;
  match.players[0].hp = 473;
  match.teams[1].partner.hp = 0;
  match.wins[0] = 1;
  const before = structuredClone(match);
  const html = pauseMarkup(match, { stageName: '<Quai> & piste', baseUrl: '/jeu/' });
  assert.deepEqual(match, before);
  assert.match(html, /Duel local · Hybride/);
  assert.match(html, /Répertoire · Manche 2 · 2 s/);
  assert.match(html, /&lt;Quai&gt; &amp; piste/);
  assert.match(html, /J1 · 1 manche</);
  assert.match(html, /473 PV/);
  for (const { profile } of match.players) {
    assert.ok(html.includes('src="/jeu/' + profile.sprite + '"'));
    assert.ok(html.includes(profile.name));
  }
  assert.ok(html.includes(match.teams[0].partner.profile.name));
  assert.ok(html.includes(match.teams[1].partner.profile.name + ' · KO'));
  assert.doesNotMatch(html, /NaN|undefined|<Quai>/);
});

test('les bascules de pause suivent les préférences et la disponibilité de l’écran', () => {
  const match = duel('cpu');
  assert.ok(!actions(pauseMarkup(match, { fullscreenAvailable: false })).includes('fullscreen'));
  for (const on of [true, false]) {
    const html = pauseMarkup(match, { touch: on, fullscreen: on, fullscreenAvailable: true });
    for (const name of ['toggle-touch', 'fullscreen']) {
      assert.ok(html.includes(`data-armax="${name}" aria-pressed="${on}"`));
    }
    assert.ok(html.includes(on ? 'Masquer les commandes' : 'Afficher les commandes'));
    assert.ok(html.includes(on ? 'Quitter le plein écran' : 'Plein écran'));
  }
});

test('le clavier parcourt la pause et saute les actions indisponibles', () => {
  let keydown, current = 0;
  const buttons = [0, 1, 2, 3].map((i) => ({
    tabIndex: 0,
    disabled: i === 1,
    focus() { current = i; },
  }));
  const menu = {
    querySelectorAll: () => buttons,
    addEventListener(name, listener) { if (name === 'keydown') keydown = listener; },
  };
  bindPause({ querySelector: () => menu });
  for (const [key, expected] of [['ArrowDown', 2], ['End', 3], ['ArrowDown', 0], ['ArrowUp', 3], ['Home', 0]]) {
    let prevented = false;
    keydown({ key, target: buttons[current], preventDefault() { prevented = true; } });
    assert.equal(prevented, true);
    assert.equal(current, expected);
  }
});

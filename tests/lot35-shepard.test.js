import test from 'node:test';
import assert from 'node:assert/strict';
import { newGame, decodeSave, encodeSave } from '../src/state.js';
import { CLASSES } from '../src/game-data.js';
import { ORIGINS, PSYCHOLOGICAL_PROFILES } from '../src/commander.js';
import { personalLog, recordPersonalLog, validShepardLog } from '../src/shepard-log.js';
import { openPersonalLog, personalPortrait, renderPersonalPanel } from '../src/shepard-panel.js';
import { commanderRecoveryPose, RECOVERY_DURATION } from '../src/encounter-motion.js';
import { campaignLinks } from './helpers/campaign-links.js';

test('Identité et première entrée · deux présentations, six classes, trois origines et trois profils', () => {
  const unique = new Set(),
    profiles = new Set();
  for (const appearance of ['male', 'female'])
    for (const origin of Object.keys(ORIGINS))
      for (const classId of Object.keys(CLASSES))
        for (const psychologicalProfile of Object.keys(PSYCHOLOGICAL_PROFILES)) {
          const s = newGame({ name: 'Ari', appearance, origin, classId, psychologicalProfile });
          assert.equal(personalPortrait(s, 'test'), '');
          s.customization.face.eyeColor = 'green';
          const portrait = personalPortrait(s, 'test');
          assert.match(portrait, /iris vert/);
          assert.match(portrait, appearance === 'female' ? /féminin/ : /masculin/);
          const r = recordPersonalLog(s, 0, 'names');
          assert.ok(r.saved && !r.prompt.includes('undefined'));
          unique.add(r.prompt);
          const loaded = decodeSave(encodeSave(s));
          for (const k of [
            'name',
            'classId',
            'psychologicalProfile',
            'origin',
            'appearance',
            'customization',
            'shepardLog',
          ])
            assert.deepEqual(loaded[k], s[k]);
          assert.deepEqual(personalLog(loaded)[0], r);
          assert.equal(personalPortrait(loaded, 'test'), portrait);
          loaded.completed = ['citadel'];
          profiles.add(personalLog(loaded)[1].prompt);
        }
  assert.equal(unique.size, 18);
  assert.equal(profiles.size, 3);
});

test('Les périodes suivent le commandement et Virmire, sans remplir les anciennes entrées', () => {
  const {
    passage: { open: passage },
    ship,
  } = campaignLinks();
  assert.deepEqual(
    personalLog(ship).map((e) => e.available),
    [false, false, true],
  );
  assert.equal(recordPersonalLog(passage, 0, 'names'), null);
  assert.equal(recordPersonalLog(passage, 2, 'remember'), null);
  assert.ok(recordPersonalLog(passage, 1, 'watch'));
  assert.equal(recordPersonalLog(passage, 1, 'trust'), null);
  assert.deepEqual(decodeSave(encodeSave(passage)).shepardLog, { 1: 'watch' });
  ship.shepardLog = { ...passage.shepardLog };
  assert.match(personalLog(ship)[2].prompt, /ronde.*Ashley/);
  assert.match(personalLog({ ...ship, choices: { virmire: 'save-ashley' } })[2].prompt, /Kaidan/);
  assert.ok(recordPersonalLog(ship, 2, 'crew'));
  assert.deepEqual(decodeSave(encodeSave(ship)).shepardLog, { 1: 'watch', 2: 'crew' });
  assert.equal(recordPersonalLog(ship, 2, 'remember'), null);
});

test('Une partie sans journal reste valide. Entrées futures, falsifiées, inconnues ou accesseurs sont refusés', () => {
  const s = newGame();
  assert.ok(decodeSave(encodeSave(s)));
  for (const bad of [
    null,
    [],
    {},
    'quiet',
    { 0: 0 },
    { 0: '__proto__' },
    { 0: 'constructor' },
    { 0: 'trust' },
    { 1: 'watch' },
    { 2: 'crew' },
    { '00': 'quiet' },
    { 0: 'names', x: 'names' },
  ]) {
    assert.equal(decodeSave(encodeSave({ ...s, shepardLog: bad })), null);
  }
  assert.equal(
    validShepardLog(
      {
        get 0() {
          assert.fail();
        },
      },
      s,
    ),
    false,
  );
  assert.equal(recordPersonalLog(s, 0, 'constructor'), null);
  assert.equal(recordPersonalLog(s, '0', 'names'), null);
  assert.equal(s.shepardLog, undefined);
  assert.equal((renderPersonalPanel(s, true).match(/ disabled/g) || []).length, 3);
});

test('Le choix peut être reporté. La relecture ne récrit rien et ne distribue aucune récompense', () => {
  const s = newGame({ name: 'Alix', appearance: 'female' });
  let dialog,
    saves = 0,
    logs = 0,
    exits = 0;
  const deps = {
    speak: (...args) => (dialog = args),
    autosave: () => saves++,
    back: () => exits++,
    addLog: () => logs++,
  };
  const before = structuredClone(s);
  openPersonalLog(s, 0, deps);
  assert.equal(dialog[0], 'Commandante Alix');
  assert.equal(dialog[3], 'shepard');
  dialog[2].at(-1).run();
  assert.deepEqual(s, before);
  openPersonalLog(s, 0, deps);
  const first = dialog[2][1];
  first.run();
  const text = dialog[1];
  first.run();
  openPersonalLog(s, 0, deps);
  assert.equal(dialog[1], text);
  assert.equal(dialog[2].length, 1);
  assert.deepEqual([saves, logs, exits], [1, 1, 2]);
  assert.deepEqual(s, { ...before, shepardLog: { 0: 'quiet' } });
});

test('La relève respecte les préférences, les bornes et les pauses', () => {
  assert.deepEqual(
    [-0.1, 0, 0.109, 0.11, 0.3, 0.33, 0.54, RECOVERY_DURATION, NaN].map((t) => commanderRecoveryPose(t)),
    [null, 'down', 'down', 'hit', 'hit', 'aim', 'aim', null, null],
  );
  for (const at of [0, 0.15, 0.4]) {
    assert.equal(commanderRecoveryPose(at, { reducedMotion: true }), null);
    assert.equal(commanderRecoveryPose(at, { spriteShake: false }), null);
    assert.equal(commanderRecoveryPose(at, {}, { reducedMotion: true }), null);
  }
});

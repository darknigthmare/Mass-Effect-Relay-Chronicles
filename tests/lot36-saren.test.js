import test from 'node:test';
import assert from 'node:assert/strict';
import { completeZone, decodeSave, newGame, winEncounter } from '../src/state.js';
import { createCampaignExport, decodeCampaignExport } from '../src/completion-persistence-campaign.js';
import { confrontationReady, confrontationWon, renderConfrontationJournal } from '../src/mission-confrontations.js';
import {
  applyEncounterDialogue,
  getEncounterDialogue,
  resolveEncounterDialogue,
  showEncounterDialogue,
} from '../src/mission-dialogues.js';
import {
  createPersuasion,
  normalizePersuasion,
  persuasionRank,
  persuasionReport,
  renderPersuasion,
  renderPersuasionReport,
  trainPersuasion,
} from '../src/saren-persuasion.js';
import { approach, finale, first, last, restore } from './helpers/lot36-saren.js';

function train(s, skill, count) {
  for (let i = 0; i < count; i++) assert.equal(trainPersuasion(s, skill), true);
}
function converse(s, id) {
  const record = { choices: [], starts: 0, saves: 0, ends: 0, logs: [] };
  const shown = showEncounterDialogue(
    s,
    { id },
    {
      speak(speaker, text, choices, portrait, context) {
        Object.assign(record, { text, choices, context });
      },
      closeScreen() {
        record.ends++;
      },
      addLog(_, title, text) {
        record.logs.push([title, text]);
      },
      autosave() {
        record.saves++;
        assert.ok(restore(s));
      },
      startEncounter(poi) {
        assert.equal(poi.id, id);
        record.starts++;
      },
    },
  );
  assert.equal(shown, true);
  record.choice = (key) => record.choices.find((c) => c.replyId === key);
  record.press = (key) => record.choice(key).run();
  return record;
}
function shield(s) {
  const enemy = { sprite: 'saren-final', boss: true, shield: 180, maxShield: 180 };
  const guard = { sprite: 'saren-final', shield: 180, maxShield: 180 };
  applyEncounterDialogue(s, last, [guard, enemy]);
  applyEncounterDialogue(s, last, [guard, enemy]);
  assert.equal(enemy.maxShield, 180);
  assert.equal(guard.shield, 180);
  return enemy.shield;
}
test('Shepard dépense une réserve de dialogue commune aux deux talents, bornée par le niveau et le rang 12', () => {
  const s = newGame({ guidedPrologue: true });
  assert.deepEqual(s.persuasion, createPersuasion());
  assert.match(renderPersuasion(s), /4 points disponibles/);
  const initial = structuredClone(s);
  train(s, 'charm', 2);
  train(s, 'intimidate', 2);
  assert.equal(trainPersuasion(s, 'charm'), false);
  assert.deepEqual({ ...s, persuasion: initial.persuasion }, initial);
  assert.deepEqual(restore(s).persuasion, s.persuasion);
  s.xp = 299;
  assert.equal(trainPersuasion(s, 'intimidate'), false);
  s.xp = 300;
  train(s, 'intimidate', 1);
  assert.equal(persuasionRank(s, 'intimidate'), 3);
  assert.equal(trainPersuasion(s, '__proto__'), false);
  s.xp = 6000;
  train(s, 'charm', 10);
  assert.equal(trainPersuasion(s, 'charm'), false);
  assert.match(renderPersuasion(s), /Maximum/);
});
test('La campagne guidée reprend une sauvegarde antérieure sans inventer des réponses', () => {
  const s = newGame({ guidedPrologue: true });
  delete s.persuasion;
  assert.deepEqual(restore(s).persuasion, createPersuasion());
  assert.equal(persuasionReport(s), null);
  assert.equal(renderPersuasionReport(s), '');
  const previous = finale(approach());
  delete previous.persuasion;
  previous.missionDialogues.saren = 'appeal';
  const legacy = restore(previous);
  assert.ok(legacy);
  assert.equal(legacy.missionDialogues.saren, 'appeal');
  assert.equal(legacy.persuasion, undefined);
  assert.equal(trainPersuasion(legacy, 'charm'), false);
  assert.equal(shield(legacy), 90);
});
test('Virmire ouvre les questions même au rang zéro, seulement à l’extraction', () => {
  const s = approach();
  assert.equal(getEncounterDialogue({ ...s, zone: 'normandy' }, first), null);
  assert.equal(getEncounterDialogue({ ...s, resolveVirmire: { ...s.resolveVirmire, rescue: null } }, first), null);
  assert.equal(getEncounterDialogue({ ...s, mediaId: 'ME2' }, first), null);
  const previous = structuredClone(s);
  const c = converse(s, first);
  assert.equal(c.choice('pressure').disabled, true);
  assert.equal(c.choice('appeal').disabled, true);
  assert.match(c.choice('appeal').reason, /0\/7/);
  const stale = c.choice('refused');
  c.press('ask');
  assert.equal(c.context.topicId, 'detail');
  c.press('leave');
  stale.run();
  assert.equal(c.saves, 0);
  assert.equal(c.ends, 1);
  assert.deepEqual(s, previous);
  converse(s, first).press('refused');
  assert.equal(restore(s).persuasion.virmire, 'refused');
});
for (const [skill, reply, stat, points, echo] of [
  ['charm', 'appeal', 'paragon', 24, /changer d’avis/],
  ['intimidate', 'pressure', 'renegade', 25, /contre-ordre/],
]) {
  test(
    'Virmire · ' +
      (skill === 'charm' ? 'Charme' : 'Intimidation') +
      ' nécessite sept rangs et rapporte deux points une seule fois',
    () => {
      const s = approach();
      const before = s[stat];
      train(s, skill, 6);
      assert.equal(resolveEncounterDialogue(s, first, reply), null);
      train(s, skill, 1);
      const c = converse(s, first);
      c.press('ask');
      const choice = c.choice(reply);
      assert.equal(choice.disabled, false);
      choice.run();
      choice.run();
      assert.equal(c.saves, 1);
      assert.equal(s[stat], before + 2);
      assert.equal(s.persuasion.virmire, reply);
      assert.equal(s.missionDialogues.saren, null);
      assert.equal(getEncounterDialogue(restore(s), first), null);
      assert.equal(s.cleared.includes(first), false);
      c.press('start');
      c.press('start');
      assert.equal(c.starts, 1);
      assert.match(renderConfrontationJournal(s), /Saren a hésité/);
      const end = finale(s);
      assert.match(getEncounterDialogue(end, last).text, echo);
    },
  );
  test(
    'Citadelle · ' +
      (skill === 'charm' ? 'Charme' : 'Intimidation') +
      ' requiert neuf rangs, trois réponses et la victoire sur l’enveloppe',
    () => {
      const s = finale(approach());
      const before = s[stat];
      train(s, skill, 8);
      assert.equal(resolveEncounterDialogue(s, last, reply), null);
      train(s, skill, 1);
      const c = converse(s, last);
      const stale = c.choice(reply);
      c.press('ask');
      c.press(reply);
      stale.run();
      assert.equal(c.saves, 1);
      assert.deepEqual(s.persuasion.sequence, [reply]);
      assert.match(c.text, /^2\/3/);
      c.press('leave');
      const restored = restore(s);
      const next = converse(restored, last);
      assert.match(next.text, /^2\/3/);
      next.press(reply);
      assert.match(next.text, /^3\/3/);
      assert.equal(restored.missionDialogues.saren, null);
      assert.equal(restored[stat], before);
      assert.equal(confrontationReady(restored, last), false);
      assert.equal(shield(restored), 180);
      assert.match(renderPersuasionReport(restored), /Échange en cours/);
      const third = next.choice(reply);
      third.run();
      third.run();
      assert.equal(next.saves, 2);
      assert.equal(restored[stat], before + points);
      assert.equal(restored.missionDialogues.saren, reply);
      assert.equal(confrontationReady(restored, last), true);
      assert.equal(shield(restored), 90);
      assert.equal(resolveEncounterDialogue(restored, last, reply), null);
      assert.equal(trainPersuasion(restored, skill), false);
      assert.equal(
        confrontationWon(restored, last, {
          winner: 'party',
          actors: [{ team: 'enemy', boss: true, sprite: 'saren-final', hp: 1 }],
        }),
        false,
      );
      assert.equal(completeZone(restored, 'citadel-finale', 'save-council'), false);
      assert.equal(winEncounter(restored, last), true);
      assert.equal(completeZone(restored, 'citadel-finale', 'save-council'), true);
      assert.equal(shield(restored), 180);
      const { record } = createCampaignExport(restored);
      assert.deepEqual(record.persuasionReport, { virmire: null, sequence: [reply, reply, reply], final: reply });
      assert.deepEqual(decodeCampaignExport(record).persuasionReport, record.persuasionReport);
      record.persuasionReport.sequence[1] = 'refused';
      assert.equal(decodeCampaignExport(record), null);
    },
  );
}
test('Le refus clôt chaque tour, laisse les deux réputations intactes et préserve le bouclier', () => {
  for (let turn = 0; turn < 3; turn++) {
    const s = finale(approach());
    train(s, 'charm', 9);
    const before = [s.paragon, s.renegade];
    const c = converse(s, last);
    for (let i = 0; i < turn; i++) c.press('appeal');
    c.press('refused');
    const snapshot = restore(s);
    assert.equal(snapshot.missionDialogues.saren, 'refused');
    assert.equal(confrontationReady(snapshot, last), true);
    assert.equal(shield(snapshot), 180);
    assert.deepEqual([snapshot.paragon, snapshot.renegade], before);
    assert.match(renderPersuasionReport(snapshot), /Lien intact/);
  }
});
test('Un choix étranger, hors étape, non financé ou forgé ne débloque ni le combat ni son avantage', () => {
  const s = finale(approach());
  train(s, 'charm', 9);
  const good = s.persuasion;
  for (const invalid of [
    { ...good, charm: 13 },
    { ...good, charm: -1 },
    { ...good, charm: 8.5 },
    { ...good, intimidate: 9 },
    { ...good, version: 2 },
    { ...good, virmire: 'pressure' },
    { ...good, sequence: ['appeal', 'pressure'] },
    { ...good, sequence: ['appeal', 'refused', 'appeal'] },
    { ...good, sequence: Array(1) },
    { ...good, sequence: ['constructor'] },
    { ...good, sequence: Array(4).fill('appeal') },
    { ...good, sequence: Array(3).fill('appeal') },
    { ...good, extra: true },
  ])
    assert.equal(decodeSave({ format: 'relay-chronicles', version: 1, state: { ...s, persuasion: invalid } }), null);
  const forged = structuredClone(s);
  forged.missionDialogues.saren = 'appeal';
  assert.equal(restore(forged), null);
  assert.equal(confrontationReady(forged, last), false);
  assert.equal(shield(forged), 180);
  const early = approach();
  train(early, 'charm', 9);
  early.persuasion.sequence = ['appeal'];
  assert.equal(restore(early), null);
  const foreign = { ...s, periodId: 'me2' };
  assert.equal(persuasionRank(foreign, 'charm'), 0);
  assert.equal(trainPersuasion(foreign, 'charm'), false);
  assert.equal(renderPersuasion(foreign), '');
});
test('Les champs et tableaux de progression rejettent les accesseurs sans les exécuter', () => {
  const s = finale(approach());
  const traps = () => assert.fail('accesseur exécuté');
  const raw = createPersuasion();
  Object.defineProperty(raw, 'charm', { enumerable: true, get: traps });
  assert.equal(normalizePersuasion(raw, s), null);
  const second = createPersuasion();
  Object.defineProperty(second.sequence, '0', { enumerable: true, get: traps });
  assert.equal(normalizePersuasion(second, s), null);
});

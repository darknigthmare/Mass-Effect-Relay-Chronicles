import assert from 'node:assert/strict';
import test from 'node:test';
import { afterVirmire, beach, finish, restored, wrexAboard } from './helpers/lot36-wrex.js';
import { applyFieldInterview, availableCrew, decodeSave, recruit, travelCampaign } from '../src/state.js';
import {
  advanceWrexMission,
  createWrexMission,
  openWrexMission,
  renderWrexMission,
  renderWrexReport,
  validWrexMission,
  wrexMissionReport,
} from '../src/wrex-mission.js';
import { CAMP_WREX, getCampWrex, getCampBriefing, renderCampJournal } from '../src/virmire-camp.js';
import { openFieldInterview } from '../src/field-interviews.js';
import { getEncounterDialogue, resolveEncounterDialogue } from '../src/mission-dialogues.js';
import { getCompanionBond } from '../src/companion-relations.js';
import { createCampaignExport, decodeCampaignExport } from '../src/completion-persistence-campaign.js';
import { getChronicleContinuity } from '../src/advance-continuity.js';

const start = 'virmire:encounter-1';
const reply = (s, id) => applyFieldInterview(s, CAMP_WREX, id);
const options = (s) =>
  getCampWrex(s)
    .choices.filter((c) => !c.disabled)
    .map((c) => c.replyId);
const decode = (state) => decodeSave({ format: 'relay-chronicles', version: 1, state });
const give = (s, route = 'archive') => {
  for (const id of ['accept', route, 'heirloom', 'return']) assert.ok(advanceWrexMission(s, id).ok, id);
};

for (const route of ['archive', 'signal'])
  test('Tuntau · ' + route + ' · deux erreurs, reprise et remise unique', () => {
    let state = wrexAboard();
    const original = structuredClone(state);
    assert.equal(wrexMissionReport(state), null);
    for (const [action, step] of [
      ['accept', 'requested'],
      [route, 'located'],
      ['heirloom', 'recovered'],
      ['return', 'returned'],
    ]) {
      assert.equal(advanceWrexMission(state, action).armor, step);
      const before = structuredClone(state);
      assert.ok(!advanceWrexMission(state, action).ok);
      if (step === 'located') {
        for (const id of ['cold', 'tools']) assert.ok(advanceWrexMission(state, id).feedback);
      }
      assert.deepEqual(state, before);
      state = restored(state);
      assert.equal(options(beach(state)).includes('family'), step === 'returned');
    }
    assert.deepEqual(state, { ...original, wrexMission: { ...createWrexMission(), route, armor: 'returned' } });
    const camp = beach(state);
    assert.ok(reply(camp, 'family').ok);
    assert.match(renderWrexReport(restored(camp)), /armure rendue/);
    const tampered = structuredClone(camp);
    tampered.wrexMission.armor = 'recovered';
    assert.equal(decode(tampered), null);
  });

test('Vérification stricte des étapes, provenance, propriétés et conditions de service', () => {
  const state = wrexAboard();
  const template = createWrexMission();
  for (const bad of [
    null,
    undefined,
    [],
    { ...template, version: 2 },
    { ...template, armor: 'returned' },
    { ...template, route: 'signal' },
    { ...template, armor: 'requested', route: 'archive' },
    { ...template, armor: 'recovered', route: 'future' },
    { ...template, armor: 'future', route: 'signal' },
    { ...template, inventory: 'armor' },
  ])
    assert.equal(decode({ ...state, wrexMission: bad }), null);
  let read = false;
  const accessor = {
    ...template,
    get armor() {
      read = true;
      return null;
    },
  };
  assert.ok(!validWrexMission(accessor, state));
  assert.equal(decode({ ...state, wrexMission: accessor }), null);
  assert.equal(read, false);
  for (const changes of [
    { mediaId: 'ME2' },
    { context: { mediaId: 'ME1', periodId: 'me1', galaxy: 'andromeda' } },
    { recruited: ['tali'] },
    { zone: 'citadel' },
    { lost: ['wrex'] },
    { ending: true },
    { completed: ['citadel', 'ilos'] },
  ]) {
    const altered = { ...state, ...changes };
    assert.equal(renderWrexMission(altered), '');
    assert.ok(!advanceWrexMission(altered, 'accept').ok);
  }
  const first = { ...state, completed: ['eden-prime', 'citadel'] };
  assert.ok(renderWrexMission(first));
  assert.equal(renderWrexMission({ ...first, party: ['shepard', 'kaidan', 'tali'] }), '');
});

test('La fiche à bord ne réapplique pas une ancienne réponse ni une erreur de caisse', () => {
  const state = wrexAboard();
  const logs = [];
  let choices,
    saves = 0,
    exit = '';
  const get = (id) => choices.find((c) => c.replyId === id).run;
  openWrexMission(state, {
    speak: (_s, _t, rows) => (choices = rows),
    openScreen: (id) => (exit = id),
    autosave: () => saves++,
    addLog: (_s, title, text) => logs.push({ title, text }),
  });
  const accept = get('accept');
  accept();
  accept();
  get('archive')();
  const stale = get('heirloom');
  get('cold')();
  stale();
  assert.equal(state.wrexMission.armor, 'located');
  get('heirloom')();
  get('return')();
  get('back')();
  assert.equal(saves, 4);
  assert.equal(logs.length, 4);
  assert.equal(exit, 'squad');
});

for (const skill of ['charm', 'intimidate'])
  test('Rang 7 et 8 · ' + skill + ' · liaison et contrôle à l’import', () => {
    const low = beach(wrexAboard({ skill, rank: 7 }));
    assert.deepEqual(options(low), ['fallen']);
    assert.ok(getEncounterDialogue(low, start).choices.every((c) => c.disabled));
    for (const old of ['trust', 'appeal', 'pressure', 'truce', skill, 'family', 'short'])
      assert.ok(!reply(low, old).ok, old);
    const high = beach(wrexAboard({ skill, rank: 8, direct: false }));
    assert.equal(getCampWrex(high).direct, false);
    assert.deepEqual(options(high), [skill, 'fallen']);
    assert.ok(resolveEncounterDialogue(high, start, skill));
    assert.ok(reply(high, skill).ok);
    assert.equal(restored(high).missionDialogues.wrex, skill);
    assert.deepEqual(finish(high).lost, ['jenkins', 'ashley']);
    high.persuasion[skill] = 7;
    assert.equal(decode(high), null);
  });

test('Camp · aucune perte à distance ou à l’entrée du périmètre, refus de doublon et de réengagement', () => {
  const s = beach();
  const before = structuredClone(s);
  assert.equal(resolveEncounterDialogue(s, start, 'fallen'), null);
  s.position.x += 7.01;
  assert.ok(!reply(s, 'fallen').ok);
  s.position = before.position;
  assert.deepEqual(s, before);
  assert.ok(reply(s, 'fallen').ok);
  assert.equal(getCampWrex(s), null);
  assert.match(renderCampJournal(s), /mort au camp/);
  assert.ok(!s.party.includes('wrex') && !s.party.includes('ashley'));
  assert.ok(!availableCrew(s).includes('wrex'));
  const lost = structuredClone(s);
  assert.ok(!reply(s, 'fallen').ok);
  assert.deepEqual(s, lost);
  const bond = getCompanionBond(restored(s), 'wrex');
  assert.equal(bond.status, 'lost');
  assert.deepEqual(
    bond.history.map((h) => h.id),
    ['befriend'],
  );
  assert.deepEqual(bond.actions, []);
  assert.equal(decode({ ...s, lost: before.lost }), null);
  assert.equal(decode({ ...s, missionDialogues: before.missionDialogues }), null);
  assert.equal(decode({ ...s, party: before.party }), null);
  const returned = afterVirmire(s);
  assert.equal(renderWrexMission(returned), '');
  assert.ok(travelCampaign(returned, 'citadel').ok);
  assert.equal(recruit(returned, 'wrex'), false);
});

test('Une annulation invalide le premier bouton de confirmation et évite la double application', () => {
  const state = beach();
  let choices,
    applied = 0,
    refreshed = 0;
  const get = (id) => choices.find((c) => c.replyId === id).run;
  openFieldInterview(state, CAMP_WREX, {
    speak: (_s, _t, replies) => (choices = replies),
    apply: (id, answer) => {
      applied++;
      return applyFieldInterview(state, id, answer);
    },
    refresh: () => refreshed++,
    toast: assert.fail,
    closeScreen: () => {},
  });
  get('fallen')();
  const stale = get('confirm-loss');
  get('cancel-loss')();
  stale();
  assert.equal(applied, 0);
  assert.ok(!state.lost.includes('wrex'));
  get('fallen')();
  const confirm = get('confirm-loss');
  confirm();
  confirm();
  assert.equal(applied, 1);
  assert.equal(refreshed, 1);
  assert.ok(state.lost.includes('wrex'));
});

test('Effectif incomplet · aucune mise à mort sans Garrus et Liara, même après recrutement ultérieur', () => {
  const s = beach(wrexAboard({ short: true }));
  assert.deepEqual(options(s), ['short']);
  assert.ok(!reply(s, 'fallen').ok);
  assert.ok(reply(s, 'short').ok);
  const after = afterVirmire(s);
  assert.ok(after.recruited.includes('liara'));
  assert.ok(travelCampaign(after, 'citadel').ok);
  assert.ok(recruit(after, 'garrus'));
  assert.equal(restored(after).missionDialogues.wrex, 'short');
  const normal = beach(wrexAboard({ withoutGarrus: true }));
  assert.ok(normal.recruited.includes('liara'));
  assert.deepEqual(options(normal), ['fallen']);
  assert.ok(!reply(normal, 'short').ok);
});

test('Une remise après Virmire ne réécrit pas le désaccord et le bilan suit la décision effective', () => {
  const state = beach(wrexAboard({ skill: 'charm', rank: 8 }));
  assert.ok(reply(state, 'charm').ok);
  const after = afterVirmire(state);
  give(after);
  assert.deepEqual(wrexMissionReport(restored(after)), {
    route: 'archive',
    armor: 'returned',
    outcome: 'charm',
    fallen: false,
  });
});

test('Le bilan relu ne confond pas la disparition de Wrex avec la perte du volontaire du STG', () => {
  const s = beach();
  assert.ok(reply(s, 'fallen').ok);
  const { record } = createCampaignExport(finish(s));
  assert.ok(decodeCampaignExport(record));
  assert.equal(record.wrexMissionReport.fallen, true);
  assert.deepEqual(record.save.state.lost, ['jenkins', 'wrex', 'ashley']);
  assert.match(getChronicleContinuity({ mediaId: 'ME2', periodId: 'me2' }, record).missing[1], /Wrex est mort/);
  record.wrexMissionReport.fallen = false;
  assert.equal(decodeCampaignExport(record), null);
});

test('Compatibilité historique · l’ancien échange reste disponible sans attribution automatique', () => {
  const old = wrexAboard();
  delete old.wrexMission;
  delete old.persuasion;
  const camp = beach(old);
  assert.deepEqual(
    getCampWrex(camp).choices.map((c) => c.replyId),
    ['trust', 'appeal', 'pressure', 'truce'],
  );
  assert.ok(reply(camp, 'truce').ok);
  const end = finish(camp);
  assert.equal(Object.hasOwn(end, 'wrexMission'), false);
  assert.equal(wrexMissionReport(end).outcome, 'truce');
  assert.equal(wrexMissionReport(end).armor, null);
  assert.ok(advanceWrexMission(old, 'accept').ok);
  assert.deepEqual(options(beach(old)), ['fallen']);
});

test('Le briefing prévient du danger tant que le Normandy est encore accessible', () => {
  const state = beach(wrexAboard({ skill: 'charm', rank: 7 }), true);
  const briefing = getCampBriefing(state);
  assert.match(briefing.text, /Sa vie est en jeu/);
  assert.ok(briefing.choices.some((c) => c.id === 'prepare' && c.blockedExit));
  assert.ok(travelCampaign(state, 'normandy').ok);
  give(state);
  assert.ok(!getCampBriefing(beach(state, true)).choices.some((c) => c.id === 'prepare'));
  assert.ok(!travelCampaign(beach(state), 'normandy').ok);
});

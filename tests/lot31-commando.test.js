import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyFieldInterview,
  applyResolveVirmireInteraction,
  availableCrew,
  canTravelCampaign,
  confirmEdenSupport,
  decodeSave,
  encodeSave,
  recordEdenDigClue,
  winEncounter,
} from '../src/state.js';
import { EDEN_SUPPORT_OPTIONS } from '../src/eden-prologue.js';
import { EDEN_QUAY, getEdenQuay, edenQuayPOIs, normalizeEdenQuay, renderQuayJournal } from '../src/eden-quay.js';
import {
  STG_BRIEFING,
  CAMP_WREX,
  getCampBriefing,
  getCampWrex,
  campWrexPOIs,
  renderCampJournal,
  campObjective,
} from '../src/virmire-camp.js';
import { openCampResult, openFieldInterview } from '../src/field-interviews.js';
import { getEncounterDialogue, resolveEncounterDialogue } from '../src/mission-dialogues.js';
import { getResolveVirmireAwayCrew, RESOLVE_VIRMIRE_POIS } from '../src/resolve-virmire.js';
import { getLevelLayout, isLevelGround } from '../src/level-layout-data.js';
import { readTopic } from '../src/story.js';
import { resume } from './helpers/commando-topics.js';
import { rescue, quay, afterQuay, camp } from './helpers/lot31-commando.js';

const reply = (s, key) => applyFieldInterview(s, EDEN_QUAY, key);
const persuade = (s, key) => applyFieldInterview(s, CAMP_WREX, key);
const assign = (s, id = 'ashley') => applyResolveVirmireInteraction(s, STG_BRIEFING, 'send-' + id);
const gains = (s) => [s.xp, s.credits, s.paragon, s.renegade, s.medigel];
const unrewarded = (s) => [gains(s), s.cleared, s.party, s.lost, s.resolveCitadel, s.campaignProgress];
const raw = (s) => JSON.parse(encodeSave(s));
const encounter = 'virmire:encounter-1';
function noMutation(s, fn) {
  const before = structuredClone(s);
  assert.equal(fn().ok, false);
  assert.deepEqual(s, before);
}

test('CHC-reponse-aux-survivants-eden-prime • all three tones and both witness preferences preserve the revelations and beacon', () => {
  const paths = { support: /ramenez à bord/, comfort: /écouter/, report: /les faits/ };
  assert.deepEqual(
    EDEN_SUPPORT_OPTIONS.map((o) => o.replyId),
    Object.keys(paths),
  );
  for (const [tone, expected] of Object.entries(paths))
    for (const source of ['private', 'recorded']) {
      const s = quay(rescue(), tone);
      const before = structuredClone(unrewarded(s));
      assert.match(getEdenQuay(s).text, expected);
      assert.ok(reply(s, source).ok);
      const account = getEdenQuay(resume(s));
      assert.match(account.text, /Nihlus/);
      assert.match(account.text, /Saren/);
      assert.match(account.text, /mort/);
      assert.match(account.choices[0].label, /fouilles/);
      assert.match(account.speaker, source === 'private' ? /privé/ : /volontaire/);
      assert.ok(reply(s, 'dispatch').ok);
      assert.match(getEdenQuay(s).text, /plateforme/);
      assert.deepEqual(
        getEdenQuay(s).choices.map((c) => c.replyId),
        ['ashley', 'kaidan'],
      );
      const review = source === 'private' ? 'kaidan' : 'ashley';
      assert.ok(reply(s, review).ok);
      assert.deepEqual(unrewarded(s), before);
      assert.equal(s.resolveCitadel.proof, false);
      const aboard = afterQuay(s);
      assert.equal(aboard.campaignProgress.prologue.supportTone, tone);
      assert.equal(aboard.campaignProgress.beaconReturned, true);
      assert.deepEqual(aboard.edenQuay, { witness: source, dispatch: true, review });
      assert.match(renderQuayJournal(aboard), /data-quay="complete"/);
      assert.ok(readTopic(aboard, 'chakwas', 'vision').ok);
      assert.ok(readTopic(aboard, 'ashley', 'service').ok);
    }
});

test('QST-quais-d-eden-prime • no early story leak, remote claims, repeated logs or confused campaign context', () => {
  const state = rescue();
  assert.deepEqual(edenQuayPOIs(state), []);
  assert.equal(renderQuayJournal(state), '');
  assert.ok(confirmEdenSupport(state).ok);
  assert.ok(recordEdenDigClue(state).ok);
  assert.equal(getEdenQuay(state), null);
  noMutation(state, () => reply(state, 'recorded'));
  assert.ok(winEncounter(state, 'eden-prime:encounter-2'));
  const [spot] = edenQuayPOIs(state);
  assert.equal(spot.id, EDEN_QUAY);
  assert.equal(isLevelGround(getLevelLayout(state.zone), spot.x, spot.z), true);
  noMutation(state, () => reply(state, 'private'));
  state.position = { x: spot.x, z: spot.z };
  for (const wrong of [{ context: { mediaId: 'ME2', periodId: 'me2' } }, { mediaId: 'ME3' }, { periodId: 'me3' }]) {
    const foreign = { ...state, ...wrong };
    assert.deepEqual(edenQuayPOIs(foreign), []);
    noMutation(foreign, () => reply(foreign, 'private'));
  }
  noMutation(state, () => reply(state, 'dispatch'));
  assert.ok(reply(state, 'recorded').ok);
  noMutation(state, () => reply(state, 'private'));
  noMutation(state, () => reply(state, 'kaidan'));
  assert.ok(reply(state, 'dispatch').ok);
  const alone = { ...state, party: ['shepard', 'kaidan'] };
  assert.deepEqual(
    getEdenQuay(alone).choices.map((c) => c.replyId),
    ['kaidan'],
  );
  assert.ok(reply(state, 'ashley').ok);
  noMutation(state, () => reply(state, 'kaidan'));
  assert.equal(edenQuayPOIs(state).length, 0);
  assert.equal(state.logs.filter((entry) => entry.title === 'Quais d’Eden Prime · Nihlus').length, 3);
});

test('Quay receipts validate order, legacy absence and contact without permitting forged evidence', () => {
  const s = quay();
  const receipt = { witness: 'private', dispatch: false, review: null };
  for (const invalid of [
    null,
    {},
    false,
    { ...receipt, other: true },
    { ...receipt, dispatch: 1 },
    { ...receipt, witness: 'other' },
    { ...receipt, review: 'kaidan' },
    { ...receipt, dispatch: true, review: 'tali' },
  ]) {
    const data = raw(s);
    data.state.edenQuay = invalid;
    assert.equal(decodeSave(data), null);
  }
  const early = raw(rescue());
  early.state.edenQuay = receipt;
  assert.equal(decodeSave(early), null);
  let touched = false;
  const bad = Object.defineProperty({ ...receipt }, 'review', {
    enumerable: true,
    get() {
      touched = true;
      return null;
    },
  });
  assert.equal(normalizeEdenQuay(bad, s), null);
  assert.equal(touched, false);
  const passed = afterQuay(s);
  assert.equal(passed.edenQuay, undefined);
  assert.equal(renderQuayJournal(passed), '');
  const partial = quay();
  assert.ok(reply(partial, 'private').ok);
  const old = afterQuay(partial);
  assert.match(renderQuayJournal(old), /data-quay="partial"/);
  assert.equal(getEdenQuay(old), null);
});

test('QST-briefing-de-virmire • both STG previews match deployed crews, radio, in-person and absence', () => {
  for (const formation of ['radio', 'direct', 'absent'])
    for (const volunteer of ['ashley', 'kaidan']) {
      const s = camp({ formation });
      const before = structuredClone(s);
      assert.match(campObjective(s), /Kirrahe/);
      const plan = getCampBriefing(s);
      const predicted = plan.choices.find((c) => c.id === 'send-' + volunteer).party;
      assert.equal(getCampWrex(s), null);
      assert.deepEqual(s, before);
      assert.ok(assign(s, volunteer).ok);
      assert.equal(getCampBriefing(s).ok, false);
      assert.deepEqual(s.party, predicted);
      assert.deepEqual(getResolveVirmireAwayCrew(s), [volunteer]);
      assert.equal(availableCrew(s).includes(volunteer), false);
      assert.equal(canTravelCampaign(s, 'normandy').ok, false);
      assert.equal(s.lost.includes(volunteer), false);
      noMutation(s, () => assign(s, volunteer));
      const current = resume(s);
      if (formation === 'absent') {
        assert.equal(getCampWrex(current), null);
        assert.deepEqual(campWrexPOIs(current), []);
        assert.equal(renderCampJournal(current), '');
        noMutation(current, () => persuade(current, 'truce'));
      } else {
        const contact = getCampWrex(current);
        assert.equal(contact.direct, formation === 'direct');
        assert.equal(contact.speaker.includes('liaison'), formation !== 'direct');
        assert.equal(campWrexPOIs(current)[0].id, CAMP_WREX);
        assert.match(renderCampJournal(current), /pending/);
        assert.equal(getCampWrex({ ...current, lost: [...current.lost, 'wrex'] }), null);
      }
    }
});

test('Virmire • contact checks distance, roster and prior assignment', () => {
  const s = camp();
  const anchor = { ...s.position };
  noMutation(s, () => persuade(s, 'truce'));
  assert.equal(getCampBriefing({ ...s, lost: [...s.lost, 'kaidan'] }).ok, false);
  assert.equal(getCampBriefing({ ...s, party: ['shepard', 'ashley', 'ashley'] }).ok, false);
  s.position = { x: 0, z: 0 };
  noMutation(s, () => assign(s));
  s.position = anchor;
  assert.ok(assign(s).ok);
  s.position = { x: 0, z: 0 };
  noMutation(s, () => persuade(s, 'truce'));
  s.position = anchor;
  assert.equal(anchor.x, RESOLVE_VIRMIRE_POIS.briefing.x);
  for (const wrong of [{ mediaId: 'ME3' }, { periodId: 'me2' }, { context: { mediaId: 'ME1', periodId: 'me2' } }]) {
    const foreign = { ...s, ...wrong };
    assert.equal(getCampWrex(foreign), null);
    noMutation(foreign, () => persuade(foreign, 'truce'));
  }
});

test('Wrex • shared thresholds 19/20, no invented trust, cross-route exclusivity and no premature battle', () => {
  const s = camp({ formation: 'direct' });
  assert.ok(assign(s).ok);
  noMutation(s, () => persuade(s, 'trust'));
  for (const [key, stat] of [
    ['appeal', 'paragon'],
    ['pressure', 'renegade'],
  ]) {
    const candidate = resume(s);
    candidate[stat] = 19;
    const command = getCampWrex(candidate).choices.find((c) => c.replyId === key);
    assert.equal(command.disabled, true);
    assert.match(command.reason, /20 points/);
    noMutation(candidate, () => persuade(candidate, key));
    candidate[stat] = 20;
    assert.equal(getCampWrex(candidate).choices.find((c) => c.replyId === key).disabled, false);
    const facts = structuredClone(unrewarded(candidate));
    assert.ok(persuade(candidate, key).ok);
    const stored = resume(candidate);
    assert.equal(stored.missionDialogues.wrex, key);
    assert.deepEqual(unrewarded(stored), facts);
    assert.equal(stored.cleared.includes(encounter), false);
    assert.equal(getEncounterDialogue(stored, encounter), null);
    assert.equal(getCampWrex(stored), null);
    assert.match(renderCampJournal(stored), /settled/);
    noMutation(stored, () => persuade(stored, 'truce'));
    const forged = raw(stored);
    forged.state[stat] = 19;
    assert.equal(decodeSave(forged), null);
  }
  const truce = resolveEncounterDialogue(s, encounter, 'truce');
  s.missionDialogues = truce.progress;
  assert.match(renderCampJournal(s), /désaccord subsiste/);
  assert.equal(getCampWrex(s), null);
  const informed = camp({ trust: true });
  assert.ok(assign(informed).ok);
  assert.ok(persuade(informed, 'trust').ok);
  const remembered = resume(informed);
  assert.match(renderCampJournal(remembered), /confiance/);
  assert.equal(remembered.missionDialogues.wrex, 'trust');
});

test('A closed wheel cannot change the story via a retained callback, including the optional camp contact', () => {
  const s = camp();
  assert.ok(assign(s).ok);
  const history = [];
  let closed = 0,
    refreshed = 0;
  const speak = (speaker, text, choices, portrait, context) =>
    history.push({ speaker, text, choices, portrait, context });
  const closeScreen = () => closed++;
  const open = (id) =>
    openFieldInterview(s, id, {
      speak,
      closeScreen,
      apply: (key, reply) => applyFieldInterview(s, key, reply),
      refresh: () => refreshed++,
      toast: assert.fail,
    });
  openCampResult(s, 'Contact établi.', { speak, closeScreen, open });
  const select = (id) => history.at(-1).choices.find((c) => c.replyId === id).run;
  select('contact-wrex')();
  const stale = select('truce');
  select('ask')();
  stale();
  assert.equal(s.missionDialogues.wrex, null);
  const stale2 = select('truce');
  select('leave')();
  stale2();
  assert.equal(closed, 1);
  assert.equal(refreshed, 0);
  open(CAMP_WREX);
  select('truce')();
  assert.equal(refreshed, 1);
  assert.equal(s.missionDialogues.wrex, 'truce');
});

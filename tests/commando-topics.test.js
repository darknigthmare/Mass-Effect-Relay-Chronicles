import test from 'node:test';
import assert from 'node:assert/strict';
import { beforeSupport, afterBeacon, beforeHandoff, resume } from './helpers/commando-topics.js';
import {
  newGame,
  confirmEdenSupport,
  decodeSave,
  encodeSave,
  completeZone,
  travelCampaign,
  applyResolveCitadel,
  recruit,
  winResolveCitadelEncounter,
} from '../src/state.js';
import { getConversation, readTopic, chooseReply } from '../src/story.js';
import { getNormandyCommand, getCampaignDialogue, advanceCampaignDialogue } from '../src/continuation-dialogues.js';
import { EDEN_SUPPORT_OPTIONS } from '../src/eden-prologue.js';
import { hasNormandyCommand, normalizeCampaignProgress } from '../src/advance-progression.js';
import { renderGalaxyMap } from '../src/advance-travel-ui.js';
import { CHAPTERS } from '../src/game-data.js';

const aboard = () => {
  const s = beforeHandoff();
  assert.ok(completeZone(s, 'citadel'));
  assert.ok(travelCampaign(s, 'normandy').ok);
  return resume(s);
};
const model = (state, who, id) => getConversation(state, who)?.topics.find((t) => t.id === id);
const gains = (state) => [state.credits, state.xp, state.paragon, state.renegade];

test('DIA-ashley-apres-recrutement • three distinct first contacts survive the dig clue and save round trip', () => {
  const variants = { support: /ramener à bord/, comfort: /attendu avec moi/, report: /rapport en marchant/ };
  assert.deepEqual(
    EDEN_SUPPORT_OPTIONS.map((o) => o.replyId),
    Object.keys(variants),
  );
  for (const [id, expected] of Object.entries(variants)) {
    const first = beforeSupport(),
      initial = structuredClone(first);
    assert.equal(confirmEdenSupport(first, 'unknown').ok, false);
    assert.deepEqual(first, initial);
    const previous = gains(first);
    assert.ok(confirmEdenSupport(first, id).ok);
    const saved = structuredClone(first);
    assert.equal(confirmEdenSupport(first, id === 'support' ? 'comfort' : 'support').ok, false);
    assert.deepEqual(first, saved);
    assert.deepEqual(gains(first), previous);
    assert.deepEqual(first.lost, ['jenkins']);
    assert.deepEqual(first.party, ['shepard', 'kaidan', 'ashley']);
    assert.equal(getConversation(first, 'ashley'), null);
    const ship = afterBeacon(resume(first));
    assert.deepEqual(ship.campaignProgress.prologue, { digClue: true, supportTone: id });
    assert.match(model(ship, 'ashley', 'service').text, expected);
  }
});

test('Legacy saves keep a neutral response and cannot inject an absent, unknown or premature contact', () => {
  const state = afterBeacon();
  delete state.campaignProgress.prologue.supportTone;
  const old = resume(state);
  assert.match(model(old, 'ashley', 'service').text, /visages de mon unité/);
  delete old.campaignProgress.prologue;
  assert.match(model(resume(old), 'ashley', 'service').text, /visages de mon unité/);
  const first = JSON.parse(encodeSave(beforeSupport()));
  first.state.campaignProgress.prologue.supportTone = 'report';
  assert.equal(decodeSave(first), null);
  const data = JSON.parse(encodeSave(state));
  for (const value of [null, '', 'unknown', 1, ['comfort'], { tone: 'report' }]) {
    data.state.campaignProgress.prologue.supportTone = value;
    assert.equal(decodeSave(data), null);
  }
  let touched = false;
  Object.defineProperty(state.campaignProgress.prologue, 'supportTone', {
    enumerable: true,
    get() {
      touched = true;
      return 'report';
    },
  });
  assert.equal(normalizeCampaignProgress(state.campaignProgress, state), null);
  assert.equal(touched, false);
});

test('Gates respect the beacon, recruitment, departure from the Normandy, losses and the ME1 campaign', () => {
  const fresh = newGame();
  assert.equal(model(fresh, 'chakwas', 'vision'), undefined);
  assert.equal(getConversation(fresh, 'ashley'), null);
  const early = afterBeacon();
  assert.equal(getConversation(early, 'wrex'), null);
  assert.ok(model(early, 'chakwas', 'vision'));
  assert.equal(getConversation(beforeHandoff(early), 'chakwas'), null);
  const state = aboard();
  for (const id of ['ashley', 'wrex']) {
    const absent = structuredClone(state);
    absent.lost.push(id);
    assert.equal(getConversation(absent, id), null);
  }
  state.context = { mediaId: 'ME2', periodId: 'me2' };
  for (const id of ['chakwas', 'ashley', 'wrex']) assert.equal(getConversation(state, id), null);
});

const scenarios = [
  [
    'DIA-chakwas-etat-de-shepard',
    'chakwas',
    'vision',
    /infirmerie/,
    { images: /fragment/, silence: /examens/ },
    'protheans',
  ],
  ['DIA-ashley-apres-recrutement', 'ashley', 'service', /Eden Prime/, { remember: /familles/, space: /voix/ }],
  ['DIA-ashley-famille', 'ashley', 'famille', /sœurs/, { letters: /café/, uniform: /anniversaires/ }],
  ['DIA-wrex-genophage', 'wrex', 'genophage', /clans/, { clans: /mercenaire/, hope: /enfants/ }, 'krogan'],
];
for (const [criterion, who, id, opening, replies, codex] of scenarios) {
  test(criterion + ' • both branches are reachable, durable and cannot replace an earlier choice', () => {
    const source = aboard(),
      before = gains(source);
    for (const [answer, expected] of Object.entries(replies)) {
      const state = resume(source),
        key = who + ':' + id;
      assert.equal(chooseReply(state, who, id, answer).ok, false);
      const { ok, topic } = readTopic(state, who, id);
      assert.ok(ok);
      assert.match(topic.text, opening);
      assert.deepEqual(
        topic.choices.map((c) => c.id),
        Object.keys(replies),
      );
      if (codex) assert.ok(state.story.codex.includes(codex));
      const result = chooseReply(state, who, id, answer);
      assert.ok(result.ok);
      assert.match(result.response, expected);
      const reloaded = resume(state);
      assert.equal(reloaded.story.choices[key], answer);
      const other = Object.keys(replies).find((reply) => reply !== answer);
      assert.equal(chooseReply(reloaded, who, id, other).ok, false);
      assert.equal(reloaded.story.choices[key], answer);
      assert.ok(readTopic(reloaded, who, id).ok);
      assert.equal(reloaded.story.heard.filter((h) => h === key).length, 1);
      assert.deepEqual(gains(reloaded), before);
    }
  });
}

test('DIA-anderson-transmission • one final handoff, separate orders and actual departure, no double credit', () => {
  const hub = afterBeacon();
  assert.equal(getNormandyCommand(hub), null);
  assert.match(renderGalaxyMap(hub, 'feros', String), /data-normandy-command="anderson"/);
  assert.equal(travelCampaign(hub, 'feros').ok, false);
  const state = beforeHandoff(hub),
    before = structuredClone(state);
  assert.ok(getCampaignDialogue(state, 'investiture', 'ready').ok);
  assert.equal(advanceCampaignDialogue(state, 'investiture', 'ready', 'unknown').ok, false);
  const action = advanceCampaignDialogue(state, 'investiture', 'ready', 'finish');
  assert.deepEqual(action, { ok: true, effect: 'complete-citadel' });
  assert.deepEqual(state, before);
  assert.equal(hasNormandyCommand(state), false);
  const [credits, xp] = gains(state);
  assert.ok(completeZone(state, 'citadel'));
  assert.equal(hasNormandyCommand(state), true);
  assert.equal(getNormandyCommand(state), null);
  assert.equal(advanceCampaignDialogue(state, 'investiture', 'ready', 'finish').ok, false);
  assert.equal(completeZone(state, 'citadel'), false);
  assert.equal(state.credits, credits + 180);
  assert.equal(state.xp, xp + CHAPTERS.citadel.reward);
  assert.ok(travelCampaign(state, 'normandy').ok);
  const captain = resume(state);
  assert.match(renderGalaxyMap(captain, 'feros', String), /data-normandy-command="shepard"/);
  assert.deepEqual(
    getNormandyCommand(captain).routes.map((r) => r.id),
    ['therum', 'feros', 'noveria'],
  );
  assert.equal(captain.campaignProgress.commandDestination, null);
  assert.ok(travelCampaign(captain, 'feros').ok);
  assert.equal(getNormandyCommand(captain), null);
  assert.equal(resume(captain).campaignProgress.commandDestination, 'feros');
});
test('Command post restores old saves and rechecks identity, place, nomination and investigation status', () => {
  const raw = JSON.parse(encodeSave(aboard()));
  delete raw.state.campaignProgress;
  const state = decodeSave(raw);
  assert.ok(getNormandyCommand(state));
  for (const mutate of [
    (s) => {
      s.flags.spectre = false;
    },
    (s) => {
      s.flags.briefed = false;
    },
    (s) => {
      s.zone = 'citadel';
    },
    (s) => {
      s.context = { mediaId: 'ME2', periodId: 'me2' };
    },
    (s) => {
      s.completed = ['eden-prime'];
    },
    (s) => {
      s.recruited = [];
    },
  ]) {
    const invalid = structuredClone(state);
    mutate(invalid);
    assert.equal(getNormandyCommand(invalid), null);
  }
  for (const [route, remaining] of [
    ['therum', 2],
    ['feros', 1],
    ['noveria', 0],
  ]) {
    state.completed.push(route);
    const orders = getNormandyCommand(state);
    assert.equal(orders.routes.filter((r) => !r.done).length, remaining);
    assert.match(orders.routes.find((r) => r.id === route).label, /Revenir sur place/);
  }
});

test('DIA-anderson-transmission • current investigation route requires proof, then confirmation, on all three destinations', () => {
  const h = afterBeacon();
  assert.ok(travelCampaign(h, 'citadel').ok);
  const act = (id, choice) => assert.ok(applyResolveCitadel(h, id, choice).ok);
  const clear = (id) => assert.ok(winResolveCitadelEncounter(h, 'resolve-citadel:' + id + '-battle').ok);
  act('hearing', 'report');
  assert.ok(recruit(h, 'wrex'));
  clear('clinic');
  act('michel', 'testimony');
  clear('fist');
  act('fist', 'spare');
  clear('ambush');
  assert.equal(getCampaignDialogue(h, 'investiture').ok, false);
  assert.equal(completeZone(h, 'citadel'), false);
  act('tali-proof', 'receive');
  assert.ok(h.resolveCitadel.proof);
  assert.ok(getCampaignDialogue(h, 'investiture').ok);
  assert.equal(hasNormandyCommand(h), false);
  assert.ok(completeZone(h, 'citadel'));
  assert.ok(travelCampaign(h, 'normandy').ok);
  for (const { id } of getNormandyCommand(h).routes) {
    const campaign = resume(h);
    assert.ok(travelCampaign(campaign, id).ok);
    assert.equal(resume(campaign).campaignProgress.commandDestination, id);
  }
});

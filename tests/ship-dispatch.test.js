import test from 'node:test';
import assert from 'node:assert/strict';
import { dispatchFixture, finishForDispatch } from './helpers/ship-dispatch.js';
import { decodeSave, encodeSave, travelCampaign, newGame, recruit, setSquad } from '../src/state.js';
import { getConversation } from '../src/story.js';
import { createExplorationBanterController, BANTER_COOLDOWN } from '../src/continuation-banter.js';
import {
  getShipDispatch,
  createShipDispatch,
  normalizeShipDispatch,
  takeLiftBulletin,
  answerShipDispatch,
} from '../src/ship-dispatch.js';
import { openShipDispatch, renderShipDispatch } from '../src/ship-dispatch-ui.js';

const restore = (state) => decodeSave(encodeSave(state));
const talk = (state, id, topic) => getConversation(state, id)?.topics.find((t) => t.id === topic)?.text;
const noReceipts = ({ shipDispatch, ...other }) => other;
const invalid = (state, receipt) => {
  const snapshot = JSON.parse(encodeSave(state));
  snapshot.state.shipDispatch = receipt;
  assert.equal(decodeSave(snapshot), null);
};

for (const survivor of ['ashley', 'kaidan']) {
  test('DIA-apres-virmire · les deux hommages préservent la perte et les réactions de ' + survivor, () => {
    const missing = survivor === 'ashley' ? 'kaidan' : 'ashley';
    for (const reply of ['letter', 'together']) {
      const state = dispatchFixture({ survivor });
      const before = structuredClone(state);
      const memorial = getShipDispatch(state).memorial;
      assert.equal(memorial.portrait, survivor);
      assert.equal(memorial.catalogId, 'DIA-apres-virmire');
      assert.doesNotMatch(memorial.prompt, new RegExp(missing, 'i'));
      assert.equal(getConversation(state, missing), null);
      assert.ok(renderShipDispatch(state).includes('0/2'));
      assert.deepEqual(state, before);
      assert.ok(answerShipDispatch(state, 'virmire', 'memorial', reply));
      assert.deepEqual(noReceipts(state), noReceipts(before));
      const restored = restore(state);
      assert.deepEqual(restored, state);
      const read = getShipDispatch(restored).memorial;
      assert.equal(read.reply, reply);
      assert.doesNotMatch(read.response, new RegExp(missing, 'i'));
      assert.equal(read.portrait, survivor);
      assert.equal(getConversation(restored, missing), null);
      assert.match(talk(restored, survivor, 'virmire-return'), reply === 'letter' ? /lettre/ : /Au mess/);
      assert.match(talk(restored, 'chakwas', 'virmire-loss'), reply === 'letter' ? /écrire/ : /ensemble/);
      for (const retry of [reply, 'letter', 'together'])
        assert.equal(answerShipDispatch(restored, 'virmire', 'memorial', retry), false);
      assert.deepEqual(restored, state);
    }
  });
}

test('Les interventions restent à bord, après la perte et avant Ilos, sans commande déportée dans les Chroniques', () => {
  const late = dispatchFixture({ pending: null });
  finishForDispatch(late, 'ilos');
  const away = dispatchFixture();
  assert.ok(travelCampaign(away, 'citadel').ok);
  const state = dispatchFixture();
  for (const check of [
    newGame(),
    dispatchFixture({ survivor: null }),
    late,
    away,
    { ...state, context: { mediaId: 'LIB', periodId: 'none' } },
    { ...state, mediaId: 'ME3' },
    { ...state, periodId: 'me2' },
    { ...state, party: ['shepard', 'kaidan'] },
    { ...state, lost: ['jenkins'] },
  ]) {
    const before = structuredClone(check);
    assert.equal(getShipDispatch(check), null);
    assert.equal(renderShipDispatch(check), '');
    assert.equal(answerShipDispatch(check, 'virmire', 'memorial', 'letter'), false);
    assert.equal(openShipDispatch(check, {}), false);
    assert.deepEqual(check, before);
  }
});

test('DIA-conseil-apres-virmire · chaque enquête absente est demandée avant tout complément de rapport', () => {
  for (const [pending, word, outcome] of [
    ['therum', 'Thérum', undefined],
    ['feros', 'Féros', 'save'],
    ['noveria', 'Novéria', 'release'],
  ]) {
    for (const request of ['support', 'objection']) {
      const state = dispatchFixture({ pending });
      const before = structuredClone(state);
      const model = getShipDispatch(state);
      assert.equal(model.council.catalogId, 'DIA-conseil-apres-virmire');
      assert.ok(!model.council.prompt.includes(word));
      assert.ok(answerShipDispatch(state, 'virmire', 'council', request));
      assert.ok(getShipDispatch(state).council.response.includes(word));
      assert.deepEqual(noReceipts(state), noReceipts(before));
      const update = restore(state);
      finishForDispatch(update, pending, outcome);
      const changed = getShipDispatch(update);
      assert.equal(changed.priorReport, true);
      assert.equal(changed.council.reply, null);
      assert.match(changed.council.prompt, /Thérum.*Féros.*Novéria/);
      assert.equal(answerShipDispatch(update, 'virmire', 'council', request), false);
      assert.ok(answerShipDispatch(update, pending, 'council', request));
      assert.match(getShipDispatch(update).council.response, /trois/);
      assert.equal(update.shipDispatch.reports.length, 2);
      assert.deepEqual(restore(update), update);
      assert.ok(renderShipDispatch(update).includes('1/2'));
    }
  }
});

test('DIA-conseil-apres-virmire · la déposition distingue les quatre décisions croisées de Féros et Novéria', () => {
  const prompts = new Set();
  for (const feros of ['save', 'force'])
    for (const noveria of ['release', 'destroy']) {
      const state = dispatchFixture({ pending: null, feros, noveria });
      const prompt = getShipDispatch(state).council.prompt;
      assert.match(prompt, feros === 'save' ? /civils épargnés/ : /en force/);
      assert.match(prompt, noveria === 'release' ? /épargnée/ : /morte/);
      prompts.add(prompt);
    }
  assert.equal(prompts.size, 4);
});

test('Une réponse différée, une annulation et la relecture ne réécrivent aucune décision', () => {
  const state = dispatchFixture();
  let screen,
    saves = 0,
    returned = 0;
  assert.ok(
    openShipDispatch(state, {
      speak: (speaker, text, choices, portrait, meta) => {
        screen = { speaker, text, choices, portrait, meta };
      },
      autosave: () => saves++,
      back: () => returned++,
    }),
  );
  const option = (key) => screen.choices.find((x) => x.replyId === key);
  const choose = (key) => option(key).run();
  const before = structuredClone(state);
  choose('council');
  choose('menu');
  assert.deepEqual(state, before);
  assert.equal(saves, 0);
  choose('memorial');
  const late = option('letter');
  choose('together');
  assert.equal(saves, 1);
  assert.equal(screen.meta.replyId, 'together');
  late.run();
  assert.equal(saves, 1);
  choose('memorial');
  assert.equal(option('letter'), undefined);
  choose('menu');
  choose('council');
  choose('support');
  assert.equal(saves, 2);
  choose('hang-up');
  assert.equal(screen.portrait, 'shepard');
  assert.match(screen.text, /sans renfort/);
  choose('exit');
  assert.equal(returned, 1);
  assert.deepEqual(noReceipts(state), noReceipts(before));
});

test('Historique ancien accepté vide, décisions anticipées, déguisées ou contradictoires refusées', () => {
  const state = dispatchFixture();
  const legacy = structuredClone(state);
  delete legacy.shipDispatch;
  assert.deepEqual(restore(legacy), state);
  const empty = createShipDispatch();
  const memorial = { survivor: 'ashley', reply: 'letter' };
  const current = { chapter: 'virmire', request: 'support' };
  for (const bad of [
    undefined,
    null,
    false,
    [],
    { ...empty, version: 2 },
    { ...empty, reward: 1 },
    { ...empty, memorial: { ...memorial, survivor: 'kaidan' } },
    { ...empty, memorial: { ...memorial, reply: ['letter'] } },
    { ...empty, memorial: { ...memorial, reply: 'constructor' } },
    { ...empty, reports: [current, current] },
    { ...empty, reports: [{ ...current, chapter: 'feros' }] },
    { ...empty, reports: [{ ...current, request: ['support'] }] },
    { ...empty, reports: [{ ...current, chapter: 'noveria' }] },
    { ...empty, bulletins: ['virmire', 'citadel'] },
    { ...empty, bulletins: ['citadel', 'citadel'] },
    { ...empty, bulletins: ['noveria'] },
  ])
    invalid(state, bad);
  const early = dispatchFixture({ survivor: null });
  invalid(early, { ...empty, memorial });
  invalid(early, { ...empty, reports: [current] });
  const raw = { ...empty, reports: [current], memorial };
  const safe = normalizeShipDispatch(raw, state);
  safe.reports[0].request = 'objection';
  safe.memorial.reply = 'together';
  assert.equal(current.request, 'support');
  assert.equal(memorial.reply, 'letter');
});

test('DIA-annonce-d-ascenseur · les six arrivées distinctes consultent seulement la dernière nouvelle, jamais deux fois', () => {
  const state = newGame();
  state.flags.briefed = true;
  const controller = createExplorationBanterController();
  const ids = [];
  for (const [zone, outcome] of [
    ['eden-prime'],
    ['citadel'],
    ['therum'],
    ['feros', 'save'],
    ['noveria', 'release'],
    ['virmire', 'save-ashley'],
  ]) {
    finishForDispatch(state, zone, outcome);
    assert.ok(travelCampaign(state, 'citadel').ok);
    controller.arrive(state, 'normandy');
    const before = structuredClone(state);
    for (const [dt, eligible] of [
      [0.02, false],
      [0, true],
      [99, true],
    ])
      assert.equal(controller.update(state, dt, { eligible }), null);
    assert.deepEqual(state, before);
    const event = controller.update(state, 0.02, { eligible: true });
    assert.equal(event.catalogId, 'DIA-annonce-d-ascenseur');
    assert.equal(event.id, 'lift:' + zone);
    ids.push(zone);
    assert.deepEqual(state.shipDispatch.bulletins, ids);
    assert.deepEqual(noReceipts(state), noReceipts(before));
    assert.equal(event.lines.length, 2);
    assert.equal(event.lines[0].speakerId, 'station');
    assert.ok(state.party.includes(event.lines[1].speakerId));
    assert.ok(!state.lost.includes(event.lines[1].speakerId));
    const restored = restore(state);
    assert.deepEqual(restored, state);
    assert.equal(takeLiftBulletin(restored, 'normandy'), null);
    assert.ok(travelCampaign(state, 'normandy').ok);
  }
});

test('DIA-annonce-d-ascenseur · la cabine passe avant le bavardage, avec un délai partagé sans superposition', () => {
  const state = dispatchFixture({ survivor: null });
  assert.ok(travelCampaign(state, 'citadel').ok);
  assert.ok(recruit(state, 'garrus'));
  assert.ok(travelCampaign(state, 'normandy').ok);
  assert.ok(setSquad(state, ['garrus', 'tali']));
  assert.ok(travelCampaign(state, 'citadel').ok);
  const scheduler = createExplorationBanterController();
  scheduler.arrive(state, 'normandy');
  assert.equal(scheduler.update(state, 0.02, { eligible: true }).id, 'lift:feros');
  for (let i = 1; i < BANTER_COOLDOWN; i++) assert.equal(scheduler.update(state, 1, { eligible: true }), null);
  assert.equal(scheduler.update(state, 1, { eligible: true }).id, 'banter:citadel-maintenance');
  scheduler.arrive(state, 'normandy');
  assert.equal(scheduler.update(state, 0.02, { eligible: true }), null);
});

test('DIA-annonce-d-ascenseur · aucune programmation pendant la reprise ou une arrivée étrangère, aucun équipier inventé en solo', () => {
  const state = dispatchFixture();
  assert.ok(travelCampaign(state, 'citadel').ok);
  const before = structuredClone(state);
  const scheduler = createExplorationBanterController();
  assert.equal(scheduler.update(state, 0.02, { eligible: true }), null);
  scheduler.arrive(state, 'therum');
  assert.equal(scheduler.update(state, 0.02, { eligible: true }), null);
  scheduler.arrive(state, 'normandy');
  assert.equal(scheduler.update(restore(state), 0.02, { eligible: true }), null);
  assert.equal(takeLiftBulletin({ ...state, mediaId: 'MEA' }, 'normandy'), null);
  assert.equal(takeLiftBulletin({ ...state, ending: true }, 'normandy'), null);
  assert.deepEqual(state, before);
  state.party = ['shepard'];
  assert.equal(takeLiftBulletin(state, 'normandy').lines[1].speakerId, 'shepard');
});

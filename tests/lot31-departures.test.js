import assert from 'node:assert/strict';
import test from 'node:test';
import { beforeVirmireDuel } from './helpers/lot31-departures.js';
import { dispatchFixture } from './helpers/ship-dispatch.js';
import {
  winEncounter,
  completeZone,
  travelCampaign,
  canTravelCampaign,
  encodeSave,
  decodeSave,
} from '../src/state.js';
import {
  answerDeparture,
  beginDeparture,
  createDepartures,
  departureModel,
  pendingDeparture,
  normalizeDepartures,
} from '../src/lot31-departures.js';
import { openDeparture, renderDepartureJournal, renderDepartureScene } from '../src/lot31-departures-ui.js';

function reload(state) {
  const result = decodeSave(encodeSave(state));
  assert.deepEqual(result, state);
  return result;
}
function otherFacts(state) {
  const snapshot = structuredClone(state);
  delete snapshot.departures;
  return snapshot;
}
function complete(s) {
  assert.ok(winEncounter(s, 'virmire:boss'));
  assert.ok(completeZone(s, 'virmire', s.resolveVirmire.rescue));
  return s;
}

for (const survivor of ['kaidan', 'ashley']) {
  test(
    'QST-extraction-de-virmire · ' +
      survivor +
      ' peut revenir des deux sites, sans récompense ni personnage dupliqué',
    () => {
      for (const volunteer of ['ashley', 'kaidan']) {
        const original = beforeVirmireDuel({ volunteer, survivor });
        assert.equal(beginDeparture(original, 'extraction'), false);
        assert.ok(winEncounter(original, 'virmire:boss'));
        assert.equal(beginDeparture(original, 'extraction'), false);
        assert.ok(completeZone(original, 'virmire', 'save-' + survivor));
        const lost = survivor === 'ashley' ? 'kaidan' : 'ashley';
        const facts = otherFacts(original);
        for (const method of ['ridge', 'coast'])
          for (const reaction of ['roll', 'care']) {
            let s = structuredClone(original);
            assert.ok(beginDeparture(s, 'extraction'));
            s = reload(s);
            const first = departureModel(s, 'extraction');
            assert.match(first.text, volunteer === survivor ? /la tour/ : /la plateforme/);
            assert.equal(first.portrait, 'joker');
            assert.ok(!first.text.toLowerCase().includes(lost));
            assert.equal(beginDeparture(s, 'extraction'), false);
            assert.equal(canTravelCampaign(s, 'normandy').ok, false);
            assert.equal(travelCampaign(s, 'normandy').ok, false);
            assert.ok(canTravelCampaign(s, 'virmire').ok);
            assert.ok(answerDeparture(s, 'extraction', 'method', method));
            s = reload(s);
            const second = departureModel(s, 'extraction');
            assert.match(second.text, method === 'coast' ? /côte/ : /crête/);
            assert.ok(renderDepartureScene({ departure: second }).includes('data-course="' + method + '"'));
            assert.equal(answerDeparture(s, 'extraction', 'method', method), false);
            assert.ok(answerDeparture(s, 'extraction', 'reaction', reaction));
            s = reload(s);
            assert.equal(pendingDeparture(s), null);
            assert.equal(departureModel(s, 'extraction').portrait, survivor);
            assert.equal(answerDeparture(s, 'extraction', 'reaction', reaction), false);
            assert.equal(beginDeparture(s, 'extraction'), false);
            assert.equal(completeZone(s, 'virmire', 'save-' + survivor), false);
            assert.deepEqual(otherFacts(s), facts);
            assert.equal(new Set(s.party).size, s.party.length);
            assert.ok(!s.party.includes(lost));
            assert.equal(s.lost.filter((id) => id === lost).length, 1);
            assert.ok(travelCampaign(s, 'normandy').ok);
            const restored = reload(s);
            assert.deepEqual(restored.party, original.party);
            assert.equal(restored.recruited.filter((id) => id === survivor).length, 1);
            assert.equal(departureModel(restored, 'extraction').portrait, survivor);
          }
      }
    },
  );
}

test('QST-blocus-de-la-citadelle · il faut les quatre rapports et le départ du Normandy, jamais une revisite', () => {
  for (const pending of ['therum', 'feros', 'noveria']) {
    const s = dispatchFixture({ pending });
    assert.equal(beginDeparture(s, 'blockade'), false);
    assert.equal(canTravelCampaign(s, 'ilos').ok, false);
  }
  const s = dispatchFixture({ pending: null });
  assert.ok(travelCampaign(s, 'citadel').ok);
  assert.equal(beginDeparture(s, 'blockade'), false);
  assert.ok(travelCampaign(s, 'normandy').ok);
  assert.ok(travelCampaign(s, 'ilos').ok);
  assert.ok(travelCampaign(s, 'normandy').ok);
  assert.equal(beginDeparture(s, 'blockade'), false);
  assert.deepEqual(reload(s).departures, createDepartures());
});

test('QST-blocus-de-la-citadelle · chaque méthode et réaction se conserve avant et après le départ', () => {
  const original = dispatchFixture({ pending: null });
  for (const method of ['port', 'office'])
    for (const reaction of ['signed', 'protect']) {
      let s = structuredClone(original);
      assert.ok(beginDeparture(s, 'blockade'));
      s = reload(s);
      assert.equal(canTravelCampaign(s, 'ilos').ok, false);
      assert.equal(travelCampaign(s, 'citadel').ok, false);
      assert.equal(answerDeparture(s, 'blockade', 'reaction', reaction), false);
      assert.ok(answerDeparture(s, 'blockade', 'method', method));
      s = reload(s);
      assert.equal(answerDeparture(s, 'blockade', 'method', method), false);
      assert.equal(canTravelCampaign(s, 'ilos').ok, false);
      assert.ok(answerDeparture(s, 'blockade', 'reaction', reaction));
      const journal = renderDepartureJournal(s);
      assert.match(journal, method === 'port' ? /Contrôle portuaire/ : /Bureau d’Udina/);
      assert.match(journal, reaction === 'signed' ? /Déclaration signée/ : /Personnel du quai protégé/);
      assert.deepEqual(otherFacts(s), otherFacts(original));
      s = reload(s);
      assert.equal(beginDeparture(s, 'blockade'), false);
      assert.ok(travelCampaign(s, 'ilos').ok);
      assert.deepEqual(reload(s).departures.blockade, { method, reaction });
      assert.equal(renderDepartureJournal(s), journal);
    }
});

test('CHC-anderson-et-le-depart · la scène, la déclaration d’Anderson et le retour de Joker distinguent les deux méthodes', () => {
  const exchanges = [];
  for (const method of ['port', 'office']) {
    const s = dispatchFixture({ pending: null });
    let screen,
      saves = 0,
      left = 0;
    const calls = [];
    const open = () =>
      openDeparture(s, {
        speak: (speaker, text, choices, portrait, context) => {
          screen = { speaker, text, choices, portrait, context, scene: renderDepartureScene(context) };
        },
        save: () => saves++,
        leave: () => left++,
        travel: (id) => calls.push(id),
      });
    const pick = (id) => screen.choices.find((c) => c.replyId === id).run;
    assert.equal(open(), false);
    assert.ok(beginDeparture(s, 'blockade') && open());
    const defer = pick('later');
    defer();
    assert.equal(left, 1);
    assert.deepEqual(s.departures, createDepartures());
    assert.ok(beginDeparture(s, 'blockade') && open());
    const choose = pick(method);
    choose();
    choose();
    defer();
    assert.equal(left, 1);
    assert.equal(saves, 2);
    assert.equal(screen.portrait, 'anderson');
    const line = screen.text,
      scene = screen.scene;
    assert.ok(scene.includes('data-course="' + method + '"'));
    assert.equal(scene.match(/data-course=/g).length, 1);
    assert.match(line, method === 'port' ? /chef de quart/ : /Udina/);
    assert.ok(open());
    assert.equal(screen.text, line);
    pick('signed')();
    assert.equal(screen.portrait, 'joker');
    assert.equal(saves, 3);
    assert.match(screen.text, method === 'port' ? /voie de service/ : /dérogation/);
    exchanges.push({ scene, line, answer: screen.text });
    pick('depart')();
    assert.deepEqual(calls, ['ilos']);
  }
  for (const key of ['scene', 'line', 'answer']) assert.notEqual(exchanges[0][key], exchanges[1][key]);
});

test('Anciens fichiers et parties à Virmire sans site connu ne reçoivent aucun choix implicite', () => {
  const old = dispatchFixture({ pending: null });
  delete old.departures;
  const s = decodeSave(encodeSave(old));
  assert.deepEqual(s.departures, createDepartures());
  assert.equal(renderDepartureJournal(s), '');
  assert.ok(travelCampaign(s, 'virmire').ok);
  assert.ok(beginDeparture(s, 'extraction'));
  assert.match(departureModel(s, 'extraction').text, /zone de rendez-vous/);
  assert.ok(reload(s));
});

test('Les sauvegardes refusent ordres impossibles, choix importés avant Saren et méthodes d’une autre opération', () => {
  const fresh = beforeVirmireDuel();
  const s = complete(structuredClone(fresh));
  const valid = { method: 'coast', reaction: 'roll' };
  const opened = { method: null, reaction: null };
  const base = createDepartures();
  const forged = [
    null,
    {},
    false,
    [],
    { ...base, version: 2 },
    { ...base, xp: 1000 },
    { ...base, extraction: { ...valid, survivor: 'kaidan' } },
    { ...base, extraction: { method: 'port', reaction: null } },
    { ...base, extraction: { method: ['coast'], reaction: 'roll' } },
    { ...base, extraction: { method: null, reaction: 'roll' } },
    { ...base, extraction: { method: 'coast', reaction: 'signed' } },
    { ...base, extraction: { method: 'constructor', reaction: null } },
    { ...base, blockade: opened },
    { ...base, extraction: opened, blockade: { method: 'office', reaction: 'signed' } },
  ];
  for (const departures of forged) assert.equal(decodeSave(encodeSave({ ...s, departures })), null);
  assert.equal(decodeSave(encodeSave({ ...fresh, departures: { ...base, extraction: valid } })), null);
  for (const extra of [
    { mediaId: 'MEA' },
    { periodId: 'me2' },
    { context: { mediaId: 'ME1', periodId: 'me1', galaxy: 'andromeda' } },
    { party: ['shepard', 'shepard'] },
    { party: ['shepard', 'kaidan'] },
  ]) {
    assert.equal(beginDeparture({ ...s, ...extra }, 'extraction'), false);
  }
  assert.equal(beginDeparture(s, 'constructor'), false);
  assert.ok(beginDeparture(s, 'extraction'));
  const untouched = structuredClone(s);
  for (const key of ['blockade', '__proto__', ['extraction']])
    assert.equal(answerDeparture(s, key, 'method', 'coast'), false);
  assert.equal(answerDeparture(s, 'extraction', 'method', ['coast']), false);
  assert.deepEqual(s, untouched);
  const copy = normalizeDepartures(s.departures, s);
  copy.extraction.method = 'ridge';
  assert.deepEqual(s, untouched);
});

test('La lecture des procédures ignore les accesseurs et interdit tout cumul avec une conversation en pause', () => {
  const s = complete(beforeVirmireDuel());
  assert.ok(beginDeparture(s, 'extraction'));
  let called = false;
  const fake = structuredClone(s.departures);
  Object.defineProperty(fake.extraction, 'method', {
    enumerable: true,
    get() {
      called = true;
      return 'coast';
    },
  });
  assert.equal(normalizeDepartures(fake, s), null);
  assert.equal(called, false);
  assert.equal(normalizeDepartures(s.departures, { ...s, dialogueResume: {} }), null);
  assert.equal(normalizeDepartures(s.departures, { ...s, zone: 'normandy' }), null);
});

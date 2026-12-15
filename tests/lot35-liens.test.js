import test from 'node:test';
import assert from 'node:assert/strict';
import {
  changeCompanionBond, changeCompanionNote, getCompanionBond, normalizeCompanionBonds,
} from '../src/companion-relations.js';
import {
  handleCompanionBond, renderBondShortcuts, renderCompanionRelations, renderNarrativeSummary,
} from '../src/completion-narrative-ui.js';
import { createCustomizationDraft, commitCustomization } from '../src/customization.js';
import { RESOLVE_VIRMIRE_POIS } from '../src/resolve-virmire.js';
import {
  newGame, confirmCampaignBriefing, travelCampaign, winEncounter, completeZone, recruit, zoneEncounters,
  applyResolveVirmireInteraction, decodeSave, encodeSave,
} from '../src/state.js';
import { readTopic } from '../src/story.js';

const editable = { editable: true };
const view = (s, id) => getCompanionBond(s, id, editable);
const choices = (s, id) => view(s, id)?.actions.map(action => action.id) ?? [];
const roundTrip = s => {
  const copy = decodeSave(encodeSave(s));
  assert.deepEqual(copy, s);
  return copy;
};
function act(s, id, action) {
  const result = changeCompanionBond(s, id, action);
  assert.ok(result.ok, result.reason || id + ' ' + action);
  assert.equal(result.response, view(s, id).history.at(-1).response);
}
function refuse(s, id, action) {
  const copy = structuredClone(s);
  assert.equal(changeCompanionBond(s, id, action).ok, false);
  assert.deepEqual(s, copy);
}
function finish(s, zone, choice) {
  assert.ok(travelCampaign(s, zone).ok);
  if (zone === 'citadel') assert.ok(recruit(s, 'tali'));
  for (const id of zoneEncounters(zone)) assert.ok(winEncounter(s, id));
  assert.ok(completeZone(s, zone, choice));
  assert.ok(travelCampaign(s, 'normandy').ok);
}
function friend(s, id, topic) {
  assert.ok(readTopic(s, id, topic).ok);
  act(s, id, 'befriend');
}
function board(appearance = 'female', afterTherum = true) {
  const s = newGame({ appearance });
  friend(s, 'kaidan', 'implants');
  assert.ok(confirmCampaignBriefing(s).ok);
  finish(s, 'eden-prime');
  friend(s, 'ashley', 'famille');
  finish(s, 'citadel');
  assert.equal(view(s, 'liara'), null);
  finish(s, 'therum');
  friend(s, 'liara', 'archaeology');
  if (afterTherum) finish(s, 'noveria', 'release');
  return s;
}
function changeProfile(s, appearance) {
  const draft = createCustomizationDraft(s);
  draft.appearance = appearance;
  assert.ok(commitCustomization(s, draft).ok);
}

for (const [profile, human, excluded] of [['male', 'ashley', 'kaidan'], ['female', 'kaidan', 'ashley']]) {
  test(human + ' · Thérum et une nouvelle mission ouvrent la déclaration de Liara, les notes restent privées', () => {
    const s = board(profile, false);
    for (const action of ['friendship', 'romantic-interest']) assert.ok(changeCompanionNote(s, 'liara', action).ok);
    act(s, human, 'invite');
    refuse(s, 'liara', 'confide');
    assert.ok(readTopic(s, 'liara', 'archaeology').ok);
    refuse(s, 'liara', 'confide');
    finish(s, 'noveria', 'destroy');
    assert.deepEqual(choices(s, 'liara'), ['confide', 'stay-friends']);
    assert.deepEqual(choices(s, human), ['accept', 'decline']);
    assert.deepEqual(choices(s, excluded), ['stay-friends']);
    refuse(s, excluded, 'confide');
    refuse(s, 'liara', 'invite');
    assert.match(renderBondShortcuts(s, editable), /Déclaration possible/);
    const before = structuredClone(s);
    act(s, 'liara', 'confide');
    assert.deepEqual(s, { ...before, companionBonds: s.companionBonds });
    assert.equal(s.companionBonds.events.at(-1).profile, profile);
    assert.equal(s.companionBonds.events.at(-1).other, human);
    assert.equal(view(s, 'liara').stage, 'interested');
    assert.equal(view(s, human).stage, 'invited');
    assert.match(renderNarrativeSummary(s), /Deux déclarations/);
    assert.doesNotMatch(renderNarrativeSummary(s), /Note privée|Intérêt romantique/);
    assert.doesNotMatch(renderCompanionRelations(s), /data-bond-action/);
  });

  for (const [first, second] of [[human, 'liara'], ['liara', human]]) {
    test(first + ' puis ' + second + ' · décider depuis chaque dossier, conserver une ou aucune invitation', () => {
      const setup = board(profile);
      act(setup, first, 'invite');
      act(setup, second, 'confide');
      const pending = roundTrip(setup);
      for (const [id, other] of [[first, second], [second, first]]) {
        assert.deepEqual(choices(pending, id), ['choose', 'yield', 'neither']);
        for (const action of ['accept', 'decline', 'invite', 'end', 'confide', 'stay-friends']) refuse(pending, id, action);
        assert.deepEqual(choices(pending, excluded), ['stay-friends']);
        for (const [choice, mirror] of [['choose', 'yield'], ['yield', 'choose'], ['neither', 'neither']]) {
          const s = structuredClone(pending);
          act(s, id, choice);
          const saved = roundTrip(s);
          assert.equal(saved.companionBonds.events.length, pending.companionBonds.events.length + 1);
          assert.equal(view(saved, other).history.at(-1).id, mirror);
          assert.notEqual(view(saved, id).history.at(-1).response, view(saved, other).history.at(-1).response);
          const chosen = choice === 'neither' ? null : choice === 'choose' ? id : other;
          for (const member of [id, other]) {
            const invited = member === chosen;
            assert.equal(view(saved, member).stage, invited ? 'invited' : 'platonic');
            assert.deepEqual(choices(saved, member), invited ? ['accept', 'decline'] : []);
            refuse(saved, member, 'neither');
            if (!invited) refuse(saved, member, 'accept');
          }
          if (chosen) {
            act(saved, chosen, 'decline');
            assert.equal(view(roundTrip(saved), chosen).stage, 'platonic');
            act(s, chosen, 'accept');
            assert.equal(view(roundTrip(s), chosen).stage, 'partners');
            act(s, chosen, 'end');
            assert.equal(view(roundTrip(s), chosen).stage, 'ended');
          }
        }
      }
    });
  }

  test(human + ' · une affectation suspend l’échange, un décès le clôt et ne décide jamais pour Liara', () => {
    for (const [first, second] of [[human, 'liara'], ['liara', human]]) {
      const s = board(profile);
      act(s, first, 'invite');
      act(s, second, 'confide');
      const away = structuredClone(s);
      assert.ok(travelCampaign(away, 'virmire').ok);
      const { x, z } = RESOLVE_VIRMIRE_POIS.briefing;
      away.position = { x, z };
      assert.ok(applyResolveVirmireInteraction(away, 'resolve:virmire:briefing', 'send-' + human).ok);
      assert.equal(view(roundTrip(away), human).status, 'away');
      for (const id of [first, second]) {
        assert.deepEqual(choices(away, id), []);
        refuse(away, id, 'choose');
      }
      const alive = structuredClone(s);
      finish(alive, 'virmire', 'save-' + human);
      assert.deepEqual(choices(roundTrip(alive), human), ['choose', 'yield', 'neither']);
      const history = view(s, human).history;
      finish(s, 'virmire', 'save-' + excluded);
      assert.equal(view(roundTrip(s), human).status, 'lost');
      assert.deepEqual(view(s, human).history, history);
      assert.deepEqual(choices(s, human), []);
      assert.deepEqual(choices(s, 'liara'), ['accept', 'decline']);
      assert.match(view(s, 'liara').reason, /tête à tête/);
      assert.doesNotMatch(renderCompanionRelations(s, editable), /data-bond-other=/);
      refuse(s, 'liara', 'choose');
      act(s, 'liara', 'decline');
      assert.equal(view(roundTrip(s), 'liara').stage, 'platonic');
    }
  });

  test(human + ' · l’atelier ne crée pas une deuxième route humaine et préserve les deux déclarations reçues', () => {
    const s = board(profile);
    act(s, human, 'invite');
    const otherProfile = profile === 'male' ? 'female' : 'male';
    changeProfile(s, otherProfile);
    refuse(s, excluded, 'confide');
    refuse(s, 'liara', 'confide');
    changeProfile(s, profile);
    act(s, 'liara', 'confide');
    changeProfile(s, otherProfile);
    refuse(s, excluded, 'confide');
    act(s, 'liara', 'yield');
    act(s, human, 'accept');
    assert.equal(view(roundTrip(s), human).eligible, true);
    refuse(s, excluded, 'invite');
  });
}

test('l’import rejette les seconds interlocuteurs fictifs, les engagements prématurés et les conflits après un décès', () => {
  const s = board();
  act(s, 'kaidan', 'invite');
  act(s, 'liara', 'confide');
  act(s, 'liara', 'yield');
  finish(s, 'virmire', 'save-ashley');
  roundTrip(s);
  const after = s.completed.length;
  for (const mutate of [
    e => { e.at(-1).other = 'liara'; }, e => { e.at(-2).other = 'ashley'; },
    e => { delete e.at(-2).profile; }, e => { e.at(-2).profile = 'male'; },
    e => { e.at(-1).profile = 'female'; }, e => { delete e.at(-1).other; },
    e => { e.at(-1).after = after; }, e => { e.at(-2).after = e.at(-1).after = after; },
    e => e.splice(-2, 1), e => e.splice(-3, 1), e => e.push(e.at(-1)),
    e => e.splice(-1, 1, { companion: 'kaidan', action: 'accept', after: after - 1 }),
    e => e.splice(-1, 1, { companion: 'liara', action: 'decline', after: after - 1 }),
  ]) {
    const packet = JSON.parse(encodeSave(s));
    mutate(packet.state.companionBonds.events);
    assert.equal(decodeSave(packet), null, String(mutate));
  }
  const poisoned = structuredClone(s.companionBonds);
  let accessed = false;
  Object.defineProperty(poisoned.events.at(-1), 'other', { get() { accessed = true; } });
  assert.equal(normalizeCompanionBonds(poisoned, s), null);
  assert.equal(accessed, false);
});

test('retour, double validation et indisponibilité entre deux répliques ne modifient pas le choix', () => {
  const s = board();
  act(s, 'kaidan', 'invite');
  act(s, 'liara', 'confide');
  function open(state) {
    const log = { speeches: [], saves: 0, errors: [] };
    handleCompanionBond(state, {
      dataset: { do: 'companion-bond', id: 'liara', bondAction: 'choose', bondOther: 'kaidan' },
      ownerDocument: { querySelector: () => null, getElementById: () => null },
    }, {
      speak: (name, text, choices) => log.speeches.push({ name, text, choices }),
      autosave: () => ++log.saves, openScreen: () => {}, toast: error => log.errors.push(error),
    });
    return log;
  }
  const before = structuredClone(s);
  const cancel = open(s);
  const [back, confirm] = cancel.speeches[0].choices;
  assert.ok(back.conversationBack);
  back.run();
  confirm.run();
  assert.equal(cancel.saves, 0);
  assert.deepEqual(s, before);
  const stale = open(before);
  finish(before, 'virmire', 'save-ashley');
  stale.speeches[0].choices[1].run();
  assert.equal(stale.errors.length, 1);
  assert.equal(stale.speeches.length, 1);
  assert.equal(stale.saves, 0);
  const live = open(s);
  live.speeches[0].choices[1].run();
  live.speeches[0].choices[1].run();
  assert.equal(live.saves, 1);
  assert.equal(live.speeches.length, 2);
  finish(s, 'virmire', 'save-ashley');
  live.speeches[1].choices[0].run();
  assert.equal(live.speeches.length, 2);
  assert.equal(view(roundTrip(s), 'liara').stage, 'invited');
});

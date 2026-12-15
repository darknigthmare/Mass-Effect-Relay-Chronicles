import test from 'node:test';
import assert from 'node:assert/strict';
import { changeCompanionBond, changeCompanionNote } from '../src/companion-relations.js';
import {
  handleCompanionBond, renderBondShortcuts, renderCompanionRelations, renderNarrativeSummary,
} from '../src/completion-narrative-ui.js';
import { readTopic } from '../src/story.js';
import {
  completeZone, confirmCampaignBriefing, newGame, recruit, travelCampaign, winEncounter, zoneEncounters,
} from '../src/state.js';

const editable = { editable: true };
function conversation() {
  const state = newGame({ appearance: 'female' });
  assert.ok(readTopic(state, 'kaidan', 'implants').ok);
  return state;
}
function open(state, action = 'befriend', storageWorks = true) {
  const events = { saves: 0, speeches: [], screens: [], notices: [] };
  const button = {
    dataset: { do: 'companion-bond', id: 'kaidan', bondAction: action },
    ownerDocument: { querySelector: () => null, getElementById: () => null },
  };
  handleCompanionBond(state, button, {
    speak(speaker, text, choices, portrait, context) {
      events.speeches.push({ speaker, text, choices, portrait, context });
    },
    openScreen: name => events.screens.push(name),
    autosave() { events.saves++; return storageWorks; },
    toast: (message, error) => events.notices.push({ message, error }),
  });
  return events;
}

test('le répertoire ouvre les dossiers des équipiers recrutés et propose un sujet avant une amitié', () => {
  const state = newGame();
  const before = structuredClone(state);
  const directory = renderBondShortcuts(state, editable);
  assert.match(directory, /id="bond-link-kaidan" aria-controls="bond-kaidan"/);
  assert.doesNotMatch(directory, /jenkins|ashley|liara|tali|garrus|wrex/);
  const cards = renderCompanionRelations(state, { ...editable, portraitStyle: () => '" onload="forged' });
  assert.match(cards, /id="bond-kaidan"/);
  assert.match(cards, /data-bond-target="talk"/);
  assert.doesNotMatch(cards, /data-bond-action|data-do="companion-note"| onload="/);
  assert.doesNotMatch(renderCompanionRelations(state), /data-bond-target="talk"/);
  assert.deepEqual(state, before);
});

test('la note privée est séparée du lien et du compte rendu de mission', () => {
  const state = conversation();
  for (const note of ['friendship', 'romantic-interest']) assert.ok(changeCompanionNote(state, 'kaidan', note).ok);
  assert.doesNotMatch(renderNarrativeSummary(state), /data-bond-report|Intérêt romantique/);
  assert.match(renderBondShortcuts(state, editable), /Amitié à proposer/);
  assert.match(renderCompanionRelations(state, editable), /data-bond-stage="none"/);
  assert.ok(changeCompanionBond(state, 'kaidan', 'befriend').ok);
  const before = structuredClone(state);
  assert.match(renderCompanionRelations(state), /Note privée · Intérêt romantique de Shepard/);
  assert.match(renderNarrativeSummary(state), /data-bond-report="kaidan".*Amitié partagée/);
  assert.doesNotMatch(renderNarrativeSummary(state), /Intérêt romantique|Note privée/);
  assert.deepEqual(state, before);
});

test('la proposition sélectionne le retour en premier et une ancienne confirmation ne peut pas annuler ce retour', () => {
  const state = conversation();
  const before = structuredClone(state);
  const events = open(state);
  const [prompt] = events.speeches;
  assert.equal(prompt.portrait, 'shepard');
  assert.equal(prompt.context.topicId, 'bond-befriend');
  const [back, confirm] = prompt.choices;
  assert.ok(back.conversationBack && back.blockedExit);
  assert.equal(confirm.replyId, 'befriend');
  back.run();
  confirm.run();
  assert.deepEqual(events.screens, ['squad']);
  assert.equal(events.saves, 0);
  assert.equal(events.speeches.length, 1);
  assert.deepEqual(state, before);
});

test('une confirmation produit une seule réponse et un seul enregistrement, même si le stockage échoue', () => {
  const state = conversation();
  const events = open(state, 'befriend', false);
  const confirm = events.speeches[0].choices[1].run;
  confirm();
  confirm();
  assert.equal(events.speeches.length, 2);
  assert.equal(events.saves, 1);
  assert.equal(events.notices[0].error, true);
  assert.match(events.notices[0].message, /sauvegarde locale a échoué/);
  const answer = events.speeches[1];
  assert.equal(answer.portrait, 'kaidan');
  assert.equal(answer.context.replyId, 'befriend');
  assert.ok(answer.choices[0].conversationEnd && answer.choices[0].blockedExit);
  answer.choices[0].run();
  assert.deepEqual(events.screens, ['squad']);
  assert.ok(renderCompanionRelations(state).includes(answer.text));
  assert.equal(state.companionBonds.events.length, 1);
});

test('une proposition devenue indisponible ne se valide pas et ne déclenche aucune sauvegarde', () => {
  const state = conversation();
  const events = open(state);
  assert.ok(confirmCampaignBriefing(state).ok);
  assert.ok(travelCampaign(state, 'eden-prime').ok);
  const before = structuredClone(state);
  events.speeches[0].choices[1].run();
  assert.equal(events.saves, 0);
  assert.equal(events.speeches.length, 1);
  assert.equal(events.notices[0].error, true);
  assert.deepEqual(events.screens, ['squad']);
  assert.deepEqual(state, before);
  const stale = open(state);
  assert.equal(stale.speeches.length, 0);
  assert.equal(stale.notices[0].error, true);
});

test('une invitation peut être refusée explicitement, le dossier et le journal conservent l’amitié', () => {
  const state = conversation();
  assert.ok(changeCompanionBond(state, 'kaidan', 'befriend').ok);
  assert.ok(confirmCampaignBriefing(state).ok);
  for (const zone of ['eden-prime', 'citadel', 'therum']) {
    assert.ok(travelCampaign(state, zone).ok);
    if (zone === 'citadel') assert.ok(recruit(state, 'tali'));
    for (const encounter of zoneEncounters(zone)) assert.ok(winEncounter(state, encounter));
    assert.ok(completeZone(state, zone));
  }
  assert.ok(travelCampaign(state, 'normandy').ok);
  assert.match(renderBondShortcuts(state, editable), /Invitation possible/);
  assert.match(open(state, 'stay-friends').speeches[0].choices[1].consequence, /fin de la campagne/);
  open(state, 'invite').speeches[0].choices[1].run();
  assert.match(renderBondShortcuts(state, editable), /Réponse attendue/);
  const invitation = renderCompanionRelations(state, editable);
  for (const id of ['accept', 'decline']) assert.ok(invitation.includes('data-bond-action="' + id + '"'));
  const alternate = structuredClone(state);
  open(alternate, 'accept').speeches[0].choices[1].run();
  assert.match(open(alternate, 'end').speeches[0].choices[1].consequence, /définitive/);
  const decline = open(state, 'decline').speeches[0].choices[1];
  assert.match(decline.consequence, /fin de la campagne/);
  decline.run();
  const cards = renderCompanionRelations(state, editable);
  assert.match(cards, /data-bond-stage="platonic"/);
  assert.match(cards, /Échanges précédents \(2\)/);
  assert.match(renderNarrativeSummary(state), /Amitié confirmée/);
  assert.doesNotMatch(cards, /data-bond-action="accept"|En couple/);
});

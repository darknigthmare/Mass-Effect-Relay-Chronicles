import assert from 'node:assert/strict';
import test from 'node:test';
import {
  decisionFixtures,
  finalDecision,
  other,
  position,
  returnAboard,
  scenarios,
  signal,
} from './helpers/lot35-decisions.js';
import {
  applyResolveVirmireInteraction,
  availableCrew,
  completeZone,
  decodeSave,
  encodeSave,
  newGame,
} from '../src/state.js';
import { getLevelLayout, isLevelGround } from '../src/level-layout-data.js';
import { findLevelPath } from '../src/world-navigation.js';
import { getResolveVirmireInteraction, listResolveVirmirePOIs } from '../src/resolve-virmire.js';
import { chooseHumanRepresentative } from '../src/resolve-endgame.js';
import { changeCompanionBond, getCompanionBond } from '../src/companion-relations.js';
import { getConversation, readTopic } from '../src/story.js';
import { getNarrativeConsequences } from '../src/completion-narrative.js';
import { decisionReport, renderDecisionReport, missionLogText } from '../src/decision-report.js';
import { createCampaignExport, decodeCampaignExport } from '../src/completion-persistence-campaign.js';

const siteId = (site) => 'resolve:virmire:' + site;
for (const s of scenarios) {
  const { volunteer, site, order, nominee } = s;
  const rescued = site === 'aa-tower' ? volunteer : other(volunteer),
    lost = other(rescued);
  test(`Virmire · STG ${volunteer}, sauvetage ${rescued}, ${order} et ${nominee}`, () => {
    const { crisis } = decisionFixtures(s);
    const layout = getLevelLayout('virmire');
    const posts = listResolveVirmirePOIs(crisis).filter((p) => p.bodyKey);
    assert.equal(posts.length, 2);
    for (const post of posts) {
      const expected = post.id === siteId('aa-tower') ? volunteer : other(volunteer);
      assert.equal(post.bodyKey, expected);
      assert.equal(isLevelGround(layout, post.actorPosition.x, post.actorPosition.z), true);
      for (const start of [layout.spawn, ...posts.filter((p) => p !== post)]) {
        const path = findLevelPath({
          bounds: layout.bounds,
          start,
          destination: post,
          isWalkable: (x, z) => isLevelGround(layout, x, z),
        });
        assert.ok(path?.length);
      }
      const m = getResolveVirmireInteraction(crisis, post.id);
      assert.deepEqual(
        m.choices.map((c) => c.id),
        ['save-' + expected, 'defer'],
      );
      assert.equal(m.portrait, expected);
      crisis.position = position(post);
      const frozen = structuredClone(crisis);
      assert.equal(applyResolveVirmireInteraction(crisis, post.id, 'save-' + other(expected)).ok, false);
      assert.equal(
        applyResolveVirmireInteraction(crisis, posts.find((p) => p !== post).id, 'save-' + other(expected)).ok,
        false,
      );
      assert.equal(applyResolveVirmireInteraction(crisis, post.id, 'defer').ok, true);
      assert.deepEqual(crisis, frozen);
    }
    assert.equal(decisionReport(crisis).virmire.orderedSite, null);
    assert.doesNotMatch(renderDecisionReport(crisis), /en mémoire|Shepard pleure/);
    signal(crisis, site, 'save-' + rescued);
    const ordered = decodeSave(encodeSave(crisis));
    const pending = decisionReport(ordered).virmire;
    assert.equal(pending.orderedSite, site === 'aa-tower' ? 'aa-tower' : 'bomb');
    assert.equal(pending.returned, null);
    assert.equal(pending.fallen, null);
    assert.equal(pending.partner, null);
    assert.equal(listResolveVirmirePOIs(ordered).length, 0);
    assert.equal(applyResolveVirmireInteraction(ordered, siteId(site), 'save-' + rescued).ok, false);
    const crew = returnAboard(ordered);
    assert.ok(availableCrew(crew).includes(rescued));
    assert.ok(!availableCrew(crew).includes(lost));
    assert.equal(getConversation(crew, lost), null);
    const returnTopic = getConversation(crew, rescued).topics.find((t) => t.id === 'virmire-return');
    assert.match(returnTopic.text, new RegExp(lost, 'i'));
    assert.ok(readTopic(crew, rescued, 'virmire-return').ok);
    assert.equal(getCompanionBond(crew, volunteer).stage, 'partners');
    assert.equal(getCompanionBond(crew, volunteer).label, volunteer === rescued ? 'En couple' : 'En deuil');
    assert.equal(getNarrativeConsequences(crew).find((c) => c.id === 'feros').limit, null);
    const ending = finalDecision(crew);
    assert.ok(completeZone(ending, 'citadel-finale', order));
    const before = decisionReport(ending);
    assert.deepEqual(
      before.citadel.incumbentDelegations,
      order === 'save-council' ? ['asari', 'salarian', 'turian'] : [],
    );
    assert.match(renderDecisionReport(ending), /Recommandation en attente/);
    assert.ok(chooseHumanRepresentative(ending, nominee).ok);
    const stable = structuredClone(ending);
    assert.equal(chooseHumanRepresentative(ending, nominee === 'udina' ? 'anderson' : 'udina').ok, false);
    const html = renderDecisionReport(ending);
    assert.match(html, nominee === 'udina' ? /Donnel Udina/ : /David Anderson/);
    assert.match(html, rescued === volunteer ? /relation se poursuit/ : /Shepard pleure/);
    const { record } = createCampaignExport(ending);
    assert.deepEqual(ending, stable);
    assert.equal(record.endgameReport.humanRepresentative, nominee);
    assert.deepEqual(record.decisionReport, before);
    assert.deepEqual(before.virmire, { ...pending, returned: rescued, fallen: lost, partner: volunteer });
    const expectedJeong = { persuade: 'persuaded', intimidate: 'intimidated', confront: 'killed' }[s.jeong];
    assert.equal(before.feros.jeong, expectedJeong);
    assert.equal(before.feros.exogeniSupportPledged, expectedJeong !== 'killed');
    assert.equal(before.feros.spared, s.lorik === 'intimidate' ? 0 : 12);
    assert.equal(before.feros.spared + before.feros.killed, 16);
    assert.equal(
      before.noveria.testimony,
      { 'decline-testimony': 'declined', charm: 'charmed', intimidate: 'intimidated' }[s.lorik],
    );
    assert.deepEqual(
      [before.noveria.gianna, before.noveria.anoleis, before.noveria.pass],
      {
        'give-evidence': ['investigating', 'office', 'anoleis-evidence'],
        'report-testimony': ['arrested-anoleis', 'arrested', 'gianna'],
        'expose-gianna': ['dead', 'dead', 'anoleis-corpse'],
      }[s.outcome],
    );
    assert.deepEqual(decodeCampaignExport(JSON.stringify(record)), record);
  });
}

test('Bilan facultatif strict, non muté, sans fait rétrospectif ajouté', () => {
  const fresh = newGame();
  assert.equal(decisionReport(fresh), null);
  assert.equal(renderDecisionReport(fresh), '');
  const { crisis } = decisionFixtures(scenarios[0]);
  assert.equal(decisionReport({ ...crisis, mediaId: 'ME3' }), null);
  signal(crisis, 'rescue', 'save-ashley');
  const campaign = finalDecision(returnAboard(crisis));
  assert.ok(completeZone(campaign, 'citadel-finale', 'save-council'));
  const { record } = createCampaignExport(campaign);
  let reads = 0;
  for (const corrupt of [
    (d) => d.citadel.incumbentDelegations.pop(),
    (d) => (d.virmire.partner = null),
    (d) => (d.virmire.fallen = 'ashley'),
    (d) => (d.feros.exogeniSupportPledged = false),
    (d) => (d.noveria.pass = 'lorik'),
    (d) => (d.citadel.representative = 'udina'),
    (d) =>
      Object.defineProperty(d.virmire, 'tower', {
        get() {
          reads++;
          return 'ashley';
        },
      }),
  ]) {
    const clone = structuredClone(record);
    corrupt(clone.decisionReport);
    assert.equal(decodeCampaignExport(clone), null);
    assert.equal(reads, 0);
  }
  const legacy = structuredClone(record);
  delete legacy.decisionReport;
  const historical = decodeCampaignExport(legacy);
  assert.ok(historical);
  assert.equal(Object.hasOwn(historical, 'decisionReport'), false);
  const oldState = JSON.parse(encodeSave(campaign));
  for (const key of ['resolveVirmire', 'resolveNoveria', 'advanceFeros', 'resolveEndgame']) delete oldState.state[key];
  const imported = decodeSave(oldState);
  assert.ok(imported);
  const d = decisionReport(imported);
  assert.equal(d.virmire, null);
  assert.equal(d.feros, null);
  assert.equal(d.noveria, null);
  assert.equal(d.citadel.order, 'save-council');
  assert.match(renderDecisionReport(imported), /Recommandation en attente/);
});

test('Une rupture à bord actualise le bilan sans changer la perte ni le lieu du sauvetage', () => {
  const { crisis } = decisionFixtures(scenarios[3]);
  signal(crisis, 'aa-tower', 'save-kaidan');
  const crew = returnAboard(crisis);
  const before = decisionReport(crew);
  assert.equal(before.virmire.partner, 'kaidan');
  assert.ok(changeCompanionBond(crew, 'kaidan', 'end').ok);
  const resumed = decodeSave(encodeSave(crew));
  assert.deepEqual(decisionReport(resumed), { ...before, virmire: { ...before.virmire, partner: null } });
  assert.doesNotMatch(renderDecisionReport(resumed), /relation se poursuit|Shepard pleure/);
});

test('Les anciens rapports de mission affichent les huit décisions en français sans réécrire les autres messages', () => {
  const messages = new Set();
  for (const id of ['save', 'force', 'release', 'destroy', 'save-ashley', 'save-kaidan', 'save-council', 'focus-sovereign']) {
    const line = missionLogText(`Objectif accompli · décision : ${id}.`);
    assert.doesNotMatch(line, /Objectif accompli/);
    messages.add(line);
  }
  assert.equal(messages.size, 8);
  for (const text of ['Objectif accompli.', 'Objectif accompli · décision : test.', 'Note · décision : save-ashley.']) {
    assert.equal(missionLogText(text), text);
  }
});

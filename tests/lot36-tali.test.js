import assert from 'node:assert/strict';
import test from 'node:test';
import { campaignLinks } from './helpers/campaign-links.js';
import {
  addLog,
  completeZone,
  confirmCampaignBriefing,
  decodeSave,
  encodeSave,
  newGame,
  recruit,
  travelCampaign,
  winEncounter,
  zoneEncounters,
} from '../src/state.js';
import { changeCompanionBond, getCompanionBond } from '../src/companion-relations.js';
import { createCampaignExport, decodeCampaignExport } from '../src/completion-persistence-campaign.js';
import { readTopic } from '../src/story.js';
import {
  TALI_SITES,
  answerTaliData,
  beginTaliData,
  collectTaliFragment,
  taliDataExchange,
  taliDataPOIs,
  taliDataReport,
  taliDataStage,
  validTaliData,
} from '../src/tali-data.js';
import { openTaliService, renderTaliReport, renderTaliService } from '../src/tali-service.js';

const baseline = campaignLinks().ship;
const campaign = () => structuredClone(baseline);
const resume = (s) => {
  const loaded = decodeSave(encodeSave(s));
  assert.ok(loaded);
  assert.deepEqual(loaded.taliData, s.taliData);
  return loaded;
};
function move(s, zone) {
  const result = travelCampaign(s, zone);
  assert.ok(result.ok, result.reason);
}
function collect(s, zone) {
  move(s, zone);
  const [poi] = taliDataPOIs(s);
  assert.ok(poi);
  assert.equal(collectTaliFragment(s, poi, poi, TALI_SITES[zone].answer), 'collected');
  move(s, 'normandy');
}
function ready(s) {
  assert.ok(beginTaliData(s));
  collect(s, 'therum');
  collect(s, 'feros');
  return resume(s);
}
function end(s) {
  move(s, 'citadel-finale');
  for (const id of zoneEncounters(s.zone)) assert.ok(winEncounter(s, id));
  assert.ok(completeZone(s, s.zone, 'save-council'));
  return resume(s);
}

test('Tali · les anciennes parties et la preuve de la Citadelle ne créent aucun relevé', () => {
  const s = newGame();
  assert.ok(confirmCampaignBriefing(s).ok);
  assert.equal(taliDataStage(s), null);
  assert.equal(beginTaliData(s), false);
  move(s, 'eden-prime');
  for (const id of zoneEncounters(s.zone)) assert.ok(winEncounter(s, id));
  assert.ok(completeZone(s, s.zone));
  move(s, 'normandy');
  move(s, 'citadel');
  assert.ok(recruit(s, 'tali'));
  assert.equal(taliDataStage(s), null);
  assert.ok(completeZone(s, s.zone));
  move(s, 'normandy');
  assert.equal(taliDataStage(s), 'offer');
  assert.equal(taliDataReport(s), null);
  assert.ok(beginTaliData(s));
  assert.equal(beginTaliData(s), false);
  move(s, 'therum');
  assert.deepEqual(taliDataPOIs(s), []);
  assert.ok(winEncounter(s, 'therum:encounter-1'));
  assert.equal(taliDataPOIs(resume(s))[0].id, 'tali-data:therum');
  const legacy = end(campaign());
  assert.equal(legacy.taliData, undefined);
  assert.ok(!Object.hasOwn(createCampaignExport(legacy).record, 'taliDataReport'));
  assert.equal(renderTaliReport(legacy), '');
});

test('Tali · aucune offre hors campagne ou en cas d’absence, de combat ou de fin', () => {
  const s = campaign();
  for (const override of [
    { zone: 'therum' },
    { ending: true },
    { battle: {} },
    { inCombat: true },
    { mediaId: 'ME2' },
    { periodId: 'me2' },
    { context: { mediaId: 'ME3', periodId: 'me3' } },
    { lost: [...s.lost, 'tali'] },
    { recruited: [] },
  ]) {
    const copy = { ...s, ...override };
    assert.equal(taliDataStage(copy), null);
    assert.equal(beginTaliData(copy), false);
    assert.equal(
      renderTaliService(copy, () => ''),
      '',
    );
    assert.equal(openTaliService(copy, {}), false);
  }
  assert.equal(taliDataStage(s), 'offer');
});

test('Tali · deux sources distinctes dans les six ordres, sans récompense ni doublon', () => {
  for (const a of Object.keys(TALI_SITES))
    for (const b of Object.keys(TALI_SITES)) {
      if (a === b) continue;
      const s = campaign();
      assert.ok(beginTaliData(s));
      collect(s, a);
      assert.equal(answerTaliData(s, 'shared'), false);
      move(s, a);
      assert.deepEqual(taliDataPOIs(s), []);
      move(s, 'normandy');
      collect(s, b);
      assert.deepEqual(s.taliData.fragments, [a, b]);
      assert.equal(taliDataStage(resume(s)), 'delivery');
      move(s, 'noveria');
      assert.deepEqual(taliDataPOIs(s), []);
      assert.equal(answerTaliData(s, 'withheld'), false);
      move(s, 'normandy');
      assert.ok(answerTaliData(s, 'shared'));
      for (const key of [
        'xp',
        'credits',
        'inventory',
        'medigel',
        'recruited',
        'party',
        'choices',
        'paragon',
        'renegade',
      ])
        assert.deepEqual(s[key], baseline[key]);
    }
});

test('Tali · mauvaise séquence, éloignement, balise périmée ou déplacée et répétition sont sans effet', () => {
  const s = campaign();
  beginTaliData(s);
  move(s, 'therum');
  const snapshot = structuredClone(s);
  const [poi] = taliDataPOIs(s);
  const signal = TALI_SITES.therum.answer;
  assert.equal(collectTaliFragment(s, poi, poi, 0), 'mismatch');
  for (const [target, position, n] of [
    [poi, poi, 4],
    [poi, poi, '1'],
    [poi, { x: poi.x + 3, z: poi.z }, signal],
    [{ ...poi, id: 'tali-data:feros' }, poi, signal],
    [{ ...poi, x: 1 }, { ...poi, x: 1 }, signal],
    [poi, null, signal],
  ]) {
    assert.equal(collectTaliFragment(s, target, position, n), 'unavailable');
  }
  assert.deepEqual(s, snapshot);
  assert.equal(collectTaliFragment(s, poi, poi, signal), 'collected');
  assert.equal(collectTaliFragment(s, poi, poi, signal), 'unavailable');
  assert.deepEqual(s.taliData.fragments, ['therum']);
});

test('Tali · le chargeur refuse les fragments fictifs, les décisions anticipées et les formes non sûres', () => {
  const s = campaign();
  const empty = { fragments: [], choice: null, after: null };
  const two = { fragments: ['therum', 'feros'], choice: 'shared', after: 0 };
  for (const value of [
    null,
    {},
    [],
    { ...empty, choice: 'shared' },
    { ...empty, after: 0 },
    { ...empty, fragments: ['therum', 'therum'] },
    { ...empty, fragments: ['ilos'] },
    { ...empty, fragments: ['therum', 'feros', 'noveria'] },
    { ...two, after: 1 },
    { ...two, choice: 'constructor' },
    { ...two, after: '0' },
    { ...two, after: -1 },
    { ...two, choice: 'refuse' },
    { ...two, extra: true },
  ]) {
    assert.equal(validTaliData(value, s), false);
    assert.equal(decodeSave(encodeSave({ ...s, taliData: value })), null);
  }
  assert.equal(
    validTaliData(
      {
        ...two,
        get fragments() {
          assert.fail();
        },
      },
      s,
    ),
    false,
  );
  const fragments = ['therum', 'feros'];
  Object.defineProperty(fragments, 1, {
    get() {
      assert.fail();
    },
    enumerable: true,
  });
  assert.equal(validTaliData({ ...two, fragments }, s), false);
  assert.equal(validTaliData(two, { ...s, story: { visitedZones: ['therum'] } }), false);
  assert.equal(validTaliData(two, { ...s, cleared: ['feros:encounter-1'] }), false);
  assert.equal(validTaliData(two, s), true);
});

test('Tali · différer, reconsidérer, confirmer, puis relire sans effet économique', () => {
  const s = ready(campaign());
  const before = structuredClone(s);
  let saves = 0,
    refreshes = 0,
    screen = null,
    options = [];
  const actions = {
    speak: (_name, _text, list) => (options = list),
    openScreen: (name) => (screen = name),
    addLog,
    autosave: () => saves++,
    refreshOperations: () => refreshes++,
  };
  const choose = (id) => options.find((c) => c.replyId === id).run();
  openTaliService(s, actions);
  choose('withheld');
  choose('back');
  choose('shared');
  choose('leave');
  assert.equal(screen, 'squad');
  assert.deepEqual(s, before);
  openTaliService(s, actions);
  choose('shared');
  const confirm = options[0];
  confirm.run();
  confirm.run();
  assert.equal(s.taliData.choice, 'shared');
  assert.equal(saves, 1);
  assert.equal(refreshes, 1);
  openTaliService(s, actions);
  assert.deepEqual(
    options.map((c) => c.replyId),
    ['leave'],
  );
  assert.equal(saves, 1);
  assert.equal(s.xp, before.xp);
});

test('Tali · la réaction s’insère à sa place, sans déclaration ou note privée automatique', () => {
  for (const prior of [true, false]) {
    const s = ready(campaign());
    assert.ok(readTopic(s, 'tali', 'pilgrimage').ok);
    if (prior) assert.ok(changeCompanionBond(s, 'tali', 'befriend').ok);
    assert.ok(answerTaliData(s, 'shared'));
    if (!prior) assert.ok(changeCompanionBond(s, 'tali', 'befriend').ok);
    const loaded = resume(s);
    const link = getCompanionBond(loaded, 'tali');
    assert.equal(link.stage, 'friends');
    const ids = ['befriend', 'pilgrimage-shared'];
    assert.deepEqual(
      link.history.map((entry) => entry.id),
      prior ? ids : ids.reverse(),
    );
    assert.deepEqual(loaded.companionRelations, {});
    assert.equal(loaded.companionBonds.events.length, 1);
    assert.equal(taliDataReport(loaded).sharedWithTali, true);
  }
});

for (const choice of ['shared', 'withheld'])
  test('Tali · ' + choice + ' après 110 journaux, reprise et export de campagne authentifié par la sauvegarde', () => {
    const s = ready(campaign());
    assert.equal(answerTaliData(s, 'constructor'), false);
    assert.ok(answerTaliData(s, choice));
    assert.equal(answerTaliData(s, 'shared'), false);
    assert.equal(answerTaliData(s, 'withheld'), false);
    for (let i = 0; i < 110; i++) addLog(s, 'Autre rapport', String(i));
    const t = resume(s);
    const report = taliDataReport(t);
    const bond = getCompanionBond(t, 'tali');
    assert.equal(report.choice, choice);
    assert.deepEqual(report.sources, ['therum', 'feros']);
    assert.equal(report.sharedWithTali, choice === 'shared');
    assert.equal(bond.history.length, 1);
    assert.equal(bond.label, report.relationship);
    assert.deepEqual(bond.history[0], taliDataExchange(t));
    assert.equal(bond.stage, 'none');
    assert.equal(bond.eligible, false);
    assert.ok(renderTaliReport(t).includes(report.relationship));
    const final = end(t);
    assert.equal(taliDataStage(final), null);
    assert.equal(answerTaliData(final, choice), false);
    const { record } = createCampaignExport(final);
    assert.deepEqual(record.taliDataReport, report);
    assert.equal(record.continuationImplemented, false);
    assert.deepEqual(decodeCampaignExport(JSON.stringify(record)).taliDataReport, report);
    for (const change of [
      { sharedWithTali: !report.sharedWithTali },
      { sources: [...report.sources].reverse() },
      { relationship: 'inconnue' },
      { choice: 'unknown' },
      { x: 1 },
    ])
      assert.equal(decodeCampaignExport({ ...record, taliDataReport: { ...report, ...change } }), null);
    record.taliDataReport.sources.pop();
    assert.deepEqual(taliDataReport(final), report);
  });

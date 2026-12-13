import test from 'node:test';
import assert from 'node:assert/strict';
import { ARMAX_CAMPAIGNS } from '../src/armax-expansion-data.js';
import {
  chooseArmaxOutcome,
  armaxCampaignEnding,
  createArmaxCampaign,
  armaxCampaignEncounter,
  beginArmaxCampaignBattle,
  commitArmaxCampaignResult,
  parseArmaxCampaignSave,
} from '../src/armax-campaign.js';

const restore = (data) => parseArmaxCampaignSave(JSON.stringify(data));
test('all three routes through triage preserve their actual opponent, settings and victories', () => {
  const routes = ARMAX_CAMPAIGNS.filter((c) => c.stageIds.includes('nacre_stage_03'));
  assert.equal(routes.length, 3);
  for (const route of routes) {
    const old = createArmaxCampaign(route.fighterId);
    delete old.stage03;
    delete old.repertoire;
    for (const [campaign, expected] of [
      [restore(old), 'nacre_enemy_05'],
      [createArmaxCampaign(route.fighterId, { stage03: 'nacre_boss_03', repertoire: true }), 'nacre_boss_03'],
    ]) {
      const index = route.stageIds.indexOf('nacre_stage_03');
      for (let i = 0; i <= index; i++) {
        const encounter = armaxCampaignEncounter(campaign);
        if (i === index) {
          assert.equal(encounter.opponent.id, expected);
          assert.equal(encounter.opponent.assetAvailable, true);
        }
        const token = beginArmaxCampaignBattle(campaign);
        assert.equal(restore(campaign).status, 'ready');
        assert.ok(commitArmaxCampaignResult(campaign, token, { winner: 0, reason: 'KO_final' }));
      }
      assert.deepEqual(restore(campaign), campaign);
      assert.equal(campaign.cleared[index], expected);
      assert.equal(
        restore({ ...campaign, stage03: expected === 'nacre_boss_03' ? 'nacre_enemy_05' : 'nacre_boss_03' }),
        null,
      );
    }
  }
});
test('invalid route settings and impossible defeats are refused', () => {
  const data = createArmaxCampaign('nacre_selek_dhan');
  for (const bad of [
    { stage03: null },
    { stage03: 'nacre_boss_04' },
    { repertoire: 0 },
    { repertoire: null },
    { status: 'defeat' },
    { status: 'in-battle' },
  ]) {
    assert.equal(restore({ ...data, ...bad }), null);
  }
});

import { armaxDecisions } from '../src/armax-decisions.js';

test('ten local endings offer two distinct, persistent choices only after the last victory', () => {
  const all = new Set();
  for (const { fighterId } of ARMAX_CAMPAIGNS) {
    const route = createArmaxCampaign(fighterId, { stage03: 'nacre_boss_03' });
    assert.equal(chooseArmaxOutcome(route, 'a'), false);
    assert.equal(restore({ ...route, decision: 'a' }), null);
    for (let i = 0; i < 8; i++) {
      const token = beginArmaxCampaignBattle(route);
      assert.ok(commitArmaxCampaignResult(route, token, { winner: 0, reason: 'KO_final' }));
    }
    assert.equal(restore({ ...route, decision: false }), null);
    assert.equal(restore({ ...route, decision: 'foreign' }), null);
    assert.equal(armaxDecisions(fighterId).length, 2);
    for (const choice of armaxDecisions(fighterId)) {
      const branch = restore(route);
      assert.ok(chooseArmaxOutcome(branch, choice.id));
      const saved = restore(branch);
      assert.equal(saved.decision, choice.id);
      assert.equal(chooseArmaxOutcome(saved, choice.id === 'a' ? 'b' : 'a'), false);
      assert.deepEqual(saved.cleared, route.cleared);
      assert.equal(armaxCampaignEnding(saved), armaxCampaignEnding(route));
      all.add(choice.outcome);
    }
  }
  assert.equal(all.size, 20);
});

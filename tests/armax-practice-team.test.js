import test from 'node:test';
import assert from 'node:assert/strict';
import { ARMAX_FIGHTERS as roster } from '../src/armax-data.js';
import { createArmaxMatch, stepArmaxMatch, pauseArmaxMatch } from '../src/armax-engine.js';
import { createPracticeLab, practiceLessons, practiceLineup } from '../src/armax-practice-lab.js';
import { TEAM_RULES } from '../src/armax-team.js';

function training(teamMode = 'hybrid', partner = 8, repertoire = true) {
  const lab = createPracticeLab();
  let state = createArmaxMatch({
    mode: 'training',
    teamMode,
    repertoire,
    fighters: [roster[0], roster[1]],
    partners: [roster[partner], roster[0]],
  });
  const control = (action, data) => (state = lab.control(action, state, data));
  const tick = (count = 1, input = {}) => {
    for (let i = 0; i < count; i++) {
      const inputs = lab.inputs(input, state);
      stepArmaxMatch(state, inputs);
      lab.observe(state, inputs);
    }
  };
  const start = (lesson) => control('lesson', { lesson });
  const command = (team) => tick(1, { team });
  return {
    lab,
    control,
    start,
    tick,
    command,
    get state() {
      return state;
    },
  };
}

test('team-specific lesson choices match the available commands', () => {
  for (const [mode, expected] of [
    ['tag', ['tag', 'duo']],
    ['assist', ['assist']],
    ['hybrid', ['tag', 'assist', 'duo']],
  ]) {
    const t = training(mode);
    assert.deepEqual(
      practiceLessons(t.state).map((item) => item.id),
      expected,
    );
    const prior = t.state;
    t.start('high');
    assert.equal(t.state, prior);
    if (mode === 'assist') {
      t.control('demo');
      assert.equal(t.state, prior);
    }
  }
});

test('the relay lesson validates at the end of entry, assistance only on release and duo on confirmed damage', () => {
  for (const repertoire of [false, true]) {
    const t = training('hybrid', 8, repertoire);
    t.start('tag');
    assert.equal(t.state.players[0].meter, TEAM_RULES.tagCost);
    t.command('tag');
    t.tick(TEAM_RULES.tagTransfer - 1);
    assert.equal(t.state.players[0].profile.id, roster[8].id);
    assert.equal(t.lab.complete, false);
    t.tick(TEAM_RULES.tagDuration - TEAM_RULES.tagTransfer);
    assert.equal(t.lab.complete, true);
    t.control('next');
    assert.equal(t.lab.task.id, 'assist');
    const leader = t.state.players[0],
      shield = leader.shield;
    assert.equal(leader.profile.id, roster[0].id);
    assert.equal(leader.meter, TEAM_RULES.assistCost);
    t.command('assist');
    t.tick(34);
    assert.equal(t.lab.complete, false);
    t.tick();
    assert.equal(t.lab.complete, true);
    assert.equal(leader.shield, shield + 60);
    t.control('next');
    assert.equal(t.lab.task.id, 'duo');
    assert.equal(t.state.players[0].meter, TEAM_RULES.duoCost);
    t.command('duo');
    t.tick(TEAM_RULES.duoStartup);
    assert.equal(t.state.duo?.owner, 0);
    assert.equal(t.lab.complete, false);
    t.tick(TEAM_RULES.duoDuration - 1);
    assert.equal(t.lab.complete, false);
    t.tick();
    assert.equal(t.lab.complete, true);
    assert.equal(t.state.players[1].combo.damage, TEAM_RULES.duoDamage);
    assert.match(t.lab.diagnosis, /Super duo reçue · 360 dégâts cumulés/);
    assert.match(t.lab.history[0].command, /Super duo/);
    t.control('free');
    assert.equal(t.state.teamMode, 'hybrid');
    assert.equal(t.lab.task, null);
    assert.equal(t.state.players[0].meter, 0);
  }
});

test('a spent duo at the wrong distance does not earn credit and retry restores the pair', () => {
  const t = training('tag');
  t.start('duo');
  t.tick(60, { left: true });
  t.tick();
  t.command('duo');
  t.tick(100);
  assert.equal(t.state.players[0].meter, 0);
  assert.equal(t.lab.complete, false);
  t.control('reset');
  assert.equal(t.state.players[0].meter, TEAM_RULES.duoCost);
  assert.equal(t.state.teams[0].cooldown, 0);
  t.command('duo');
  t.tick(100);
  assert.equal(t.lab.complete, true);
});

test('the free lab keeps order, sides, bench health, kit resources, and shared meter after double swaps', () => {
  const t = training();
  t.control('apply', {
    side: 'right',
    position: 'wall',
    dummy: 'tag',
    meter0: 50,
    meter1: 100,
    hp0: 50,
    hp2: 25,
    shield2: 50,
    shield3: 0,
    salvos0: 1,
    salvos3: 0,
    reserves2: 1,
  });
  const lineup = practiceLineup(t.state);
  assert.deepEqual(
    lineup.map((p) => p.profile.id),
    [0, 1, 8, 0].map((i) => roster[i].id),
  );
  assert.deepEqual(
    lineup.map((p) => p.facing),
    [-1, 1, -1, 1],
  );
  assert.deepEqual(
    lineup.map((p) => p.meter),
    [50, 100, 0, 0],
  );
  assert.deepEqual(
    lineup.map((p) => p.kit?.salvos),
    [1, null, null, 0],
  );
  assert.equal(lineup[2].specialCharges, 1);
  assert.equal(lineup[2].hp, Math.ceil(lineup[2].profile.life / 4));
  assert.equal(lineup[2].shield, Math.ceil(lineup[2].profile.shield / 2));
  const original = structuredClone(t.state);
  t.command('tag');
  t.tick(95);
  assert.equal(t.state.players[0], lineup[2]);
  assert.equal(t.state.players[1], lineup[3]);
  assert.deepEqual(practiceLineup(t.state), lineup);
  t.control('meter');
  assert.equal(lineup[2].meter, 300);
  assert.equal(lineup[0].meter, 0);
  t.control('reset');
  assert.deepEqual(t.state, original);
  t.control('close');
  assert.ok(t.state.players[0].x > 0 && t.state.players[1].x < 0);
  assert.equal(t.state.teams[0].partner.specialCharges, 1);
  t.control('apply', { hp2: 0 });
  assert.equal(t.state.teams[0].partner.hp, 0);
  assert.equal(t.state.teams[0].partner.shield, 0);
  t.command('tag');
  assert.match(t.state.lastEvent, /KO/);
  assert.match(t.lab.diagnosis, /Relais · Partenaire KO/);
  assert.equal(t.state.players[0].meter, 50);
});

test('recording retains the second player’s team command and pause stops the match', () => {
  const t = training();
  t.control('apply', { meter1: 25 });
  t.control('record');
  pauseArmaxMatch(t.state);
  t.tick(8);
  assert.equal(t.lab.length, 0);
  pauseArmaxMatch(t.state, false);
  t.command('tag');
  t.tick(45);
  assert.equal(t.state.players[1].profile.id, roster[0].id);
  t.control('stop');
  t.control('reset');
  t.control('play');
  t.tick();
  assert.equal(t.state.teams[1].tag.frame, 1);
  assert.match(t.lab.history[0].command, /Relais/);
  pauseArmaxMatch(t.state);
  const prior = structuredClone(t.state);
  t.tick(12);
  assert.deepEqual(t.state, prior);
  pauseArmaxMatch(t.state, false);
  t.tick(TEAM_RULES.tagDuration - 1);
  t.control('stop');
  assert.equal(t.state.players[1].profile.id, roster[0].id);
  assert.equal(t.state.players[1].meter, 0);
  assert.equal(t.state.teams[1].partner.profile.id, roster[1].id);
});

test('duo demo can be blocked or watched, then reset to the original free settings', () => {
  for (const block of [false, true]) {
    const t = training();
    t.control('apply', { side: 'right', meter0: 25, position: 'wall', hp2: 0 });
    const original = structuredClone(t.state);
    t.control('demo');
    assert.equal(t.lab.demo, true);
    assert.equal(t.state.players[1].meter, TEAM_RULES.duoCost);
    assert.ok(t.state.teams[0].partner.hp > 0);
    t.tick(90, { guard: block });
    assert.equal(t.state.duo?.owner, block ? undefined : 1);
    t.tick(100);
    assert.equal(t.state.players[1].meter, 0);
    assert.equal(t.state.players[0].hp < t.state.players[0].profile.life, !block);
    t.control('reset');
    assert.deepEqual(t.state, original);
    assert.equal(t.lab.demo, false);
  }
});

test('a forced replacement and an expired round both retry with the original team lineup', () => {
  const t = training();
  t.control('apply', { hp2: 50, side: 'right', reserves2: 1, shield0: 0, position: 'close', dummy: 'heavy' });
  const expected = structuredClone(t.state);
  t.state.players[0].hp = 1;
  t.tick(90);
  assert.equal(t.state.players[0].profile.id, roster[8].id);
  assert.equal(t.state.teams[0].partner.hp, 0);
  t.state.roundFrames = 1;
  t.tick(3);
  assert.equal(t.state.phase, 'round-over');
  t.control('reset');
  assert.deepEqual(t.state, expected);
});

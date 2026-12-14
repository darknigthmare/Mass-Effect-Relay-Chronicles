import test from 'node:test';
import assert from 'node:assert/strict';
import { ARMAX_FIGHTERS as f } from '../src/armax-data.js';
import {
  createArmaxMatch,
  stepArmaxMatch,
  nextArmaxRound,
  armaxCPUInput,
  pauseArmaxMatch,
} from '../src/armax-engine.js';
import { teamRefusal, TEAM_RULES } from '../src/armax-team.js';

function create(options = {}) {
  const s = createArmaxMatch({
    teamMode: 'hybrid',
    mode: 'local',
    repertoire: true,
    fighters: [f[0], f[0]],
    partners: [f[1], f[1]],
    ...options,
  });
  s.players[0].x = 0;
  s.players[1].x = 0.7;
  return s;
}

const run = (s, n, a = {}, b = {}) => {
  for (let i = 0; i < n; i++) stepArmaxMatch(s, [a, b]);
};
const assist = { team: 'assist' },
  tag = { team: 'tag' },
  duo = { team: 'duo' };
const lethal = (p) => Object.assign(p, { hp: 1, shield: 0, shieldDelay: 300 });

test('local, computer and training matches share three distinct legal sets of commands', () => {
  for (const mode of ['local', 'cpu', 'training'])
    for (const teamMode of ['tag', 'assist', 'hybrid']) {
      const s = create({ mode, teamMode });
      s.players[0].meter = 200;
      assert.equal(!teamRefusal(s, 0, 'duo'), teamMode !== 'assist');
      assert.equal(!teamRefusal(s, 0, 'tag'), teamMode !== 'assist');
      assert.equal(!teamRefusal(s, 0, 'assist'), teamMode !== 'tag');
      assert.ok(teamRefusal(s, 0, 'hybrid'));
      assert.equal(teamRefusal(s, 0, 'taunt'), '');
      assert.equal(s.ruleSetId, 'RC-ARMAX-TEAM-0.1');
    }
});

test('one reserve and one cooldown govern support, voluntary transfer and duo in either order', () => {
  const s = create(),
    [lead] = s.players,
    team = s.teams[0],
    reserve = team.partner;
  lead.meter = 300;
  reserve.hp -= 42;
  reserve.shield -= 20;
  run(s, 1, assist);
  assert.equal(lead.meter, 275);
  assert.match(teamRefusal(s, 0, 'tag'), /engagé/);
  run(s, 1, tag);
  run(s, 1, duo);
  run(s, 57);
  assert.equal(team.cooldown, TEAM_RULES.assistCooldown);
  assert.equal(team.partner, reserve);
  assert.equal(reserve.shield, reserve.profile.shield - 20);
  for (const order of [assist, tag, duo]) assert.match(teamRefusal(s, 0, order.team), /récupération/);
  run(s, 600);
  assert.equal(team.cooldown, 0);
  run(s, 1, tag);
  run(s, 17);
  assert.equal(s.players[0], reserve);
  assert.equal(reserve.meter, 250);
  assert.equal(reserve.hp, reserve.profile.life - 42);
  assert.equal(team.partner, lead);
  run(s, 24);
  assert.equal(team.cooldown, TEAM_RULES.tagCooldown);
  run(s, 1, assist);
  assert.equal(team.assist, null);
  run(s, 179);
  run(s, 1, assist);
  assert.equal(reserve.meter, 225);
  assert.equal(team.assist.name, 'Tir de couverture');
});

test('a KO during entry, action or exit hands control to exactly one partner, never completing an old assist', () => {
  for (const frame of [1, 25, 49]) {
    const s = create(),
      [lead] = s.players,
      team = s.teams[0],
      survivor = team.partner;
    lead.meter = 25;
    lethal(lead);
    run(s, 1, assist);
    run(s, frame - 1);
    run(s, 1, {}, { attack: 'L' });
    run(s, 6);
    assert.equal(team.assist, null);
    assert.equal(team.tag.forced, true);
    assert.equal(team.tag.frame, 18);
    assert.equal(team.partner, lead);
    assert.equal(lead.hp, 0);
    assert.equal(s.players[0], survivor);
    assert.equal(survivor.meter, 5);
    assert.equal(team.cooldown, 600);
    assert.equal(s.phase, 'playing');
    const snapshot = structuredClone(team);
    pauseArmaxMatch(s);
    run(s, 15);
    pauseArmaxMatch(s, false);
    assert.deepEqual(team, snapshot);
    run(s, 45);
    assert.equal(team.tag, null);
    assert.equal(team.assist, null);
    assert.equal(!!team.screen, frame > 36);
    assert.match(teamRefusal(s, 0, 'assist'), /KO/);
  }
});

test('a heavy attack that reaches both bodies uses their own health, then resolves all surviving members', () => {
  for (const survive of [true, false]) {
    const s = create(),
      [lead, foe] = s.players,
      team = s.teams[0],
      reserve = team.partner;
    lead.meter = 25;
    lethal(lead);
    if (!survive) lethal(reserve);
    run(s, 1, assist, { attack: 'H' });
    run(s, 16);
    assert.equal(team.assist, null);
    assert.equal(foe.meter, 8);
    assert.equal(lead.hp, 0);
    if (survive) {
      assert.equal(s.players[0], reserve);
      assert.equal(reserve.shield, reserve.profile.shield - 100);
      assert.equal(reserve.shieldDelay, 300);
      assert.equal(reserve.meter, 5);
      assert.ok(team.tag.forced);
    } else {
      assert.equal(reserve.hp, 0);
      assert.equal(s.roundResult.winner, 1);
      assert.equal(s.roundResult.reason, 'KO');
      assert.equal(team.tag, null);
    }
  }
});

test('simultaneous lead KOs retire two live assists and restore the original order on the next round', () => {
  const s = create();
  for (const p of s.players) {
    p.meter = 25;
    lethal(p);
  }
  run(s, 1, assist, assist);
  run(s, 1, { attack: 'L' }, { attack: 'L' });
  run(s, 6);
  assert.equal(s.phase, 'playing');
  for (const [i, team] of s.teams.entries()) {
    assert.equal(team.assist, null);
    assert.equal(team.tag.forced, true);
    assert.equal(team.partner.hp, 0);
    assert.equal(s.players[i].profile.id, f[1].id);
    assert.equal(s.players[i].meter, 13);
  }
  s.roundFrames = 1;
  run(s, 8);
  assert.equal(s.roundResult.winner, null);
  assert.ok(nextArmaxRound(s));
  for (const [i, team] of s.teams.entries()) {
    assert.equal(s.players[i].profile.id, f[0].id);
    assert.equal(team.partner.profile.id, f[1].id);
    assert.equal(team.cooldown, 0);
    assert.equal(s.players[i].meter, 0);
    assert.equal(s.players[i].hp, f[0].life);
  }
});

test('a surviving support keeps the trajectory of its emitted shot through a forced exchange', () => {
  const s = create({ fighters: [f[1], f[1]], partners: [f[0], f[0]] });
  const [lead, foe] = s.players,
    team = s.teams[0],
    survivor = team.partner;
  lead.x = -5;
  foe.x = 5;
  lead.meter = 25;
  run(s, 1, assist);
  run(s, 35);
  const shot = s.projectiles[0];
  assert.equal(shot.ownerFighterId, survivor.profile.id);
  const origin = shot.x;
  lead.hp = 0;
  run(s, 1);
  assert.equal(s.players[0], survivor);
  assert.equal(team.assist, null);
  assert.equal(s.projectiles[0], shot);
  assert.equal(shot.x, origin + shot.vx);
  run(s, 90);
  assert.equal(foe.shield, foe.profile.shield - 65);
  assert.equal(survivor.meter, 4);
  assert.equal(lead.meter, 0);
  assert.equal(s.projectiles.length, 0);
});

test('a defeated support loses its armed devices at the end of the step, without knocking out the leader', () => {
  const s = create({ partners: [f[6], f[1]] });
  const team = s.teams[0],
    [lead] = s.players;
  lead.meter = 200;
  lethal(team.partner);
  run(s, 1, assist);
  run(s, 35);
  assert.equal(s.projectiles.length, 1);
  assert.equal(s.projectiles[0].ownerFighterId, team.partner.profile.id);
  // The opponent runs into range behind the support during the exit.
  s.players[1].x = -1.6;
  run(s, 1);
  run(s, 1, {}, { attack: 'L' });
  run(s, 6);
  assert.equal(team.partner.hp, 0);
  assert.equal(team.assist, null);
  assert.equal(s.projectiles.length, 0);
  assert.equal(lead.shield, lead.profile.shield);
  assert.equal(s.phase, 'playing');
  for (const order of [tag, assist, duo]) assert.match(teamRefusal(s, 0, order.team), /KO/);
});

test('timeout scores the damaged support as a true reserve in hybrid and ignores it in assist-only', () => {
  for (const teamMode of ['hybrid', 'assist']) {
    const s = create({ teamMode });
    s.players[0].hp -= 1;
    s.teams[1].partner.hp -= 100;
    s.roundFrames = 1;
    run(s, 1);
    assert.equal(s.roundResult.winner, teamMode === 'hybrid' ? 0 : 1);
  }
});

test('the computer can save for a duo, request support and call a relief without bypassing cooldown', () => {
  const s = create({ mode: 'cpu' }),
    p = s.players[1];
  p.meter = 25;
  assert.deepEqual(armaxCPUInput(s), assist);
  p.hp = 200;
  assert.deepEqual(armaxCPUInput(s), tag);
  p.hp = p.profile.life;
  p.meter = 110;
  assert.notEqual(armaxCPUInput(s).attack, 'super');
  p.meter = 200;
  assert.deepEqual(armaxCPUInput(s), duo);
  s.teams[1].cooldown = 10;
  assert.equal(armaxCPUInput(s).team, undefined);
  s.teams[1].partner.hp = 0;
  assert.deepEqual(armaxCPUInput(s), { attack: 'super' });
  s.mode = 'local';
  assert.deepEqual(armaxCPUInput(s), {});
});

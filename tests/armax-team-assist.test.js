import test from 'node:test';
import assert from 'node:assert/strict';
import { ARMAX_FIGHTERS as roster } from '../src/armax-data.js';
import {
  createArmaxMatch,
  stepArmaxMatch,
  armaxCPUInput,
  pauseArmaxMatch,
  nextArmaxRound,
} from '../src/armax-engine.js';
import { teamProfile, teamRefusal, TEAM_RULES } from '../src/armax-team.js';

function setup(
  partner,
  {
    lead = partner === 7 ? 1 : 7,
    opponent = 0,
    mode = 'local',
    teamMode = 'assist',
    distance = 0.7,
    repertoire = true,
  } = {},
) {
  const s = createArmaxMatch({
    fighters: [roster[lead], roster[opponent]],
    partners: [roster[partner], roster[opponent === 1 ? 0 : 1]],
    mode,
    teamMode,
    repertoire,
  });
  s.players[0].x = 0;
  s.players[1].x = distance;
  s.players[0].meter = 25;
  return s;
}
function run(s, n, first = {}, second = {}) {
  for (let i = 0; i < n; i++) stepArmaxMatch(s, [first, second]);
}
const call = (s) => run(s, 1, { team: 'assist' });
const damage = (p) => p.profile.life + p.profile.shield - p.hp - p.shield;

test('all eight offensive helpers are telegraphed, cost 25 once, connect once and respect the appropriate guard', () => {
  const amounts = [65, null, 45, 70, 85, 55, 75, 80, null, 80];
  for (const [i, amount] of amounts.entries()) {
    if (!amount) continue;
    for (const guard of [false, true]) {
      const s = setup(i),
        team = s.teams[0],
        [leader, opponent] = s.players;
      call(s);
      assert.equal(team.assist.name, teamProfile(roster[i].id).assist.name);
      assert.equal(leader.meter, 0);
      assert.equal(team.assist.phase, 'entry');
      run(s, 17);
      assert.equal(team.assist.frame, 18);
      run(s, 17);
      assert.equal(team.assist.phase, 'action');
      assert.equal(damage(opponent), 0);
      assert.equal(team.assist.emitted, false);
      run(s, 1, {}, { guard, down: i === 3 || i === 6 });
      assert.equal(team.assist.emitted, true);
      run(s, 90, {}, { guard, down: i === 3 || i === 6 });
      assert.equal(damage(opponent), guard ? Math.floor(amount * 0.05) : amount, roster[i].name);
      assert.equal(leader.meter, guard ? 3 : 4);
      assert.equal(opponent.meter, 5);
      assert.equal(team.assist, null);
      assert.equal(team.partner.meter, 0);
      assert.equal(s.projectiles.length, 0);
      assert.equal(s.players[0], leader);
    }
  }
});

test('Dalo restores up to 60 shield, never HP, refuses full protection and never bills a second overlapping call', () => {
  for (const [missing, amount] of [
    [0, 0],
    [15, 15],
    [125, 60],
  ]) {
    const s = setup(8),
      [p] = s.players;
    p.hp -= 20;
    p.shield -= missing;
    p.shieldDelay = 300;
    p.meter = 100;
    const before = p.shield;
    call(s);
    if (!missing) {
      assert.equal(p.meter, 100);
      assert.equal(s.teams[0].assist, null);
      continue;
    }
    call(s);
    assert.match(s.lastEvent, /engagé/);
    run(s, 33);
    assert.equal(p.shield, before);
    run(s, 1);
    assert.equal(p.shield, before + amount);
    run(s, 24);
    assert.equal(p.hp, p.profile.life - 20);
    assert.equal(p.meter, 75);
    assert.equal(s.teams[0].cooldown, TEAM_RULES.assistCooldown);
    assert.match(teamRefusal(s, 0, 'assist'), /récupération/);
    const frozen = structuredClone(s.teams);
    pauseArmaxMatch(s);
    run(s, 60);
    assert.deepEqual(s.teams, frozen);
    pauseArmaxMatch(s, false);
    s.hitstop = 6;
    run(s, 6);
    assert.deepEqual(s.teams, frozen);
    run(s, 600);
    assert.equal(s.teams[0].cooldown, 0);
  }
});

test('Tavin absorbs one light projectile but cannot intercept a super', () => {
  for (const attack of ['S', 'super']) {
    const s = setup(1, { distance: 4 }),
      team = s.teams[0],
      [leader, opponent] = s.players;
    call(s);
    run(s, 60);
    assert.ok(team.screen);
    opponent.meter = 100;
    run(s, 1, {}, { attack });
    run(s, 75);
    if (attack === 'S') {
      assert.equal(team.screen, null);
      assert.equal(damage(leader), 0);
      run(s, 1, {}, { attack });
      run(s, 60);
      assert.equal(damage(leader), 120);
    } else assert.equal(damage(leader), 285);
  }
});

test('a single heavy hit can interrupt the arrival, action or exit and damage both bodies without duplicate gains', () => {
  for (const frame of [1, 18, 24]) {
    const s = setup(8),
      team = s.teams[0],
      [p, foe] = s.players;
    p.shield = 100;
    p.shieldDelay = 300;
    call(s);
    run(s, frame - 1);
    run(s, 1, {}, { attack: 'H' });
    run(s, 16);
    assert.equal(team.assist, null);
    assert.equal(team.cooldown, 600);
    assert.equal(team.partner.shield, 280);
    assert.equal(p.shield, frame <= 18 ? 0 : 60);
    assert.equal(foe.meter, 8);
    assert.equal(p.meter, 5);
  }
});

test('a KO support never becomes controllable, a main KO ends the round even with a survivor', () => {
  const s = setup(2),
    team = s.teams[0];
  team.partner.hp = 1;
  team.partner.shield = 0;
  call(s);
  run(s, 1, {}, { attack: 'H' });
  run(s, 30);
  assert.equal(team.partner.hp, 0);
  assert.equal(s.phase, 'playing');
  assert.match(teamRefusal(s, 0, 'assist'), /KO/);
  const other = setup(1);
  call(other);
  other.players[0].hp = 0;
  run(other, 1);
  assert.equal(other.roundResult.winner, 1);
  assert.equal(other.teams[0].assist, null);
  assert.equal(nextArmaxRound(other), true);
  assert.equal(other.teams[0].cooldown, 0);
  assert.equal(other.players[0].meter, 0);
});

test('Selek’s delayed beacon can be dismantled by a low attack without granting a hit', () => {
  const s = setup(6, { distance: 1.65 }),
    [p, foe] = s.players;
  call(s);
  run(s, 36);
  assert.equal(s.projectiles[0].assist, true);
  assert.equal(s.projectiles[0].ownerFighterId, roster[6].id);
  run(s, 1, {}, { attack: 'L', down: true });
  run(s, 28);
  assert.equal(s.projectiles.length, 0);
  assert.equal(damage(foe), 0);
  assert.equal(damage(p), 0);
  assert.equal(foe.meter, 0);
});

test('a live direct projectile keeps its owner and path through a voluntary exchange', () => {
  const s = setup(1, { lead: 0, teamMode: 'tag', opponent: 4 });
  const [source, foe] = s.players;
  source.x = -6;
  foe.x = 6;
  run(s, 1, { attack: 'S' });
  run(s, 46);
  assert.equal(s.projectiles.length, 1);
  const shot = s.projectiles[0],
    origin = shot.x;
  run(s, 1, { team: 'tag' });
  run(s, 17);
  assert.notEqual(s.players[0], source);
  assert.equal(shot.ownerFighterId, source.profile.id);
  assert.ok(Math.abs(shot.x - origin - 18 * shot.vx) < 1e-8);
  run(s, 40);
  assert.equal(damage(foe), 120);
  assert.equal(s.players[0].meter, 4);
  assert.equal(source.meter, 0);
  assert.match(s.lastEvent, /Mara Vey/);
});

test('a reserved trap remains owned by its originator and is not recalled by a different kit', () => {
  const s = setup(3, { lead: 6, teamMode: 'tag', distance: 4 });
  const source = s.players[0];
  run(s, 1, { attack: 'S' });
  run(s, 65);
  run(s, 1, { team: 'tag' });
  run(s, 41);
  const incoming = s.players[0];
  assert.equal(source.kit.devices, 1);
  assert.equal(incoming.kit.devices, 0);
  run(s, 1, { attack: 'S4' });
  run(s, 8);
  assert.equal(incoming.action, null);
  assert.equal(s.projectiles[0].ownerFighterId, source.profile.id);
  run(s, 1, { attack: 'S' });
  run(s, 60);
  assert.equal(s.projectiles.length, 2);
  assert.equal(source.kit.devices, 1);
  assert.equal(incoming.kit.devices, 1);
  assert.equal(s.projectiles[1].armed, 0);
});

test('CPU teams spend coordination on legal responses and local opponents never self-activate', () => {
  for (const teamMode of ['tag', 'assist']) {
    const s = setup(2, { mode: 'cpu', teamMode, distance: 4 });
    const p = s.players[1];
    p.hp = Math.floor(p.hp / 2);
    p.meter = 25;
    assert.equal(armaxCPUInput(s).team, teamMode);
    run(s, 1, {}, armaxCPUInput(s));
    assert.equal(p.meter, 0);
    assert.ok(s.teams[1][teamMode]);
    assert.equal(armaxCPUInput(s).team, undefined);
    s.mode = 'local';
    assert.deepEqual(armaxCPUInput(s), {});
  }
});

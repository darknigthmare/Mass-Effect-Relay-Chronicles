import test from 'node:test';
import assert from 'node:assert/strict';
import { ARMAX_FIGHTERS as roster } from '../src/armax-data.js';
import { ARMAX_BOSSES } from '../src/armax-expansion-data.js';
import { createArmaxMatch, nextArmaxRound, pauseArmaxMatch, stepArmaxMatch } from '../src/armax-engine.js';
import { teamProfile, teamRefusal, TEAM_RULES } from '../src/armax-team.js';

const mirror = {
  fighters: [roster[0], roster[0]],
  partners: [roster[2], roster[2]],
  mode: 'local',
  teamMode: 'tag',
  repertoire: true,
};
const duel = (options = {}) => createArmaxMatch({ ...mirror, ...options });
const run = (s, n, a = {}, b = {}) => {
  for (let i = 0; i < n; i++) stepArmaxMatch(s, [a, b]);
};
function close(s) {
  s.players[0].x = 0;
  s.players[1].x = 0.7;
  return s;
}
function lethal(p) {
  Object.assign(p, { hp: 1, shield: 0, shieldDelay: 120 });
}
const tag = { team: 'tag' };

test('a team needs two distinct Nacre profiles per side, mirrors only across teams', () => {
  assert.doesNotThrow(() => duel());
  for (const options of [
    { partners: undefined },
    { partners: [roster[2]] },
    { partners: [roster[0], roster[2]] },
    { partners: [roster[2], ARMAX_BOSSES[0]] },
    { partners: [roster[2], { ...roster[4], assetAvailable: false }] },
    { teamMode: 'hybrid' },
    { mode: 'training' },
  ])
    assert.throws(() => duel(options), TypeError);
});

test('the team arbiter rejects the wrong profile, KO, guard, stun, airborne state or insufficient coordination', () => {
  const s = duel(),
    p = s.players[0];
  assert.match(teamRefusal(s, 0, 'assist'), /mode/);
  assert.match(teamRefusal(s, 0, 'tag'), /Coordination/);
  p.meter = 100;
  for (const [field, value] of Object.entries({ hitstun: 9, blockstun: 1, guarding: 'high', y: 0.15 })) {
    const original = p[field];
    p[field] = value;
    assert.ok(teamRefusal(s, 0, 'tag'));
    assert.ok(teamRefusal(s, 0, 'taunt'));
    p[field] = original;
  }
  s.teams[0].partner.hp = 0;
  run(s, 1, tag);
  assert.equal(p.meter, 100);
  assert.equal(s.teams[0].tag, null);
  assert.match(s.lastEvent, /KO/);
  assert.equal(teamRefusal(s, 0, 'taunt'), '');
});

test('the transfer is atomic at 18, locks both fighters through 42, shares only coordination and never ticks bench shields', () => {
  const s = duel(),
    team = s.teams[0],
    lead = s.players[0],
    other = team.partner;
  Object.assign(lead, { meter: 150, hp: 741, shield: 110, shieldDelay: 100 });
  lead.kit.salvos = 1;
  lead.kit.slow = 90;
  Object.assign(other, { hp: 777, shield: 99, shieldDelay: 0 });
  run(s, 1, { team: 'tag', attack: 'super' });
  assert.equal(lead.meter, 125);
  assert.equal(team.tag.frame, 1);
  run(s, 16, { right: true, attack: 'L' });
  assert.equal(s.players[0], lead);
  assert.equal(other.shield, 99);
  assert.equal(other.hp, 777);
  run(s, 1);
  assert.equal(team.tag.frame, 18);
  assert.equal(team.partner, lead);
  assert.equal(s.players[0], other);
  assert.equal(other.meter, 125);
  assert.equal(other.shield, 100);
  assert.equal(lead.meter, 0);
  assert.equal(other.x, -2.25);
  run(s, 24, { right: true });
  assert.equal(team.tag, null);
  assert.equal(team.cooldown, 180);
  assert.equal(other.action, null);
  assert.equal(other.x, -2.25);
  run(s, 1, { attack: 'super' });
  assert.equal(other.meter, 25);
  run(s, 100);
  assert.equal(lead.hp, 741);
  assert.equal(lead.shield, 110);
  assert.equal(lead.shieldDelay, 0);
  assert.equal(lead.kit.slow, 0);
  assert.equal(lead.kit.salvos, 1);
  assert.match(teamRefusal(s, 0, 'tag'), /récupération/);
});

test('only the last five steps of entry buffer the next attack', () => {
  for (const frame of [37, 38, 42]) {
    const s = duel();
    s.players[0].meter = 25;
    run(s, 1, tag);
    run(s, frame - 2);
    run(s, 1, { attack: 'M' });
    run(s, 42 - frame);
    assert.equal(s.players[0].action, null);
    run(s, 1);
    assert.equal(s.players[0].action?.kind, frame === 37 ? undefined : 'M');
  }
});

test('a contact at 17 cancels withdrawal without refund, at 18 it hits the incoming member', () => {
  for (const frame of [17, 18, 19]) {
    const s = close(duel()),
      team = s.teams[0],
      lead = s.players[0],
      other = team.partner;
    lead.meter = 100;
    run(s, 1, tag);
    run(s, frame - 8);
    run(s, 1, {}, { attack: 'L' });
    run(s, 6);
    const victim = frame < 18 ? lead : other;
    assert.equal(s.players[0], victim);
    assert.equal(victim.shield, victim.profile.shield - 45);
    assert.equal(victim.meter, 80);
    assert.equal(team.partner.meter, 0);
    assert.equal(team.partner.shield, team.partner.profile.shield);
    if (frame === 17) {
      assert.equal(team.tag, null);
      assert.equal(team.cooldown, TEAM_RULES.tagCooldown);
    }
    const before = structuredClone(team);
    run(s, 6);
    assert.deepEqual(team, before);
  }
});

test('two active KOs substitute both survivors without meter or cooldown; no survivor loses, both out draws', () => {
  for (const survivors of [
    [1, 1],
    [1, 0],
    [0, 1],
    [0, 0],
  ]) {
    const s = close(duel());
    for (const [i, team] of s.teams.entries()) {
      lethal(s.players[i]);
      team.cooldown = 77;
      if (!survivors[i]) team.partner.hp = 0;
    }
    run(s, 1, { attack: 'L' }, { attack: 'L' });
    run(s, 6);
    if (survivors.every(Boolean)) {
      assert.equal(s.phase, 'playing');
      for (const [side, team] of s.teams.entries()) {
        assert.equal(team.tag.forced, true);
        assert.equal(team.tag.frame, 18);
        assert.equal(team.partner.hp, 0);
        assert.equal(s.players[side].profile.id, roster[2].id);
        assert.equal(s.players[side].meter, 13);
      }
      assert.deepEqual(s.wins, [0, 0]);
    } else {
      assert.equal(s.phase, 'round-over');
      assert.equal(s.roundResult.winner, survivors[0] ? 0 : survivors[1] ? 1 : null);
      assert.equal(s.roundResult.reason, survivors.some(Boolean) ? 'KO' : 'double_KO');
    }
  }
});

test('a lethal trap on the first contact of a grab never transfers the pending throw to the survivor', () => {
  const s = duel({ fighters: [roster[3], roster[0]], repertoire: false });
  s.players[0].x = 0;
  run(s, 1, { attack: 'S' });
  run(s, 59);
  assert.equal(s.projectiles[0].armed, 0);
  run(s, 1, { attack: 'throw' });
  run(s, 4);
  s.players[1].x = 0.7;
  lethal(s.players[1]);
  run(s, 1);
  assert.ok(s.teams[1].tag.forced);
  assert.equal(s.throwPending, null);
  run(s, 40);
  assert.equal(s.players[1].shield, s.players[1].profile.shield);
});

test('timeout counts both HP and shield ratios in tag, and a KO reserve has zero remaining protection', () => {
  for (const teamMode of ['tag', 'assist']) {
    const s = duel({ teamMode });
    s.roundFrames = 1;
    s.players[0].hp -= 5;
    s.teams[1].partner.hp -= 200;
    run(s, 1);
    assert.equal(s.roundResult.winner, teamMode === 'tag' ? 0 : 1);
  }
  const unequal = duel({ partners: [roster[4], roster[8]] });
  // 2060 / 2300 < 1650 / 1800 despite more absolute life on the left.
  unequal.teams[0].partner.hp -= 240;
  unequal.teams[1].partner.hp -= 150;
  unequal.roundFrames = 1;
  run(unequal, 1);
  assert.equal(unequal.roundResult.winner, 1);
  const shield = duel();
  shield.teams[1].partner.shield -= 10;
  shield.roundFrames = 1;
  run(shield, 1);
  assert.equal(shield.roundResult.winner, 0);
  const knocked = duel();
  knocked.teams[0].partner.hp = 0;
  knocked.players[1].hp = 100;
  knocked.roundFrames = 1;
  run(knocked, 1);
  assert.equal(knocked.roundResult.winner, 1);
});

test('the next round restores original order, full profiles and empty resources after a transfer', () => {
  const s = duel();
  s.players[0].meter = 90;
  run(s, 1, tag);
  run(s, 49);
  s.teams[0].partner.hp = 0;
  s.teams[0].partner.kit.salvos = 0;
  s.roundFrames = 1;
  run(s, 1);
  assert.equal(nextArmaxRound(s), true);
  const p = s.players[0],
    team = s.teams[0];
  assert.equal(team.partner.profile.id, roster[2].id);
  assert.equal(p.profile.id, roster[0].id);
  assert.equal(p.hp, p.profile.life);
  assert.equal(p.shield, p.profile.shield);
  assert.equal(p.kit.salvos, 3);
  assert.equal(p.meter, 0);
  assert.equal(team.cooldown, 0);
  assert.equal(team.tag, null);
});

test('ten personal taunts last 12 + 30 + 18 steps in duels and grant no free meter or shields', () => {
  for (const profile of roster) {
    const s = createArmaxMatch({ fighters: [profile, roster[0]], mode: 'training' });
    const p = s.players[0],
      line = teamProfile(profile.id).taunt.line;
    p.shield = 5;
    p.shieldDelay = 300;
    run(s, 1, { team: 'taunt' });
    assert.equal(p.action.line, line);
    assert.equal(p.action.name, teamProfile(profile.id).taunt.name);
    assert.ok(s.lastEvent.includes(line));
    run(s, 58, { right: true });
    assert.equal(p.action.frame, 59);
    run(s, 1);
    assert.equal(p.action, null);
    assert.equal(p.x, -2.25);
    assert.equal(p.meter, 0);
    assert.equal(p.shield, 5);
  }
});

test('taunts can be hit, freeze on pause and only the last six steps retain an attack', () => {
  const s = close(duel());
  run(s, 1, { team: 'taunt' }, { attack: 'L' });
  run(s, 6);
  assert.equal(s.players[0].action, null);
  assert.ok(s.players[0].hitstun > 0);
  for (const frame of [54, 55, 60]) {
    const d = duel();
    run(d, 1, { team: 'taunt' });
    pauseArmaxMatch(d, true);
    run(d, 20);
    pauseArmaxMatch(d, false);
    run(d, frame - 2);
    run(d, 1, { attack: 'L' });
    run(d, 60 - frame);
    assert.equal(d.players[0].action, null);
    run(d, 1);
    assert.equal(d.players[0].action?.kind, frame === 54 ? undefined : 'L');
  }
});

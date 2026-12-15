import test from 'node:test';
import assert from 'node:assert/strict';
import { ARMAX_FIGHTERS as roster } from '../src/armax-data.js';
import {
  createArmaxMatch,
  stepArmaxMatch,
  pauseArmaxMatch,
  requestArmaxFinisher,
  skipArmaxFinisher,
  armaxCPUInput,
  ARMAX_RULES,
} from '../src/armax-engine.js';
import { teamRefusal, TEAM_RULES, canTeamFinish } from '../src/armax-team.js';

function setup(options = {}) {
  const s = createArmaxMatch({
    fighters: [roster[0], roster[0]],
    partners: [roster[1], roster[1]],
    mode: 'local',
    teamMode: 'hybrid',
    repertoire: true,
    ...options,
  });
  s.players[0].x = 0;
  s.players[1].x = 0.8;
  for (const p of s.players) p.meter = 200;
  return s;
}
const run = (s, n, a = {}, b = {}) => {
  for (let i = 0; i < n; i++) stepArmaxMatch(s, [a, b]);
};
const duo = { team: 'duo' };
const open = (s) => {
  run(s, 1, duo);
  run(s, 18);
};
const damage = (p) => p.profile.life + p.profile.shield - p.hp - p.shield;
const weak = (p, hp = 1) => Object.assign(p, { hp, shield: 0, shieldDelay: 300 });

test('each of the 90 ordered pairs can complete the common choreography, keeping the original lead and one combo slot', () => {
  for (const lead of roster)
    for (const partner of roster) {
      if (lead.id === partner.id) continue;
      for (const repertoire of [false, true]) {
        const s = setup({
          teamMode: repertoire ? 'hybrid' : 'tag',
          repertoire,
          fighters: [lead, roster[0]],
          partners: [partner, roster[2]],
        });
        const [p, foe] = s.players,
          t = s.teams[0],
          bench = t.partner;
        open(s);
        assert.equal(s.duo.owner, 0);
        run(s, TEAM_RULES.duoDuration);
        assert.equal(s.duo, null);
        assert.equal(p, s.players[0]);
        assert.equal(bench, t.partner);
        assert.equal(p.action, null);
        assert.equal(t.duo, null);
        assert.equal(t.cooldown, 600);
        assert.equal(damage(foe), 360);
        assert.equal(foe.combo.damage, 360);
        assert.equal(foe.combo.count, 1);
        assert.deepEqual(foe.combo.moves, ['duo']);
        assert.deepEqual([p.meter, foe.meter, bench.meter], [0, 200, 0]);
      }
    }
});

test('18 vulnerable startup steps, single debit, then real partner and leader damage at 24 and 48, release at 72', () => {
  const s = setup(),
    t = s.teams[0],
    [p, foe] = s.players;
  p.meter = 300;
  run(s, 1, { team: 'duo', attack: 'super' });
  assert.equal(p.action.kind, 'super');
  assert.ok(p.action.duo);
  assert.equal(p.meter, 100);
  run(s, 17, duo);
  assert.equal(t.duo.frame, 18);
  assert.equal(s.duo, null);
  assert.equal(damage(foe), 0);
  run(s, 1);
  assert.equal(s.duo.frame, 0);
  assert.equal(t.duo.phase, 'partner');
  assert.equal(damage(foe), 72);
  assert.equal(t.partner.x, p.x - 1.25);
  assert.equal(t.partner.facing, p.facing);
  run(s, 23);
  assert.equal(damage(foe), 72);
  run(s, 1);
  assert.equal(t.duo.frame, 24);
  assert.equal(damage(foe), 180);
  assert.ok(s.lastEvent.includes(t.partner.profile.name));
  run(s, 23);
  assert.equal(t.duo.phase, 'lead');
  assert.equal(damage(foe), 180);
  run(s, 1);
  assert.equal(damage(foe), 360);
  assert.ok(s.lastEvent.includes(p.profile.name));
  run(s, 23);
  assert.equal(t.duo.phase, 'exit');
  assert.equal(t.duo.frame, s.duo.frame);
  run(s, 1);
  assert.equal(s.duo, null);
  assert.equal(p.meter, 100);
  run(s, 1, { attack: 'L' });
  assert.equal(p.action.kind, 'L');
});

test('both actors, partner calls, traps, buffs, input buffers and clocks freeze together, including in a paused replay', () => {
  const s = setup({ mode: 'cpu', fighters: [roster[0], roster[6]] });
  const [lead, foe] = s.players;
  foe.x = 5;
  run(s, 1, {}, { attack: 'S' });
  run(s, 60);
  assert.equal(s.projectiles.length, 1);
  foe.x = 0.8;
  lead.kit.slow = 99;
  s.teams[1].partner.kit.cooldown = 175;
  run(s, 1, duo, { team: 'assist' });
  run(s, 18);
  assert.ok(s.duo);
  s.hitstop = 3;
  const snapshot = () => structuredClone([s.frame, s.roundFrames, s.hitstop, s.projectiles, s.teams[1], lead.kit]);
  const frozen = snapshot();
  for (const side of [0, 1])
    for (const order of ['tag', 'assist', 'duo', 'taunt']) assert.ok(teamRefusal(s, side, order));
  pauseArmaxMatch(s);
  const paused = structuredClone(s);
  run(s, 20);
  assert.deepEqual(s, paused);
  pauseArmaxMatch(s, false);
  assert.deepEqual(armaxCPUInput(s), {});
  const replay = JSON.parse(JSON.stringify(s));
  for (let i = 0; i < 72; i++) {
    for (const match of [s, replay]) run(match, 1, { attack: 'M', right: true }, { team: 'tag' });
    assert.deepEqual(snapshot(), frozen);
    assert.deepEqual(s.duo, replay.duo);
    assert.deepEqual(s.teams[0].duo, replay.teams[0].duo);
  }
  assert.equal(lead.buffer, null);
  assert.equal(foe.buffer, null);
  assert.equal(lead.x, 0);
  assert.equal(s.duo, null);
  run(s, 4);
  assert.equal(s.frame, frozen[0] + 1);
  assert.equal(s.projectiles[0].life, frozen[3][0].life - 1);
  assert.equal(s.teams[1].assist.frame, 20);
  assert.equal(lead.action, null);
});

test('low or high guard absorbs all but standard super chip; a whiff, an airborne target or interruption never starts a sequence', () => {
  for (const mode of ['high', 'low', 'miss', 'air', 'hit']) {
    const s = setup(),
      [p, foe] = s.players;
    if (mode === 'miss') foe.x = TEAM_RULES.duoRange + 0.05;
    const input =
      mode === 'air'
        ? { jump: true }
        : mode === 'hit'
          ? { attack: 'L' }
          : mode === 'miss'
            ? {}
            : { guard: true, down: mode === 'low' };
    run(s, 1, duo, input);
    let recovery = false;
    for (let i = 0; i < 54; i++) {
      run(s, 1, {}, input.guard ? input : {});
      assert.equal(s.duo, null);
      recovery ||= s.teams[0].duo?.phase === 'recovery';
    }
    assert.equal(recovery, mode !== 'hit');
    assert.equal(s.teams[0].duo, null);
    assert.ok(s.teams[0].cooldown > 0);
    assert.equal(damage(foe), input.guard ? 18 : 0);
    assert.equal(p.meter, mode === 'hit' ? 5 : 0);
    assert.equal(damage(p), mode === 'hit' ? 45 : 0);
  }
});

test('jumping on first active contact avoids either side equally, and two simultaneous openers trade without a sequence', () => {
  for (const side of [0, 1]) {
    const s = setup();
    run(s, 1, side ? {} : duo, side ? duo : {});
    run(s, 17);
    run(s, 1, side ? { jump: true } : {}, side ? {} : { jump: true });
    run(s, 4);
    assert.equal(damage(s.players[1 - side]), 0);
    assert.equal(s.duo, null);
  }
  const s = setup();
  run(s, 1, duo, duo);
  run(s, 18);
  assert.equal(s.duo, null);
  for (const side of [0, 1]) {
    assert.equal(damage(s.players[side]), 72);
    assert.equal(s.players[side].meter, 0);
    assert.equal(s.teams[side].cooldown, TEAM_RULES.duoCooldown);
  }
});

test('the existing combo denominator, distinct-move rule and six-action cap apply exactly once to a duo', () => {
  for (const previous of [['L'], ['L', 'H', 'M', 'S', 'jH', 'jM'], ['duo']]) {
    const s = setup(),
      foe = s.players[1];
    foe.hitstun = 50;
    foe.combo = { owner: 0, moves: [...previous], count: previous.length, damage: 60, gains: [23, 29] };
    open(s);
    const allowed = previous[0] === 'L' && previous.length === 1;
    assert.equal(!!s.duo, allowed);
    const expected = allowed ? Math.floor(360 * ARMAX_RULES.comboScaling[1]) : 0;
    if (allowed) run(s, 72);
    assert.equal(damage(foe), expected);
    assert.equal(foe.combo.count, previous.length + Number(allowed));
    assert.equal(foe.combo.damage, 60 + expected);
    assert.deepEqual(foe.combo.gains, [23, 29]);
  }
});

test('a KO on the opener cannot redirect the rest of the attack to a fresh reserve', () => {
  const s = setup(),
    rescue = s.teams[1].partner;
  weak(s.players[1]);
  open(s);
  assert.equal(s.players[1], rescue);
  assert.ok(s.teams[1].tag.forced);
  for (let i = 0; i < 95; i++) {
    run(s, 1);
    assert.equal(s.duo, null);
  }
  assert.equal(damage(rescue), 0);
  assert.equal(s.teams[0].duo, null);
});

test('the last tick of a round can confirm, resolves the sequence once and gives priority to a final KO over timeout', () => {
  for (const final of [true, false]) {
    const s = setup();
    s.roundFrames = 19;
    s.wins[0] = 1;
    if (final) {
      weak(s.players[1], 95);
      s.teams[1].partner.hp = 0;
    }
    open(s);
    assert.equal(s.roundFrames, 0);
    assert.ok(s.duo);
    run(s, 24);
    if (final) assert.equal(s.players[1].hp, 1);
    run(s, 47);
    assert.equal(s.result, null);
    assert.equal(s.phase, 'playing');
    run(s, 1);
    assert.equal(s.phase, 'match-over');
    assert.equal(s.result.reason, final ? 'KO_final' : 'temps_ecoule');
    assert.equal(s.result.winner, 0);
    assert.equal(s.duo, null);
    assert.equal(canTeamFinish(s), final);
  }
});

test('unavailable moves never debit, including wrong mode, absent meter, guard, recovery and KO', () => {
  for (const reason of ['mode', 'meter', 'guard', 'dead', 'cooldown']) {
    const s = setup({ teamMode: reason === 'mode' ? 'assist' : 'hybrid' }),
      p = s.players[0];
    if (reason === 'meter') p.meter = 199;
    if (reason === 'guard') p.guarding = 'high';
    if (reason === 'dead') s.teams[0].partner.hp = 0;
    if (reason === 'cooldown') s.teams[0].cooldown = 60;
    const before = p.meter,
      refusal = teamRefusal(s, 0, 'duo');
    assert.ok(refusal);
    run(s, 1, duo);
    assert.equal(s.teams[0].duo, null);
    assert.equal(p.meter, before);
    assert.ok(s.lastEvent.includes(refusal));
  }
});

function finish(mode, side = 0, alive = true) {
  const s = setup({ teamMode: mode });
  s.wins[side] = 1;
  s.players[1 - side].hp = 0;
  s.teams[1 - side].partner.hp = 0;
  if (!alive) s.teams[side].partner.hp = 0;
  run(s, 1);
  return s;
}

test('coordinated finish is a single, optional presentation for a living team with no impact on the final result', () => {
  for (const mode of ['tag', 'assist', 'hybrid'])
    for (const side of [0, 1]) {
      const s = finish(mode, side);
      const outcome = () => structuredClone([s.players, s.teams, s.result, s.wins, s.roundFrames, s.frame]);
      const before = outcome();
      assert.equal(s.finisherWindow, 120);
      assert.ok(canTeamFinish(s));
      run(s, 119);
      assert.ok(requestArmaxFinisher(s));
      assert.equal(s.teamFinisher.name, 'Neutralisation coordonnée');
      assert.equal(s.teamFinisher.owner, side);
      assert.equal(s.finisherWindow, 0);
      assert.equal(s.finisherFrames, TEAM_RULES.teamFinisherDuration);
      assert.equal(requestArmaxFinisher(s), false);
      run(s, 60);
      pauseArmaxMatch(s);
      run(s, 90);
      assert.equal(s.teamFinisher.frame, 60);
      pauseArmaxMatch(s, false);
      if (side === 1) skipArmaxFinisher(s);
      else run(s, 60);
      assert.equal(s.teamFinisher, null);
      assert.equal(s.finisherFrames, 0);
      assert.equal(requestArmaxFinisher(s), false);
      assert.deepEqual(outcome(), before);
    }
});

test('a KO partner falls back to the individual finisher, while a draw, timeout, non-final KO or expired window allows none', () => {
  const solo = finish('hybrid', 0, false);
  assert.equal(canTeamFinish(solo), false);
  assert.ok(requestArmaxFinisher(solo));
  assert.equal(solo.teamFinisher, null);
  assert.ok(solo.finisherFrames);
  const expired = finish('hybrid');
  run(expired, 120);
  const timeout = setup();
  timeout.wins[0] = 1;
  timeout.players[1].hp--;
  timeout.roundFrames = 1;
  run(timeout, 1);
  const draw = setup(),
    early = setup();
  for (const s of [draw, early]) {
    if (s === draw) s.players[0].hp = s.teams[0].partner.hp = 0;
    s.players[1].hp = s.teams[1].partner.hp = 0;
    run(s, 1);
  }
  for (const s of [draw, early, expired, timeout]) {
    assert.equal(canTeamFinish(s), false);
    assert.equal(requestArmaxFinisher(s), false);
  }
});

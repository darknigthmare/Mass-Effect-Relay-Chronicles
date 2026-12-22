// Deterministic endurance check. Only ordinary controls enter the duel.
// Test each ordering of player + partner on both sides of a hybrid match.
import assert from 'node:assert/strict';
import { ARMAX_FIGHTERS as fighters, ARMAX_STAGES } from '../src/armax-data.js';
import { createArmaxMatch, nextArmaxRound, stepArmaxMatch } from '../src/armax-engine.js';
import { createArmaxOpponent } from '../src/armax-difficulty.js';
import { teamRefusal } from '../src/armax-team.js';
import { createArmaxRecorder, createArmaxReplay, ARMAX_REPLAY_LIMIT } from '../src/armax-replay.js';

function exercise(state, turn) {
  const [p, q] = state.players;
  if (state.duo || state.hitstop || p.action || p.hitstun || p.blockstun) return {};
  const dx = q.x - p.x;
  if (Math.abs(dx) > 1.08) return { left: dx < 0, right: dx > 0 };
  if (!teamRefusal(state, 0, 'duo')) return { team: 'duo' };
  if (state.round === 1 && p.meter < 100 && !teamRefusal(state, 0, 'assist')) return { team: 'assist' };
  if (state.round > 1 && p.hp < p.profile.life / 2 && !teamRefusal(state, 0, 'tag')) return { team: 'tag' };
  if (state.frame % 4) return {};
  return { attack: ['L', 'H', 'M', 'H'][turn % 4], down: turn % 3 === 0 };
}

function run(i, j, difficulty, repertoire, stats) {
  const next = (k) => fighters[(k + 2) % fighters.length];
  const state = createArmaxMatch({
    mode: 'cpu',
    fighters: [fighters[i], next(j)],
    partners: [fighters[j], next(i)],
    teamMode: 'hybrid',
    repertoire,
  });
  const recorder = createArmaxRecorder(state, {
    mode: 'cpu',
    difficulty,
    stage: ARMAX_STAGES[(i + j) % ARMAX_STAGES.length].id,
  });
  const ai = createArmaxOpponent(difficulty);
  let turn = 0,
    clip;
  for (let n = 0; n < ARMAX_REPLAY_LIMIT && !clip; n++) {
    if (state.phase === 'round-over') {
      for (let wait = 0; wait < 15; wait++) stepArmaxMatch(state);
      assert.ok(nextArmaxRound(state));
    }
    const input = exercise(state, turn);
    if (input.attack) turn++;
    const commands = [input, ai(state)];
    const before = state.duo;
    const previous = state.teams.map((team) => team.assist?.id);
    stepArmaxMatch(state, commands);
    if (state.duo && !before) stats.confirmedDuos++;
    for (const [side, team] of state.teams.entries()) {
      assert.ok(state.players[side].hp >= 0 && team.partner.hp >= 0);
      assert.ok(!team.tag || !team.assist);
      if (team.assist && previous[side] !== team.assist.id) stats.assists++;
    }
    clip = recorder.capture(commands);
  }
  assert.ok(clip, 'Duel inachevé ' + fighters[i].name + ' / ' + fighters[j].name + ' ' + difficulty);
  const replay = createArmaxReplay(clip);
  replay.seek(clip.length);
  assert.ok(replay.verified, replay.error);
  // A backward seek crosses the round boundary and uses an actual cached
  // checkpoint. A second seek must still reach the exact final state.
  replay.seek(clip.rounds.at(-1).start - 1);
  assert.equal(replay.state.phase, 'round-over');
  replay.seek(clip.length);
  assert.ok(replay.verified, replay.error);
  stats.duels++;
  stats.rounds += state.round;
  stats.steps += clip.length;
  stats.exactReplays += 2;
}

const reports = [];
for (const difficulty of ['easy', 'standard', 'veteran'])
  for (const repertoire of [false, true]) {
    const stats = {
      difficulty,
      repertoire,
      duels: 0,
      rounds: 0,
      steps: 0,
      confirmedDuos: 0,
      assists: 0,
      exactReplays: 0,
    };
    for (let i = 0; i < fighters.length; i++)
      for (let j = 0; j < fighters.length; j++) if (i !== j) run(i, j, difficulty, repertoire, stats);
    assert.equal(stats.duels, fighters.length * (fighters.length - 1));
    reports.push(stats);
  }
console.log(JSON.stringify(reports, null, 2));

import test from 'node:test';
import assert from 'node:assert/strict';
import { ARMAX_FIGHTERS, ARMAX_STAGES } from '../src/armax-data.js';
import { ARMAX_BOSSES } from '../src/armax-expansion-data.js';
import { createArmaxOpponent } from '../src/armax-difficulty.js';
import { createArmaxMatch, nextArmaxRound, pauseArmaxMatch, stepArmaxMatch } from '../src/armax-engine.js';
import { ARMAX_REPLAY_LIMIT, createArmaxRecorder, createArmaxReplay } from '../src/armax-replay.js';

const fighters = ARMAX_FIGHTERS.slice(0, 2);
const partners = ARMAX_FIGHTERS.slice(2, 4);
const selection = (mode) => ({ mode, stage: ARMAX_STAGES[2].id, difficulty: 'veteran' });

// Play real duels. No direct edits to HP, meter, timers or final scores.
function play({ teamMode = null, mode = 'local', repertoire = false, draw = false, pause = false, opening } = {}) {
  const state = createArmaxMatch({ fighters, partners, mode, teamMode, repertoire });
  const options = selection(mode);
  const recorder = createArmaxRecorder(state, options);
  options.stage = ARMAX_STAGES[3].id;
  const opponent = createArmaxOpponent('veteran');
  const samples = new Map();
  const events = new Set();
  for (let position = 1; position <= 25000; position++) {
    if (state.phase === 'round-over') {
      for (let i = 0; i < 173; i++) stepArmaxMatch(state);
      assert.ok(nextArmaxRound(state));
    }
    const [player, enemy] = state.players;
    const distance = enemy.x - player.x;
    const near = Math.abs(distance) < (teamMode === 'hybrid' ? 1.02 : 1.42);
    const input = { left: distance < 0, right: distance > 0 };
    if (near && !player.action) {
      input.attack = teamMode === 'hybrid' ? 'L' : 'H';
      if (teamMode && !state.teams[0].cooldown && player.meter >= (teamMode === 'hybrid' ? 200 : 25))
        input.team = teamMode === 'hybrid' ? 'duo' : teamMode;
    }
    if (pause && state.hitstop && !events.has('pause')) input.attack = 'S';
    const scripted = opening?.(position);
    const inputs = scripted ?? (draw && state.round === 1 ? [{}, {}] : [input, mode === 'cpu' ? opponent(state) : {}]);
    stepArmaxMatch(state, inputs);
    const clip = recorder.capture(inputs);
    input.attack = 'throw'; // Mutating a consumed command must have no effect.
    if (scripted || state.phase !== 'playing' || position % 431 === 0 || position === 1)
      samples.set(position, structuredClone(state));
    for (const kind of ['tag', 'assist', 'duo']) {
      if (state.teams?.[0][kind] && !events.has(kind)) {
        events.add(kind);
        samples.set(position, structuredClone(state));
      }
    }
    if (state.duo?.frame === 29) samples.set(position, structuredClone(state));
    if (pause && !events.has('pause') && state.hitstop && player.buffer) {
      events.add('pause');
      samples.set(position, structuredClone(state));
      pauseArmaxMatch(state, true);
      recorder.pause();
      stepArmaxMatch(state);
      assert.equal(recorder.capture([{}, {}]), null);
      pauseArmaxMatch(state, false);
    } else if (pause && events.has('pause') && state.hitstop && !events.has('after-pause')) {
      samples.set(position, structuredClone(state));
      events.add('after-pause');
    }
    if (clip) {
      assert.equal(clip.length, position);
      assert.equal(recorder.capture(inputs), null);
      return { clip, samples, events, state };
    }
  }
  assert.fail('Le duel de test ne s’est pas conclu dans le nombre de pas prévu.');
}

test('les relectures restent réservées aux duels libres de Nacre commencés au premier pas', () => {
  const state = createArmaxMatch({ fighters });
  for (const mode of ['campaign', 'boss', 'enemy', 'rush', 'tournament', 'training', 'local'])
    assert.equal(createArmaxRecorder(state, selection(mode)), null);
  const boss = createArmaxMatch({ fighters: [fighters[0], ARMAX_BOSSES[0]] });
  assert.equal(createArmaxRecorder(boss, selection('cpu')), null);
  stepArmaxMatch(state);
  assert.equal(createArmaxRecorder(state, selection('cpu')), null);
});

test('les entrées des deux côtés reproduisent chaque format, les relais, les soutiens et les duos', () => {
  for (const mode of ['cpu', 'local']) for (const teamMode of [null, 'tag', 'assist', 'hybrid']) {
    for (const repertoire of [false, true]) {
      const { clip, samples, events, state } = play({ mode, teamMode, repertoire });
      assert.equal(clip.selection.stage, ARMAX_STAGES[2].id);
      if (teamMode) assert.equal(clip.selection.partner, partners[0].id);
      if (teamMode && mode === 'local') assert.ok(events.has(teamMode === 'hybrid' ? 'duo' : teamMode));
      const replay = createArmaxReplay(clip);
      replay.seek(clip.length);
      assert.equal(replay.error, '');
      assert.equal(replay.verified, true);
      assert.deepEqual(replay.state, state);
      for (const [position, sample] of [...samples].reverse()) assert.deepEqual(replay.seek(position), sample);
      assert.equal(replay.verified, false);
      replay.seek(clip.length);
      assert.equal(replay.verified, true);
    }
  }
});

test('l’arrêt sur impact, la pause et une première manche nulle préservent les pas et la saisie', () => {
  const { clip, state, samples, events } = play({ draw: true, pause: true });
  assert.ok(events.has('after-pause'));
  assert.equal(clip.rounds.length, 3);
  assert.equal(clip.rounds[0].winner, null);
  assert.equal(clip.length, state.ticks - 2 * 173);
  const replay = createArmaxReplay(clip);
  for (const [position, sample] of samples) assert.deepEqual(replay.seek(position), sample);
  assert.equal(replay.round(2).round, 2);
  const start = replay.position;
  assert.equal(replay.step().ticks, clip.rounds[1].ticks + 2);
  assert.equal(replay.position, start + 1);
  assert.equal(replay.round(1).ticks, 0);
  replay.seek(clip.length + 1);
  assert.equal(replay.verified, true);
  replay.seek(-1);
  assert.equal(replay.position, 0);
  assert.deepEqual(replay.state, createArmaxMatch({ fighters, mode: 'local' }));
});

test('J1 et J2 conservent la direction initiale des mouvements et le maintien du spécial', () => {
  const { clip, samples } = play({
    repertoire: true,
    opening(position) {
      if (position === 1)
        return [{ attack: 'S3', motionFacing: -1, holdSpecial: true }, { attack: 'S', motionFacing: 1 }];
      if (position < 59) return [{ holdSpecial: true }, { guard: true, down: true }];
      if (position === 59) return [{}, {}];
      if (position === 60) return [{ jump: true }, { team: 'taunt' }];
    },
  });
  assert.equal(samples.get(1).players[0].action.facing, -1);
  assert.equal(samples.get(1).players[1].action.facing, 1);
  assert.equal(samples.get(60).players[1].action.kind, 'taunt');
  const replay = createArmaxReplay(clip);
  for (let i = 1; i <= 60; i++) assert.deepEqual(replay.step(), samples.get(i));
  replay.seek(clip.length);
  assert.ok(replay.verified);
});

test('une version incompatible ou une simulation divergente ne produit aucun bilan vérifié', () => {
  const { clip } = play();
  assert.ok(Object.isFrozen(clip.commands) && Object.isFrozen(clip.selection));
  for (const key of ['version', 'engine', 'content', 'ruleSetId', 'seed'])
    assert.throws(() => createArmaxReplay({ ...clip, [key]: 'inconnu' }), /incompatible/);
  assert.throws(() => createArmaxReplay({ ...clip, length: 2 }), /incomplète/);
  assert.throws(() => createArmaxReplay({ ...clip, selection: { ...clip.selection, player: 'x' } }), /indisponible/);
  for (const bad of [{ commands: clip.commands.map(() => 0) }, { final: '' }, { result: { winner: 1 } }]) {
    const replay = createArmaxReplay({ ...clip, ...bad });
    replay.seek(clip.length);
    assert.equal(replay.verified, false);
    assert.match(replay.error, /diffère/);
  }
});

test('les égalités ne permettent pas de dépasser le budget de quinze minutes ni de livrer un extrait', () => {
  const state = createArmaxMatch({ fighters, mode: 'local' });
  const recorder = createArmaxRecorder(state, selection('local'));
  const idle = [{}, {}];
  for (let i = 0; i <= ARMAX_REPLAY_LIMIT; i++) {
    if (state.phase === 'round-over') nextArmaxRound(state);
    stepArmaxMatch(state, idle);
    assert.equal(recorder.capture(idle), null);
  }
  assert.equal(recorder.overflow, true);
});

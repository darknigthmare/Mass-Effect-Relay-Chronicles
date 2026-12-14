// Free duels only. The engine is deterministic and the opponent's actual
// inputs travel with the recording, so no RNG or AI controller runs on replay.
import { ARMAX_FIGHTERS, ARMAX_STAGES } from './armax-data.js';
import { ARMAX_RULES, createArmaxMatch, nextArmaxRound, pauseArmaxMatch, stepArmaxMatch } from './armax-engine.js';

const VERSION = 1;
const ENGINE = 'RC-ARMAX-60Hz-v1';
const CONTENT = 'Nacre-26';
export const ARMAX_REPLAY_LIMIT = 15 * 60 * ARMAX_RULES.hz;
const checkpointInterval = 5 * ARMAX_RULES.hz;

// Two 15-bit controllers and one reset flag fit in a single positive integer.
// This bounds memory even for a long sequence of draws and never retains
// references to live controls. Motion facing is relative to the start of a move.
const attacks = [null, 'L', 'M', 'H', 'S', 'S2', 'S3', 'S4', 'super', 'throw'];
const teams = [null, 'taunt', 'assist', 'tag', 'duo'];
const resetInput = 1 << 30;

function pack(input = {}) {
  const attack = attacks.indexOf(input.attack ?? null);
  const team = teams.indexOf(input.team ?? null);
  if (attack < 0 || team < 0) return -1;
  return (input.left ? 1 : 0) | (input.right ? 2 : 0) | (input.down ? 4 : 0) |
    (input.guard ? 8 : 0) | (input.jump ? 16 : 0) | (input.holdSpecial ? 32 : 0) |
    (attack << 6) | (team << 10) | (input.motionFacing === 1 ? 8192 : input.motionFacing === -1 ? 16384 : 0);
}

function unpack(word) {
  return {
    left: !!(word & 1), right: !!(word & 2), down: !!(word & 4),
    guard: !!(word & 8), jump: !!(word & 16), holdSpecial: !!(word & 32),
    attack: attacks[(word >> 6) & 15], team: teams[(word >> 10) & 7],
    motionFacing: word & 8192 ? 1 : word & 16384 ? -1 : undefined,
  };
}

const available = (id) => ARMAX_FIGHTERS.find((p) => p.id === id && p.assetAvailable);
const stageExists = (id) => ARMAX_STAGES.some((s) => s.id === id && s.assetAvailable !== false);

export function createArmaxRecorder(state, selection) {
  if (!['cpu', 'local'].includes(selection?.mode) || state.mode !== selection.mode ||
    state.phase !== 'playing' || state.ticks !== 0 || !stageExists(selection.stage) ||
    state.players.some((p) => p.profile.encounter || !available(p.profile.id))) return null;

  // Keep the actual participants, including any lobby fallback for a partner.
  const setup = Object.freeze({
    ...selection, player: state.players[0].profile.id, opponent: state.players[1].profile.id,
    teamMode: state.teamMode ?? 'solo', rules: state.repertoire ? 'repertoire' : 'classic',
    ...(state.teams && { partner: state.teams[0].partner.profile.id, rivalPartner: state.teams[1].partner.profile.id }),
  });
  const commands = [];
  const rounds = [];
  let ticks = 0, reset = false, stopped = false, overflow = false;
  return {
    get overflow() { return overflow; },
    pause() { reset = true; },
    // Called immediately after each step which started in 'playing', even
    // during hitstop. Time spent in menus and the finisher are not gameplay.
    capture(inputs) {
      if (stopped || state.paused || ticks === state.ticks) return null;
      if (commands.length === ARMAX_REPLAY_LIMIT) {
        overflow = stopped = true;
        return null;
      }
      const first = pack(inputs[0]), second = pack(inputs[1]);
      if (first < 0 || second < 0 || (rounds.length === state.round && ticks + 1 !== state.ticks)) {
        stopped = true;
        return null;
      }
      if (rounds.length < state.round) {
        // Between rounds the engine increments ticks while waiting for the
        // button. Restore that clock, but do not make the viewer wait.
        rounds.push({ start: commands.length ? commands.length + 1 : 0, ticks: state.ticks - 1 });
      }
      ticks = state.ticks;
      commands.push(first | (second << 15) | (reset ? resetInput : 0));
      reset = false;
      if (state.phase === 'playing') return null;
      const round = rounds.at(-1);
      Object.assign(round, { end: commands.length, ...state.roundResult });
      Object.freeze(round);
      if (state.phase !== 'match-over') return null;
      stopped = true;
      return Object.freeze({
        version: VERSION, engine: ENGINE, content: CONTENT, seed: null, ruleSetId: state.ruleSetId,
        selection: setup, rounds: Object.freeze(rounds), commands: Object.freeze(commands),
        length: commands.length, result: state.result, final: JSON.stringify(state),
      });
    },
  };
}

function initialState(clip) {
  if (clip?.version !== VERSION || clip.engine !== ENGINE || clip.content !== CONTENT || clip.seed !== null)
    throw new Error('Cette version de la relecture est incompatible avec le moteur ou les visuels de Nacre.');
  const setup = clip.selection;
  if (!Array.isArray(clip.commands) || !clip.length || clip.length !== clip.commands.length ||
    clip.length > ARMAX_REPLAY_LIMIT || !Array.isArray(clip.rounds) || clip.rounds[0]?.start !== 0 ||
    clip.rounds.at(-1)?.end !== clip.length || !['cpu', 'local'].includes(setup?.mode) ||
    !['classic', 'repertoire'].includes(setup.rules) || !['solo', 'assist', 'tag', 'hybrid'].includes(setup.teamMode))
    throw new Error('La relecture est incomplète.');
  const fighters = [available(setup.player), available(setup.opponent)];
  const teamMode = setup.teamMode === 'solo' ? null : setup.teamMode;
  const partners = teamMode ? [available(setup.partner), available(setup.rivalPartner)] : [];
  if (!stageExists(setup.stage) || [...fighters, ...partners].some((p) => !p))
    throw new Error('Un combattant ou une arène de cette relecture est indisponible.');
  const state = createArmaxMatch({ fighters, partners, mode: setup.mode, repertoire: setup.rules === 'repertoire', teamMode });
  if (state.ruleSetId !== clip.ruleSetId) throw new Error('Les règles de ce duel sont incompatibles avec la relecture.');
  return state;
}

export function createArmaxReplay(clip) {
  let state = initialState(clip), position = 0, error = '';
  // Cache only states reached by replaying the inputs. The recording itself
  // never supplies intermediate states that could mask a divergence on seek.
  const checkpoints = [structuredClone(state)];

  function advance() {
    if (state.phase === 'round-over') {
      const next = clip.rounds[state.round];
      if (next?.start !== position + 1 || !Number.isSafeInteger(next.ticks) ||
        next.ticks < state.ticks || !nextArmaxRound(state)) return false;
      state.ticks = next.ticks;
    }
    const word = clip.commands[position];
    if (state.phase !== 'playing' || !Number.isInteger(word) || word < 0 || word > 0x7fffffff) return false;
    if (word & resetInput) {
      pauseArmaxMatch(state);
      pauseArmaxMatch(state, false);
    }
    stepArmaxMatch(state, [unpack(word), unpack(word >> 15)]);
    position++;
    const expected = clip.rounds[state.round - 1];
    if (!expected || position > expected.end || (position === expected.end) !== !!state.roundResult) return false;
    if (state.roundResult && (expected.winner !== state.roundResult.winner || expected.reason !== state.roundResult.reason))
      return false;
    if (position === clip.length)
      return state.phase === 'match-over' && JSON.stringify(state.result) === JSON.stringify(clip.result) &&
        JSON.stringify(state) === clip.final;
    if (state.phase === 'match-over') return false;
    if (position % checkpointInterval === 0) checkpoints[position / checkpointInterval] = structuredClone(state);
    return true;
  }

  function seek(value) {
    if (error || !Number.isFinite(value)) return state;
    const target = Math.max(0, Math.min(clip.length, Math.trunc(value)));
    const index = Math.min(checkpoints.length - 1, Math.floor(target / checkpointInterval));
    if (target < position || index * checkpointInterval > position) {
      state = structuredClone(checkpoints[index]);
      position = index * checkpointInterval;
    }
    while (position < target) {
      if (!advance()) {
        error = 'Relecture interrompue. La simulation diffère du duel enregistré.';
        break;
      }
    }
    return state;
  }

  return {
    get state() { return state; },
    get position() { return position; },
    get verified() { return !error && position === clip.length; },
    get error() { return error; },
    seek,
    step: () => seek(position + 1),
    round: (number) => seek(clip.rounds[number - 1]?.start),
  };
}

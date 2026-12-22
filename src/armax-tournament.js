import { ARMAX_FIGHTERS, ARMAX_STAGES } from './armax-data.js';
import { ARMAX_RULES, armaxCPUInput, createArmaxMatch, nextArmaxRound, stepArmaxMatch } from './armax-engine.js';

export const ARMAX_TOURNAMENT_KEY = 'relay.armax.nacre.tournament.v1';
export const ARMAX_TOURNAMENT_SIZES = Object.freeze([4, 8, 16]);
const titles = ['Huitième de finale', 'Quart de finale', 'Demi-finale', 'Finale'];
export const armaxTournamentTitle = (tournament) => titles.at(tournament.round - tournament.stages.length);
const draw = (fighters) =>
  Array.from({ length: fighters.length / 2 }, (_, i) => ({
    fighters: fighters.slice(2 * i, 2 * i + 2),
    result: null,
  }));

function entrantsFor(lead, size, seed) {
  // The initial permutation preserves every eight-seat draw from lot 23.
  const roster = ARMAX_FIGHTERS;
  const entrants = roster.map((_, i) => roster[(lead + i * 3) % roster.length]);
  if (seed) {
    // Rotate the opening challenger so even a four-seat redraw changes.
    // Seeded Fisher-Yates fills the other seats, never touching J1.
    const challenger = 1 + (seed % (entrants.length - 1));
    [entrants[1], entrants[challenger]] = [entrants[challenger], entrants[1]];
    let random = Math.imul(seed, 0x9e3779b1) >>> 0;
    for (let i = entrants.length - 1; i > 2; i--) {
      random = (Math.imul(random, 1664525) + 1013904223) >>> 0;
      const j = 2 + Math.floor(((i - 1) * random) / 2 ** 32);
      [entrants[i], entrants[j]] = [entrants[j], entrants[i]];
    }
  }
  // The six mirrors share a kit, never a bracket seat. Place each opposite
  // its original so the pair can only meet in the final. Don't clone J1.
  const mirrors = entrants.slice(1, 1 + Math.max(0, size - roster.length));
  return entrants
    .slice(0, size)
    .concat(mirrors.map((fighter) => Object.freeze({ ...fighter, name: fighter.name + ' · Miroir', mirror: true })));
}

export function createArmaxTournament(fighterId, { repertoire = false, size = 8, seed = 0 } = {}) {
  const lead = ARMAX_FIGHTERS.findIndex((fighter) => fighter.id === fighterId);
  if (lead < 0) throw new TypeError('Combattant de Nacre inconnu');
  if (
    !ARMAX_TOURNAMENT_SIZES.includes(size) ||
    typeof repertoire !== 'boolean' ||
    !Number.isInteger(seed) ||
    seed < 0 ||
    seed > 0xffffffff
  )
    throw new TypeError('Tirage de Nacre invalide');
  const entrants = entrantsFor(lead, size, seed);
  const stages = [(lead + 5) % 10, lead, 10 + (lead % 9), 19].slice(-Math.log2(size));
  return {
    version: 1,
    ruleSetId: 'RC-ARMAX-0.1',
    difficulty: 'standard',
    fighterId,
    repertoire,
    size,
    seed,
    status: 'ready',
    round: 0,
    token: null,
    champion: null,
    stages: stages.map((index) => ARMAX_STAGES[index]),
    rounds: [draw(entrants)],
  };
}

export function redrawArmaxTournament(tournament) {
  if (tournament.status !== 'ready' || tournament.round !== 0) return false;
  const { fighterId, size, seed, repertoire } = tournament;
  Object.assign(tournament, createArmaxTournament(fighterId, { size, repertoire, seed: (seed + 1) >>> 0 }));
  return true;
}

export function armaxTournamentEncounter(tournament) {
  const { status, round, stages, rounds } = tournament;
  if (status !== 'ready' && status !== 'in-battle') return null;
  return { stageId: stages[round].id, title: armaxTournamentTitle(tournament), opponent: rounds[round][0].fighters[1] };
}

export function beginArmaxTournamentBattle(tournament) {
  if (tournament.status !== 'ready') return null;
  tournament.status = 'in-battle';
  // Object identity rejects results from other draws and cancelled loads.
  tournament.token = Object.freeze({ round: tournament.round });
  return tournament.token;
}

export function cancelArmaxTournamentBattle(tournament, token) {
  if (tournament.status !== 'in-battle' || tournament.token !== token) return false;
  tournament.status = 'ready';
  tournament.token = null;
  return true;
}

export function simulateArmaxTournamentDuel(fighters, repertoire, cpu = armaxCPUInput) {
  const state = createArmaxMatch({ fighters, repertoire });
  for (let step = 0; step < 120000 && state.round <= 8; step++) {
    // The CPU reads its fighter in the second seat. Stagger its decisions for
    // the reversed seat so the two bots don't constantly mirror each other.
    const reversed = {
      repertoire: state.repertoire,
      players: [state.players[1], state.players[0]],
      frame: state.frame + 33 * state.round,
      phase: state.phase,
      hitstop: state.hitstop,
      throwPending: state.throwPending,
    };
    stepArmaxMatch(state, [cpu(reversed), cpu(state)]);
    if (state.result) return state.result;
    if (state.phase === 'round-over') nextArmaxRound(state);
  }
  // Administrative qualification is reserved for stalled CPU-only matches.
  // Never turn a draw into a fictitious win, KO, or extra round point.
  return { winner: state.wins[1] > state.wins[0] ? 1 : 0, reason: 'limite_ia', wins: [...state.wins] };
}

function validResult(result) {
  if (!result || ![0, 1].includes(result.winner) || !['KO_final', 'temps_ecoule'].includes(result.reason)) return false;
  const { wins, winner } = result;
  return (
    Array.isArray(wins) &&
    wins.length === 2 &&
    wins[winner] === ARMAX_RULES.roundsToWin &&
    Number.isInteger(wins[1 - winner]) &&
    wins[1 - winner] >= 0 &&
    wins[1 - winner] < wins[winner]
  );
}

// A bracket is advanced one complete round at a time. The same rules rebuild
// the tree from saved scores, without running or trusting a second simulation.
function qualify(tournament, results) {
  const matches = tournament.rounds.at(-1);
  const winners = matches.map((match, i) => {
    match.result = results[i];
    return match.fighters[match.result.winner];
  });
  if (winners[0] !== tournament.rounds[0][0].fighters[0]) tournament.status = 'eliminated';
  else if (winners.length === 1) tournament.status = 'champion';
  else {
    tournament.round++;
    tournament.status = 'ready';
  }
  if (winners.length === 1) tournament.champion = winners[0];
  else tournament.rounds.push(draw(winners));
}

function finish(tournament, result) {
  tournament.token = null;
  // A loss or forfeit closes all remaining rounds, but keeps the player's
  // elimination round for the summary. Each CPU match runs only once.
  do {
    const scores = tournament.rounds
      .at(-1)
      .map((match, i) =>
        i === 0 && tournament.status !== 'eliminated'
          ? result
          : simulateArmaxTournamentDuel(match.fighters, tournament.repertoire),
      );
    qualify(tournament, scores);
  } while (tournament.status === 'eliminated' && !tournament.champion);
  return true;
}

export function commitArmaxTournamentResult(tournament, token, result) {
  if (tournament.status !== 'in-battle' || tournament.token !== token || !validResult(result)) return false;
  return finish(tournament, { winner: result.winner, reason: result.reason, wins: [...result.wins] });
}

export function forfeitArmaxTournament(tournament, token) {
  const beforeDuel = tournament.status === 'ready' && token == null;
  const duringDuel = tournament.status === 'in-battle' && token && tournament.token === token;
  if (!beforeDuel && !duringDuel) return false;
  return finish(tournament, { winner: 1, reason: 'forfait', wins: null });
}

const seat = (fighter) => (fighter.mirror ? 'mirror:' + fighter.id : fighter.id);

function snapshot(t) {
  return {
    version: t.version,
    ruleSetId: t.ruleSetId,
    difficulty: t.difficulty,
    fighterId: t.fighterId,
    size: t.size,
    seed: t.seed,
    repertoire: t.repertoire,
    status: t.status,
    round: t.round,
    champion: t.champion ? seat(t.champion) : null,
    rounds: t.rounds.map((matches) => matches.map((m) => ({ seats: m.fighters.map(seat), result: m.result }))),
  };
}

function validSavedScore(result, human) {
  if (!result || Object.keys(result).length !== 3) return false;
  const { reason, winner, wins } = result;
  if (reason === 'forfait') return human && winner === 1 && wins === null;
  if (reason !== 'limite_ia') return validResult(result);
  return (
    !human &&
    Array.isArray(wins) &&
    wins.length === 2 &&
    wins.every((score) => Number.isInteger(score) && score >= 0 && score < ARMAX_RULES.roundsToWin) &&
    winner === (wins[1] > wins[0] ? 1 : 0)
  );
}

export function parseArmaxTournamentSave(text) {
  try {
    if (typeof text !== 'string' || text.length > 8192) return null;
    const data = JSON.parse(text);
    if (data?.version !== 1 || !Array.isArray(data.rounds)) return null;
    const tournament = createArmaxTournament(data.fighterId, data);
    if (data.rounds.length < 1 || data.rounds.length > tournament.stages.length) return null;
    for (const [round, stored] of data.rounds.entries()) {
      const matches = tournament.rounds[round];
      if (!Array.isArray(stored) || stored.length !== matches.length) return null;
      const pending = data.status === 'ready' && round === data.rounds.length - 1;
      for (const [i, match] of matches.entries()) {
        const entry = stored[i];
        if (
          !entry ||
          Object.keys(entry).length !== 2 ||
          !Array.isArray(entry.seats) ||
          entry.seats.length !== 2 ||
          !match.fighters.every((f, side) => seat(f) === entry.seats[side])
        )
          return null;
        const human = i === 0 && tournament.status !== 'eliminated';
        if (pending ? entry.result !== null : !validSavedScore(entry.result, human)) return null;
      }
      if (!pending)
        qualify(
          tournament,
          stored.map((entry) => entry.result),
        );
    }
    // All other fields, including the champion and ruleset, are derived.
    const expected = snapshot(tournament);
    if (
      Object.keys(data).length !== Object.keys(expected).length ||
      Object.keys(expected).some((key) => key !== 'rounds' && expected[key] !== data[key]) ||
      data.rounds.length !== tournament.rounds.length
    )
      return null;
    return tournament;
  } catch {
    return null;
  }
}

export function saveArmaxTournament(storage, tournament) {
  try {
    if (tournament.token || tournament.status === 'in-battle') return false;
    const text = JSON.stringify(snapshot(tournament));
    if (!parseArmaxTournamentSave(text)) return false;
    storage.setItem(ARMAX_TOURNAMENT_KEY, text);
    return true;
  } catch {
    return false;
  }
}

export function loadArmaxTournament(storage) {
  try {
    return parseArmaxTournamentSave(storage.getItem(ARMAX_TOURNAMENT_KEY));
  } catch {
    return null;
  }
}

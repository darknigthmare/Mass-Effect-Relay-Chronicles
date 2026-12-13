import { ARMAX_FIGHTERS, ARMAX_STAGES } from './armax-data.js';
import { ARMAX_RULES, armaxCPUInput, createArmaxMatch, nextArmaxRound, stepArmaxMatch } from './armax-engine.js';

const titles = ['Quart de finale', 'Demi-finale', 'Finale'];
const draw = (fighters) =>
  Array.from({ length: fighters.length / 2 }, (_, i) => ({
    fighters: fighters.slice(2 * i, 2 * i + 2),
    result: null,
  }));

export function createArmaxTournament(fighterId, { repertoire = false } = {}) {
  const seed = ARMAX_FIGHTERS.findIndex((fighter) => fighter.id === fighterId);
  if (seed < 0) throw new TypeError('Combattant de Nacre inconnu');

  // Each of the ten lead fighters has a reproducible draw. The player always
  // occupies the first seat so the engine's winner index has the same meaning.
  const entrants = [0, 3, 6, 9, 2, 5, 8, 1].map((offset) => ARMAX_FIGHTERS[(seed + offset) % ARMAX_FIGHTERS.length]);
  return {
    fighterId,
    repertoire,
    status: 'ready',
    round: 0,
    token: null,
    champion: null,
    stages: [ARMAX_STAGES[seed], ARMAX_STAGES[10 + (seed % 9)], ARMAX_STAGES[19]],
    rounds: [draw(entrants)],
  };
}

export function armaxTournamentEncounter(tournament) {
  const { status, round, stages, rounds } = tournament;
  if (status !== 'ready' && status !== 'in-battle') return null;
  return { stageId: stages[round].id, title: titles[round], opponent: rounds[round][0].fighters[1] };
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

export function commitArmaxTournamentResult(tournament, token, result) {
  if (tournament.status !== 'in-battle' || tournament.token !== token || !validResult(result)) return false;
  tournament.token = null;
  let matches = tournament.rounds[tournament.round];
  matches[0].result = { winner: result.winner, reason: result.reason, wins: [...result.wins] };

  // After elimination, finish the bracket without reopening the player's seat.
  for (;;) {
    const winners = matches.map((match) => {
      match.result ??= simulateArmaxTournamentDuel(match.fighters, tournament.repertoire);
      return match.fighters[match.result.winner];
    });
    if (winners.length === 1) {
      tournament.champion = winners[0];
      tournament.status = tournament.champion.id === tournament.fighterId ? 'champion' : 'eliminated';
      return true;
    }
    matches = draw(winners);
    tournament.rounds.push(matches);
    if (result.winner === 0) {
      tournament.round++;
      tournament.status = 'ready';
      return true;
    }
  }
}

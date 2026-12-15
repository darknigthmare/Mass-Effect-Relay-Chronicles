import { ARMAX_FIGHTERS } from './armax-data.js';
import { ARMAX_BOSSES } from './armax-expansion-data.js';
import { resetRushDefense } from './armax-rush-defense.js';
import { ARMAX_RULES } from './armax-engine.js';

export const ARMAX_RUSH_KEY = 'relay.armax.nacre.rush.v1';
const orders = {
  5: [1, 3, 11, 17, 20],
  20: Array.from({ length: 20 }, (_, i) => i + 1),
};
const bosses = new Map(ARMAX_BOSSES.map((boss) => [boss.id, boss]));
const fighters = new Map(ARMAX_FIGHTERS.map((fighter) => [fighter.id, fighter]));
const liveMatches = new WeakMap();
const ATTEMPTS = 3;
const roundDuration = ARMAX_RULES.seconds * ARMAX_RULES.hz;

export function createArmaxRush(fighterId, { repertoire = false, size = 20 } = {}) {
  const fighter = fighters.get(fighterId);
  if (!fighter || typeof repertoire !== 'boolean' || ![5, 20].includes(size))
    throw new TypeError('Série de boss invalide');
  return {
    version: 1,
    ruleSetId: 'RC-ARMAX-0.1',
    difficulty: 'standard',
    fighterId,
    repertoire,
    size,
    index: 0,
    status: 'ready',
    attemptsLeft: ATTEMPTS,
    hp: fighter.life,
    score: 0,
    frames: 0,
    history: [],
  };
}

// The v1 order is based on dossier numbers, independent of the source array's order.
export function armaxRushBoss(rush, index) {
  const number = orders[rush.size][index];
  return bosses.get('nacre_boss_' + String(number).padStart(2, '0'));
}

export function armaxRushEncounter(rush) {
  if (!['ready', 'in-battle'].includes(rush.status)) return null;
  const opponent = armaxRushBoss(rush, rush.index);
  return { opponent, stageId: opponent.stageId };
}

function matchesSeries(rush, state) {
  return (
    state?.ruleSetId === rush.ruleSetId &&
    state.mode === 'cpu' &&
    state.repertoire === rush.repertoire &&
    state.roundsToWin === 1 &&
    state.players?.[0]?.profile?.id === rush.fighterId &&
    state.players[1]?.profile?.id === armaxRushBoss(rush, rush.index)?.id
  );
}

export function prepareArmaxRushRound(rush, state) {
  if (!matchesSeries(rush, state) || state.phase !== 'playing' || state.roundFrames !== roundDuration) return false;
  resetRushDefense(state);
  const player = state.players[0];
  player.hp = rush.hp;
  player.shield = player.profile.shield;
  player.meter = 0;
  return true;
}

export function beginArmaxRushBattle(rush, state) {
  if (rush.status !== 'ready' || state?.frame !== 0 || !prepareArmaxRushRound(rush, state)) return null;
  const token = Object.freeze({ index: rush.index });
  liveMatches.set(rush, { token, state });
  rush.status = 'in-battle';
  return token;
}

const inRange = (value, max) => Number.isSafeInteger(value) && value >= 0 && value <= max;

function validRecord(rush, entry) {
  const boss = armaxRushBoss(rush, rush.index);
  const fighter = fighters.get(rush.fighterId);
  if (!boss || entry?.bossId !== boss.id) return false;
  if (entry.reason === 'abandon') return Object.keys(entry).length === 2;
  if (
    Object.keys(entry).length !== 8 ||
    ![0, 1].includes(entry.winner) ||
    !inRange(entry.frames, Number.MAX_SAFE_INTEGER - rush.frames) ||
    entry.frames < 1 ||
    !inRange(entry.hp, rush.hp) ||
    !inRange(entry.shield, fighter.shield) ||
    !inRange(entry.bossHp, boss.life) ||
    !inRange(entry.bossShield, boss.shield)
  )
    return false;

  if (entry.reason === 'KO_final') {
    return entry.winner === 0
      ? entry.hp > 0 && entry.bossHp === 0 && entry.bossShield === 0
      : entry.bossHp > 0 && entry.hp === 0 && entry.shield === 0;
  }
  if (entry.reason !== 'temps_ecoule' || entry.frames < roundDuration || !entry.hp || !entry.bossHp) return false;
  // Same timeout comparison as the duel. A draw never advances the series.
  const difference =
    entry.hp * boss.life - entry.bossHp * fighter.life ||
    entry.shield / fighter.shield - entry.bossShield / boss.shield;
  return entry.winner === 0 ? difference > 0 : difference < 0;
}

function record(rush, entry) {
  if (!validRecord(rush, entry)) return false;
  rush.history.push(entry);
  rush.frames += entry.frames ?? 0;
  if (entry.winner === 0) {
    const max = fighters.get(rush.fighterId).life;
    const remaining = Math.max(0, ARMAX_RULES.seconds - Math.ceil(entry.frames / ARMAX_RULES.hz));
    rush.score += 1000 + Math.floor((100 * entry.hp) / max) + remaining;
    rush.hp = Math.min(max, entry.hp + Math.floor(max / 4));
    rush.index++;
    rush.status = rush.index === rush.size ? 'completed' : 'ready';
  } else {
    rush.attemptsLeft--;
    rush.status = rush.attemptsLeft ? 'ready' : 'eliminated';
  }
  return true;
}

export function commitArmaxRushResult(rush, token, state) {
  const pending = liveMatches.get(rush);
  if (
    !pending ||
    pending.token !== token ||
    pending.state !== state ||
    rush.status !== 'in-battle' ||
    !matchesSeries(rush, state) ||
    state.phase !== 'match-over' ||
    !state.result
  )
    return false;
  const { winner, reason, wins } = state.result;
  if (wins?.[winner] !== 1 || wins[1 - winner] !== 0 || !['KO_final', 'temps_ecoule'].includes(reason)) return false;
  const [fighter, boss] = state.players;
  const accepted = record(rush, {
    bossId: boss.profile.id,
    winner,
    reason,
    frames: state.frame,
    hp: fighter.hp,
    shield: fighter.shield,
    bossHp: boss.hp,
    bossShield: boss.shield,
  });
  if (accepted) liveMatches.delete(rush);
  return accepted;
}

// Rebuild all derived values from the ordered results. Shared by reads and
// writes so corrupt input can never replace a previous valid checkpoint.
function decode(text) {
  if (typeof text !== 'string' || text.length > 16384) return null;
  const data = JSON.parse(text);
  if (!Array.isArray(data?.history) || data.history.length > 20 + ATTEMPTS - 1) return null;
  const clean = createArmaxRush(data.fighterId, data);
  for (const entry of data.history) {
    if (clean.status !== 'ready' || !record(clean, entry)) return null;
  }
  if (data.status === 'in-battle' && clean.status === 'ready') clean.status = data.status;
  if (
    Object.keys(data).length !== Object.keys(clean).length ||
    Object.keys(clean).some((key) => key !== 'history' && clean[key] !== data[key])
  )
    return null;
  return clean;
}

export function parseArmaxRushSave(text) {
  try {
    const rush = decode(text);
    // Save at the actual start of a fight. Reloading this checkpoint forfeits
    // that attempt once, without inventing a completion time or a new HP total.
    if (rush?.status === 'in-battle') record(rush, { bossId: armaxRushBoss(rush, rush.index).id, reason: 'abandon' });
    return rush;
  } catch {
    return null;
  }
}

export function loadArmaxRush(storage) {
  try {
    return parseArmaxRushSave(storage.getItem(ARMAX_RUSH_KEY));
  } catch {
    return null;
  }
}

export function saveArmaxRush(storage, rush) {
  try {
    const text = JSON.stringify(rush);
    if (!decode(text)) return false;
    storage.setItem(ARMAX_RUSH_KEY, text);
    return true;
  } catch {
    return false;
  }
}

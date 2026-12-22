import { tickBattle } from './combat.js';

// An encounter owns its clock. A reload or another encounter starts at normal speed.
const speed = new WeakMap();
export const CHRONICLE_TEMPOS = Object.freeze([0.5, 1, 1.5]);
export const chronicleTempo = (battle) => speed.get(battle) ?? 1;

export function setChronicleTempo(battle, value) {
  if (!battle || typeof battle !== 'object' || battle.winner) return false;
  const tempo = CHRONICLE_TEMPOS.find((n) => n === value || String(n) === value);
  if (!tempo) return false;
  speed.set(battle, tempo);
  return true;
}

export function tickChronicle(battle, dt) {
  if (!Number.isFinite(dt)) return battle;
  return tickBattle(battle, dt * chronicleTempo(battle));
}

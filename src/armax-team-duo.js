// RC-ARMAX-TEAM-0.1 §37. A shared Nacre routine, using the same action,
// combo slot and scaled damage budget for all three of its impacts.
import { armaxMeleeHits } from './armax-hitboxes.js';

export const DUO_RULES = Object.freeze({
  duoCost: 200,
  duoStartup: 18,
  duoActive: 3,
  duoRecovery: 18,
  duoRange: 1.9,
  duoLevel: 'mid',
  duoCooldown: 600,
  duoDuration: 72,
  duoPartnerHit: 24,
  duoLeadHit: 48,
  duoDamage: 360,
  teamFinisherDuration: 120,
});

export function beginDuo(state, owner) {
  const team = state.teams[owner],
    p = state.players[owner];
  const id = state.nextAction++,
    name = 'Offensive coordonnée';
  p.meter -= DUO_RULES.duoCost;
  p.shieldDelay = 300;
  if (p.kit) p.kit.cloak = 0;
  p.lastMove = name;
  team.duo = { id, owner, name, phase: 'startup', frame: 0 };
  p.action = {
    kind: 'super',
    commandId: 'duo',
    duo: true,
    id,
    name,
    frame: 0,
    facing: p.facing,
    contacted: false,
    hit: false,
    startup: DUO_RULES.duoStartup,
    active: DUO_RULES.duoActive,
    recovery: DUO_RULES.duoRecovery,
    damage: DUO_RULES.duoDamage,
    level: DUO_RULES.duoLevel,
    range: DUO_RULES.duoRange,
    hitstop: 0,
    hitstun: 20,
    blockstun: 12,
    push: 0,
  };
}

// Resolve the opening against the active body after both sides have moved.
// A jump on the contact step works identically for the left and right slot.
export function queueDuoHits(state, contacts) {
  for (const [owner, p] of state.players.entries()) {
    const a = p.action,
      target = state.players[1 - owner];
    if (!a?.duo || a.contacted || a.frame <= a.startup || a.frame > a.startup + a.active) continue;
    if (target.y !== 0 || !armaxMeleeHits(p, a, target)) continue;
    a.contacted = true;
    contacts.push({ owner, move: { ...a } });
  }
}

// Check only after *both* combatants resolved their contacts. Trading
// openers interrupt one another. Side order must not choose the cinematic.
export function checkDuo(state, owner, clampX, event) {
  const team = state.teams[owner],
    duo = team.duo;
  const lead = state.players[owner],
    target = state.players[1 - owner];
  const action = lead.action;
  if (!action?.duo || !team.partner.hp || state.throwPending) {
    team.duo = null;
    team.cooldown = DUO_RULES.duoCooldown;
    return;
  }
  duo.frame = action.frame;
  if (duo.phase === 'recovery') return;
  if (!action.hit) {
    if (action.contacted || action.frame > action.startup + action.active) duo.phase = 'recovery';
    return;
  }
  if (!target.hp || !lead.hp || target.y > 0 || !target.combo?.moves.includes('duo')) {
    duo.phase = 'recovery';
    return;
  }
  // No new actions, stored inputs or clocks advance during this sequence.
  // The original lead keeps control and the target retains the combo object.
  lead.buffer = target.buffer = null;
  team.partner.x = clampX(lead.x - lead.facing * 1.25);
  team.partner.facing = lead.facing;
  Object.assign(duo, { frame: 0, phase: 'partner', budget: action.duoBudget });
  state.duo = duo;
  event(state, duo.name + ' · ' + team.partner.profile.name);
}

export function stepDuo(state, applyDamage, clampX, event) {
  const d = state.duo,
    team = state.teams[d.owner];
  const lead = state.players[d.owner],
    target = state.players[1 - d.owner];
  d.frame++;
  const partnerHit = d.frame === DUO_RULES.duoPartnerHit;
  const leadHit = d.frame === DUO_RULES.duoLeadHit;
  if (partnerHit || leadHit) {
    const half = Math.floor(d.budget / 2);
    const amount = partnerHit ? half - Math.floor(d.budget / 5) : d.budget - half;
    target.combo.damage += applyDamage(target, amount, partnerHit);
    const source = partnerHit ? team.partner : lead;
    source.shieldDelay = target.shieldDelay = 300;
    if (leadHit) target.x = clampX(target.x + 0.85 * lead.facing);
    event(state, source.profile.name + ' · ' + d.name + ' · ' + target.combo.damage + ' dégâts');
  }
  d.phase = d.frame < 30 ? 'partner' : d.frame < 54 ? 'lead' : 'exit';
  // Also keep distinct references in sync after JSON replay deserialisation.
  team.duo = d;
  if (d.frame === DUO_RULES.duoDuration) {
    lead.action = null;
    team.duo = state.duo = null;
    team.cooldown = DUO_RULES.duoCooldown;
  }
}

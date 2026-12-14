// RC-ARMAX-TEAM-0.1, §§31 and 33–38. Nacre's ten individual sheets set
// the assistance cost to 25. Only the current player owns the shared meter.
import design from '../DLC/LesDettesDeNacre/nacre_roster_design.json' with { type: 'json' };
import { tickRepertoire } from './armax-moves-effects.js';
import { beginDuo, checkDuo, DUO_RULES } from './armax-team-duo.js';
import { beginAssist, advanceAssist, finishAssist } from './armax-team-assist.js';

export const TEAM_RULES = Object.freeze({
  ...DUO_RULES,
  tagCost: 25,
  assistCost: 25,
  tagCooldown: 180,
  assistCooldown: 600,
  tagTransfer: 18,
  tagDuration: 42,
  assistDuration: 60,
  tauntDuration: 60,
});
const roster = new Map(
  design.fighters.map(({ id, assist, taunt }) => [
    id,
    Object.freeze({
      assist: Object.freeze(assist),
      taunt: Object.freeze(taunt),
    }),
  ]),
);
export const teamProfile = (id) => roster.get(id) ?? null;

export const canTag = (mode) => mode === 'tag' || mode === 'hybrid';
export const canAssist = (mode) => mode === 'assist' || mode === 'hybrid';

export function canTeamFinish(state) {
  const winner = state.result?.winner;
  if (
    state.phase !== 'match-over' ||
    state.result?.reason !== 'KO_final' ||
    ![0, 1].includes(winner) ||
    state.paused ||
    state.finisherWindow <= 0 ||
    state.finisherFrames > 0
  )
    return false;
  // The match is over. In-combat recovery no longer blocks presentation.
  return !!state.teams?.[winner]?.partner.hp && state.players[1 - winner].profile.finisherCompatible !== false;
}

export function createTeams({ teamMode, mode, fighters, partners, repertoire }, fighter) {
  if (teamMode == null) return null;
  if ((!canTag(teamMode) && !canAssist(teamMode)) || !['local', 'cpu', 'training'].includes(mode))
    throw new TypeError('Mode d’équipe indisponible');
  if (!Array.isArray(partners) || partners.length !== 2) throw new TypeError('Un partenaire est requis par équipe');
  return fighters.map((leader, i) => {
    const partner = partners[i];
    for (const member of [leader, partner]) {
      if (!teamProfile(member?.id) || member.encounter || member.assetAvailable === false) {
        throw new TypeError('Combattant de Nacre indisponible');
      }
    }
    if (partner.id === leader.id) throw new TypeError('Deux membres distincts sont requis par équipe');
    return {
      leaderId: leader.id,
      partner: fighter(partner, i, repertoire),
      cooldown: 0,
      tag: null,
      duo: null,
      assist: null,
      screen: null,
    };
  });
}

export function teamRefusal(state, side, command) {
  const p = state.players[side],
    team = state.teams?.[side];
  if (
    !p ||
    !teamProfile(p.profile.id) ||
    !['tag', 'assist', 'taunt', 'duo'].includes(command) ||
    (command !== 'taunt' && (!team || !(command === 'assist' ? canAssist(state.teamMode) : canTag(state.teamMode))))
  )
    return 'Commande indisponible dans ce mode';
  if (state.phase !== 'playing' || state.paused || state.duo || state.hitstop || state.throwPending || !p.hp)
    return 'Combat suspendu ou en transition';
  if (team?.tag || team?.assist || team?.duo) return 'Partenaire engagé';
  if (command !== 'taunt' && !team.partner.hp) return 'Partenaire KO';
  if (p.y > 0 || p.action || p.hitstun || p.blockstun || p.guarding) return 'Revenir au neutre au sol';
  if (command === 'taunt') return '';
  if (team.cooldown) return 'Partenaire en récupération';
  const cost = TEAM_RULES[command + 'Cost'];
  if (p.meter < cost) return 'Coordination insuffisante (' + cost + ')';
  if (command === 'assist' && team.partner.profile.id === 'nacre_dalo_ruun' && p.shield >= p.profile.shield)
    return 'Protection déjà pleine';
  return '';
}

function request(state, side, command, clampX, event) {
  const p = state.players[side],
    team = state.teams?.[side];
  const reason = teamRefusal(state, side, command);
  if (reason) return event(state, `${p.profile.name} · ${reason}`);
  p.buffer = null;
  if (command === 'taunt') {
    const { name, line } = teamProfile(p.profile.id).taunt;
    p.action = {
      kind: 'taunt',
      name,
      line,
      frame: 0,
      id: state.nextAction++,
      facing: p.facing,
      startup: 12,
      active: 30,
      recovery: 18,
    };
    event(state, `${p.profile.name} · ${line}`);
  } else if (command === 'duo') {
    beginDuo(state, side);
    event(state, team.duo.name + ' · ' + p.profile.name + ' et ' + team.partner.profile.name);
  } else if (command === 'tag') {
    p.meter -= TEAM_RULES.tagCost;
    team.tag = { frame: 0, forced: false };
    event(state, `Relais · ${p.profile.name} → ${team.partner.profile.name}`);
  } else {
    const assist = teamProfile(team.partner.profile.id).assist;
    p.meter -= assist.meterCost;
    beginAssist(state, side, assist.name, clampX);
    event(state, `${team.partner.profile.name} · ${assist.name}`);
  }
}

function transfer(state, side, forced) {
  const team = state.teams[side],
    incoming = team.partner,
    outgoing = state.players[side];
  Object.assign(incoming, { x: outgoing.x, y: 0, vy: 0, facing: outgoing.facing, meter: outgoing.meter });
  Object.assign(outgoing, { meter: 0, buffer: null, action: null, guarding: null, combo: null });
  team.partner = outgoing;
  state.players[side] = incoming;
  // Each surviving projectile keeps its fighter identity and original path.
  // Recall autonomous drones on transfer and disarm everything from a KO.
  state.projectiles = state.projectiles.filter(
    (shot) =>
      shot.owner !== side || shot.ownerFighterId !== outgoing.profile.id || (!forced && shot.move.effect !== 'drone'),
  );
  if (forced) {
    // A lethal projectile can coincide with a grab. The pending grab
    // belongs to the two previous bodies, never to their replacements.
    if (team.assist) finishAssist(team, TEAM_RULES.assistCooldown);
    state.throwPending = team.duo = null;
    team.tag = { frame: TEAM_RULES.tagTransfer, forced: true };
  }
}

export function resolveForcedTags(state) {
  if (!canTag(state.teamMode)) return;
  for (const [side, team] of state.teams.entries()) {
    if (!state.players[side].hp && team.partner.hp > 0) transfer(state, side, true);
  }
}

export function teamTimeoutTotals(state, side) {
  const p = state.players[side],
    other = canTag(state.teamMode) ? state.teams[side].partner : null;
  if (!other) return p;
  return {
    hp: p.hp + other.hp,
    shield: (p.hp ? p.shield : 0) + (other.hp ? other.shield : 0),
    profile: { life: p.profile.life + other.profile.life, shield: p.profile.shield + other.profile.shield },
  };
}

export function advanceTeams(state, inputs, clampX, event) {
  for (let i = 0; i < 2; i++) {
    const team = state.teams?.[i];
    if (team?.cooldown) team.cooldown--;
    if (team?.screen && --team.screen.frames === 0) team.screen = null;
    if (inputs[i]?.team) request(state, i, inputs[i].team, clampX, event);
    if (!team) continue;
    if (team.tag && ++team.tag.frame === TEAM_RULES.tagTransfer) transfer(state, i, false);
    const bench = team.partner;
    // Recovery timers tick in reserve. Neither health nor shields regenerate.
    if (bench.kit) tickRepertoire(bench);
    if (bench.shieldDelay) bench.shieldDelay--;
    if (bench.throwImmune) bench.throwImmune--;
    if (bench.effectFrames) bench.effectFrames--;
    if (team.assist) advanceAssist(team, state.players[1 - i], clampX);
  }
}

export function finishTeamStep(state, clampX, event) {
  for (const [i, team] of state.teams.entries()) {
    const p = state.players[i];
    if (team.duo) checkDuo(state, i, clampX, event);
    if (team.tag) {
      const interrupted = team.tag.frame < TEAM_RULES.tagTransfer && (p.hitstun || state.throwPending?.owner === 1 - i);
      if (interrupted || team.tag.frame === TEAM_RULES.tagDuration) {
        team.tag = null;
        team.cooldown = Math.max(team.cooldown, TEAM_RULES.tagCooldown);
      }
    }
    if (
      team.assist &&
      (team.assist.frame === TEAM_RULES.assistDuration || !team.partner.hp || team.assist.interrupted)
    ) {
      if (!team.partner.hp) {
        // A defeated support cannot leave a live trap on the field.
        state.projectiles = state.projectiles.filter(
          (shot) => shot.owner !== i || shot.ownerFighterId !== team.partner.profile.id,
        );
        team.screen = null;
      }
      finishAssist(team, TEAM_RULES.assistCooldown);
    }
  }
}

export function cpuSavingForDuo(state) {
  if (!canTag(state.teamMode)) return false;
  const p = state.players[1];
  return state.teams[1].partner.hp > 0 && p.hp > p.profile.life * 0.25;
}

export function cpuTeamInput(state) {
  const team = state.teams[1],
    p = state.players[1];
  if (team.tag || team.duo || state.duo) return {};
  const target = state.players[0],
    partner = team.partner;
  const distance = Math.abs(p.x - target.x);
  if (distance <= TEAM_RULES.duoRange && !target.y && !teamRefusal(state, 1, 'duo')) return { team: 'duo' };
  const needRelief =
    p.hp / p.profile.life < partner.hp / partner.profile.life - 0.12 ||
    (p.shield === 0 && partner.shield > 0 && p.hp <= partner.hp);
  if (needRelief && !teamRefusal(state, 1, 'tag')) return { team: 'tag' };
  if ((!cpuSavingForDuo(state) || p.meter < 100) && !teamRefusal(state, 1, 'assist')) return { team: 'assist' };
  return null;
}

// The combat clock stops for both presentations. Only the state owned by
// the current sequence can advance a cue, including in step-by-step replay.
import { armaxRepertoire } from './armax-moves.js';
import { TEAM_RULES } from './armax-team.js';

export function armaxSequence(state) {
  if (state.duo) {
    const { owner, frame, phase } = state.duo;
    const lastHit =
      frame >= TEAM_RULES.duoLeadHit
        ? TEAM_RULES.duoLeadHit
        : frame >= TEAM_RULES.duoPartnerHit
          ? TEAM_RULES.duoPartnerHit
          : 0;
    return {
      kind: 'duo',
      owner,
      frame,
      phase,
      anchor: state.players[owner].x,
      duration: TEAM_RULES.duoDuration,
      contact: frame - lastHit,
      cue: frame >= TEAM_RULES.duoLeadHit ? 'lead' : frame >= TEAM_RULES.duoPartnerHit ? 'partner' : 'confirm',
    };
  }
  if (state.phase !== 'match-over' || !state.finisherFrames) return null;
  const owner = state.result.winner;
  const coordinated = !!state.teamFinisher;
  const finisher = state.repertoire && armaxRepertoire(state.players[owner].profile.id)?.finisher;
  const duration = coordinated ? TEAM_RULES.teamFinisherDuration : finisher ? finisher.durationSeconds * 60 : 72;
  const frame = coordinated ? state.teamFinisher.frame : duration - state.finisherFrames;
  const phase = frame < duration * 0.3 ? 'locate' : frame < duration * 0.7 ? 'secure' : 'clear';
  return { kind: coordinated ? 'team' : 'solo', owner, duration, frame, phase, cue: phase };
}

export function armaxDrone(state, side) {
  return state.projectiles.find((shot) => shot.owner === side && shot.move?.effect === 'drone');
}

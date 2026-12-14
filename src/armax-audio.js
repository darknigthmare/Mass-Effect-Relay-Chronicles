import { triageSignals } from './armax-triage.js';
import { armaxSequence, armaxDrone } from './armax-sequence.js';

// Short, local motifs over the game's effects bus. Time follows the simulation
// for warnings and contacts, Web Audio for the envelopes within a single cue.
function impact(group, blocked, shielded) {
  if (blocked) {
    group.tone(880, 0.13, { gain: 0.1, to: 660 });
    group.tone(1320, 0.085, { delay: 0.018, gain: 0.045 });
  } else {
    group.tone(shielded ? 180 : 125, 0.17, { gain: 0.24, type: 'triangle', to: 44 });
    group.tone(shielded ? 1080 : 510, 0.065, { gain: 0.065, to: 140 });
  }
}

// Each side has a different root so simultaneous calls remain distinct.
// Wait for the simulation to confirm the next phase before answering.
function teamCue(group, side, team, previous, changed) {
  const root = side ? 392 : 523.25;
  if (team.duo?.phase === 'startup' && team.duo.id !== previous.duo) {
    group.tone(root * 0.5, 0.19, { type: 'triangle', gain: 0.095, to: root });
    group.tone(root * 1.5, 0.1, { gain: 0.048, to: root * 2 });
  } else if (team.tag) {
    if (changed) {
      if (team.tag.forced) {
        group.tone(root / 2, 0.16, { gain: 0.085, type: 'triangle', to: root });
        group.tone(root * 1.5, 0.12, { gain: 0.045 });
      } else group.tone(root, 0.14, { gain: 0.075, to: root * 1.5 });
    } else if (!previous.tag) {
      group.tone(root * 1.5, 0.12, { gain: 0.065, to: root });
    }
  } else if (team.assist && team.assist.phase !== previous.assist) {
    if (team.assist.phase === 'entry') group.tone(root, 0.085, { gain: 0.065, type: 'triangle' });
    if (team.assist.phase === 'action') group.tone(root * 1.25, 0.1, { gain: 0.055 });
  }
}

function sequenceCue(group, cue) {
  if (cue === 'confirm') group.tone(294, 0.14, { gain: 0.075, to: 588 });
  if (cue === 'partner' || cue === 'lead') {
    const final = cue === 'lead';
    group.tone(final ? 147 : 220, 0.19, { type: 'triangle', gain: final ? 0.2 : 0.16, to: 55 });
    group.tone(final ? 880 : 660, 0.105, { gain: 0.064, to: 220 });
  }
  // The post-result tones form a quiet ascending figure, never a hit.
  if (cue === 'locate') group.tone(330, 0.23, { gain: 0.06 });
  if (cue === 'secure') group.tone(440, 0.24, { gain: 0.07 });
  if (cue === 'clear') group.tone(660, 0.3, { gain: 0.07 });
}

function roundCue(group, result) {
  if (!result) {
    group.tone(110, 0.25, { gain: 0.14, type: 'triangle', to: 55 });
    group.tone(330, 0.16, { gain: 0.08, to: 660, delay: 0.055 });
    return;
  }
  const notes = result.winner === null ? [330, 330] : result.winner === 0 ? [330, 440, 660] : [330, 247, 165];
  notes.forEach((note, i) => group.tone(note, 0.32, { gain: 0.1, delay: 0.08 + i * 0.1 }));
}

const sectorNotes = [440, 554.37, 659.26];

function valve(group, number) {
  // Mechanical latch, brief pressure release and a distinct resonance for
  // each of the two numbered valves.
  const pitch = number === 1 ? 294 : 392;
  group.tone(172, 0.09, { gain: 0.15, to: 76, type: 'triangle' });
  group.tone(1870, 0.22, { gain: 0.028, to: 490, type: 'sawtooth', delay: 0.025 });
  group.tone(pitch, 0.26, { gain: 0.12, to: pitch * 1.5, delay: 0.045 });
}

function sustain(group, current, frequency, gain) {
  if (current?.playing() && current.frequency === frequency) return current;
  current?.stop();
  return frequency ? group.hold(frequency, { gain, type: 'triangle' }) : null;
}

/** Call sync after each simulation step, including pause/resume and round changes.
 * The observer never advances the match or stores anything in its snapshots. */
export function createArmaxAudio(audio) {
  const group = audio?.createEffectGroup?.();
  let match, round, result, cable, probe, previousSignal, lastCue;
  let disposed = false;
  const contacts = [];

  function silence() {
    group?.stop();
    cable = probe = null;
  }

  function reset() {
    silence();
    match = round = result = previousSignal = lastCue = null;
    contacts.length = 0;
  }

  function signal(opponent, audible) {
    const action = opponent.action;
    if (!action?.triage) {
      cable?.stop();
      probe?.stop();
      cable = probe = null;
      const eject = action?.ejectionFrame > 0;
      const id = action?.thermal && (eject || action.thermal === 'reload') ? `${action.id}:${eject ? 'vent' : 'valve'}` : null;
      if (audible && id && id !== previousSignal) {
        if (eject) {
          group.tone(730, 0.28, { gain: 0.075, to: 82, type: 'triangle' });
          group.tone(285, 0.11, { gain: 0.13, to: 62, delay: 0.14 });
        } else valve(group, opponent.encounterState.thermal.valve);
      }
      previousSignal = id;
      return;
    }
    const zones = triageSignals(action);
    const module = zones.length === 2 && zones.find((z) => z.number);
    const connected = module && !action.beaconBroken;
    const scanning = connected && action.probe && !action.probe.disabled;
    if (audible) {
      // The live module changes pitch when the physical connection switches.
      cable = sustain(group, cable, connected && (module.number === 1 ? 165 : 220), 0.085);
      probe = sustain(group, probe, scanning && 880, 0.04);
    }

    // Each action carries its own timing. Read the same zones as the renderer,
    // so hitstop, interruptions and pauses never advance the sequence early.
    const active = zones.find((z) => z.active);
    const warning = !module && zones.find((z) => z.highlight);
    const broken = action.beaconBroken;
    const ejection = action.ejectionFrame > 0;
    const cue = broken ? 'break' : ejection ? 'eject' : active ? 'pulse' : warning ? 'warn' : scanning ? 'scan' : null;
    const sector = active?.number ?? warning?.number;
    const id = cue && `${action.id}:${cue}:${sector ?? 0}`;
    if (audible && id && id !== previousSignal) {
      if (cue === 'scan') group.tone(1320, 0.18, { gain: 0.07, to: 880 });
      if (cue === 'break') group.tone(760, 0.18, { gain: 0.095, type: 'triangle', to: 90 });
      if (cue === 'warn') group.tone(sectorNotes[sector - 1], 0.19, { gain: 0.095 });
      if (cue === 'pulse') {
        group.tone(sectorNotes[sector - 1] * 2, 0.115, { gain: 0.11, type: 'triangle', to: 155 });
        group.tone(125, 0.12, { gain: 0.11, to: 55 });
      }
      if (cue === 'eject') {
        group.tone(1100, 0.06, { gain: 0.06, type: 'triangle', to: 560 });
        group.tone(690, 0.09, { gain: 0.06, delay: 0.065, to: 310 });
      }
    }
    previousSignal = id;
  }

  function sync(state) {
    if (!group || disposed) return;
    if (!state) return reset();
    const audible = !state.paused && group.audible();
    if (state !== match || state.round !== round) {
      reset();
      match = state;
      round = state.round;
      if (audible && state.phase === 'playing') roundCue(group);
    }
    if (!audible) silence();
    // The match frame stays fixed throughout a confirmed duo and both
    // finishers. Consume each phase once, including while sound is muted.
    const sequence = armaxSequence(state);
    if (audible && sequence && lastCue !== sequence.cue) sequenceCue(group, sequence.cue);
    lastCue = sequence?.cue;
    for (let i = 0; i < state.players.length; i++) {
      const p = state.players[i], previous = contacts[i], team = state.teams?.[i];
      const drone = armaxDrone(state, i), broken = p.kit?.droneDestroyed;
      if (audible && previous && state.frame !== previous.frame) {
        const changed = p.profile.id !== previous.id;
        if (team) teamCue(group, i, team, previous, changed);
        if (broken && broken.id !== previous.broken) {
          group.tone(920, 0.15, { type: 'triangle', gain: 0.08, to: 116 });
        } else if (drone) {
          if (drone.id !== previous.drone) group.tone(760, 0.09, { gain: 0.056, to: 970 });
          else if (drone.armed === 8 && previous.armed !== 8) group.tone(1140, 0.082, { gain: 0.065 });
          else if (!drone.armed && previous.armed) group.tone(520, 0.105, { gain: 0.085, to: 160 });
        }
        // A reserve can return with a lingering reaction. Only count a hit
        // on the transfer step if that same fighter actually lost protection or HP.
        const contact = changed
          ? p.profile.id === previous.partnerId && (p.hp < previous.partnerHP || p.shield < previous.partnerShield)
          : p.effectFrames > previous.frames || p.lastHit !== previous.kind ||
            (state.hitstop && p.effectFrames === previous.frames);
        if (p.effectFrames > 0 && contact) {
          impact(group, p.lastHit === 'block', (changed ? previous.partnerShield : previous.shield) > 0);
        }
      }
      contacts[i] = {
        id: p.profile.id, frame: state.frame, frames: p.effectFrames, kind: p.lastHit, shield: p.shield,
        tag: !!team?.tag, assist: team?.assist?.phase,
        duo: team?.duo?.id, drone: drone?.id, armed: drone?.armed, broken: broken?.id,
        partnerId: team?.partner.profile.id, partnerHP: team?.partner.hp, partnerShield: team?.partner.shield,
      };
    }
    signal(state.players[1], audible);
    if (audible && state.roundResult && !result) roundCue(group, state.roundResult);
    result = state.roundResult;
  }

  return { sync, reset, dispose() { reset(); disposed = true; } };
}

import { MathUtils } from 'three';
import { HALEK_ID, triageSignals } from './armax-triage.js';

const { clamp, lerp, smoothstep } = MathUtils;
export const FLOOR = 1.8;
const STAGE = 8;

// The camera follows the final projection of every visible body, including a
// support behind its lead. Collision centres, warnings and devices still use
// the original coordinates. Nothing here changes the simulation or hitboxes.
export function armaxBounds(state, portraits, beaconX, sequence) {
  let left = Infinity,
    right = -Infinity,
    high = 0;
  function include(x, radius, height = 0) {
    if (!Number.isFinite(x)) return;
    left = Math.min(left, x - radius);
    right = Math.max(right, x + radius);
    high = Math.max(high, height);
  }
  for (const sprite of portraits) {
    if (!sprite.visible) continue;
    include(sprite.position.x, Math.abs(sprite.scale.x) / 2, sprite.position.y + sprite.scale.y - FLOOR);
  }
  for (const p of state.players) {
    const move = p.action;
    if (!sequence) {
      include(p.x, 0.18);
      include(p.kit?.marker?.x, 0.65);
      include(p.kit?.cover?.x, 0.22);
    }
    include(p.kit?.droneDestroyed?.x, 0.55);
    const patch = p.encounterState?.thermal?.zone;
    if (patch) include(patch.x, patch.radius);
    if (!move) continue;
    if (move.triage) {
      for (const zone of triageSignals(move)) include(zone.x, move.areaRadius);
      if (move.probe && !move.probe.disabled && move.frame <= move.startup + move.active)
        include(move.probe.x, move.probe.radius + 0.1);
    } else if (!sequence && (move.area || move.effect === 'drone' || move.effect === 'marker')) {
      include(move.targetX, move.areaRadius ?? 0.85);
    }
    if (move.thermal === 'jet' && move.frame <= move.startup + move.active)
      include(p.x + move.facing * move.range, 0.08);
    if (move.thermal === 'reload') include(p.x, 0.43, p.profile.height + 1);
  }
  for (const team of state.teams ?? []) {
    if (team.assist) include(team.partner.x, 0.92);
    if (team.screen) include(team.screen.x, 0.22);
  }
  for (const shot of state.projectiles) include(shot.x, Math.max(shot.radius ?? 0, 0.53), shot.y + 0.35);
  include(beaconX, 0.74);
  return { left, right, high };
}

// Measure both comfort and hard limits in world units. Withdrawing actors or
// newly telegraphed danger can force the frame open, whereas the closer view
// is always eased in simulation time. The deck never slides under the feet.
export function armaxFrame({
  width,
  height,
  touch,
  reduced,
  bounds,
  distance,
  halek,
  previous,
  steps = 0,
  replayTop = height,
}) {
  const aspect = width / height;
  const portrait = width < height;
  const topInset = Math.max(0.17, Math.min(0.29, 65 / height));
  // Leave space for up to four rows of attacks in the lower thumb area.
  const baseline = portrait ? (touch ? 0.61 : 0.7) : touch ? 0.78 : 0.815;
  const line = Math.min(baseline, Math.max(0.44, replayTop / height - 0.055));
  // Halek's numbered modules extend 1.31 units below the ground line.
  const ground = halek ? Math.min(line, portrait ? 0.67 : touch ? 0.69 : 0.744) : line;
  const { left, right, high } = bounds;
  const minWidth = right - left + 0.46;
  const minHeight = Math.max(minWidth / aspect, (high + 0.16) / (ground - topInset));
  const neutral = 7.38 + 1.12 * smoothstep(distance, 1.4, 7);
  const target = Math.max(neutral, 4.65 / aspect, minHeight + Math.min(0.35, 0.18 / aspect));
  const blend = previous ? 1 - Math.exp(-steps / 10) : 1;
  const ease = (value, goal) => (Math.abs(value - goal) < 0.0001 && steps > 0 ? goal : lerp(value, goal, blend));
  // A stationary overview avoids automated chase or zoom with reduced motion.
  const h = reduced
    ? Math.max(16.8 / aspect, 6.7 / (ground - topInset), minHeight)
    : Math.max(minHeight, ease(previous?.height ?? target, target));
  const w = h * aspect;
  // Leave breathing room on the far side of a cornered pair. At ultrawide
  // ratios the whole playfield is already visible without tracking.
  const limit = Math.max(0, STAGE + Math.min(2.55, w * 0.2) - w / 2);
  const middle = (left + right) / 2;
  const centre = clamp(middle, -limit, limit);
  const rest = previous?.centre ?? centre;
  const desired = clamp(rest, centre - 0.15, centre + 0.15);
  const x = clamp(reduced ? 0 : ease(rest, desired), right + 0.16 - w / 2, left - 0.16 + w / 2);
  const top = FLOOR + ground * h;
  return {
    width: w,
    height: h,
    centre: x,
    left: x - w / 2,
    right: x + w / 2,
    top,
    bottom: top - h,
    safeTop: top - topInset * h,
  };
}

// Keep the stage artwork at its authored 16:9 scale whenever possible.
// Outside that crop, expand both axes together about the same deck line.
// Let the far wall track more slowly than foreground props, clamping the
// last bit of travel so panning can never uncover an edge or stretch the art.
export function armaxBackdrop(frame, aspect, pan) {
  const height = Math.max(9, frame.width / aspect, (frame.top - FLOOR) / 0.8, (FLOOR - frame.bottom) / 0.2) * 1.012;
  const width = height * aspect;
  const room = (width - frame.width) * 0.5 - 0.02;
  const x = frame.centre + clamp((pan - frame.centre) * 0.55, -room, room);
  return { width, height, x, y: FLOOR + height * 0.3 };
}

function fitCaptions(captions, frame, bounds, sequence, clockFraction) {
  if (!captions.length) return;
  const panels = captions.filter((item) => item.visible).sort((a, b) => a.position.x - b.position.x);
  if (!panels.length) return;
  // A sequence title stays above the bright connecting arc. Speech returns
  // behind the fighters as soon as the ordinary combat view resumes.
  for (const panel of panels) panel.renderOrder = sequence ? 8 : 1;
  if (sequence) panels[0].position.x = frame.centre;
  const total = panels.reduce((n, item) => n + item.scale.x, 0);
  const widthScale = Math.min(1, (frame.width - 0.36) / total);
  const ceiling = Math.min(frame.safeTop, frame.top - frame.height * clockFraction);
  const room = Math.max(0.62, ceiling - FLOOR - bounds.high - 0.12);
  // With the replay timeline open on very short screens the title may no
  // longer fit above the trio. The wings are free during a staged sequence.
  if (sequence && room < panels[0].scale.y) {
    const west = bounds.left - frame.left,
      east = frame.right - bounds.right;
    const title = panels[0];
    const required = title.scale.x + 0.32;
    if (Math.max(west, east) > required) {
      const onLeft = east <= required || (west > required && sequence.owner === 0);
      title.position.x = onLeft ? frame.left + west / 2 : frame.right - east / 2;
      title.position.y = Math.min(title.position.y, ceiling - title.scale.y / 2);
      return;
    }
  }
  let left = frame.left + 0.1;
  for (const [i, item] of panels.entries()) {
    const shrink = Math.min(widthScale, room / item.scale.y);
    item.scale.x *= shrink;
    item.scale.y *= shrink;
    const half = item.scale.x / 2;
    const reserve = panels[i + 1] ? panels[i + 1].scale.x * widthScale + 0.12 : 0;
    item.position.x = clamp(item.position.x, left + half, frame.right - 0.1 - half - reserve);
    item.position.y = Math.min(item.position.y, ceiling - item.scale.y / 2);
    left = item.position.x + half + 0.12;
  }
}

export function armaxViewBox(frame) {
  // SVG coordinates grow downwards, with the original baseline at 9 − 1.8.
  return [frame.left, 9 - frame.top, frame.width, frame.height].join(' ');
}

export function createArmaxFraming({ camera, container, backdrop, aspect, composition }) {
  const wrap = container.parentElement;
  const match = container.closest('.armax-match');
  let width = 0,
    height = 0,
    replayTop,
    last,
    previous,
    viewBox;
  let overlays, beacon, clockFraction;
  function syncOverlays() {
    if (!viewBox) return;
    for (const svg of overlays) {
      if (svg.getAttribute('viewBox') !== viewBox) svg.setAttribute('viewBox', viewBox);
      if (svg.getAttribute('preserveAspectRatio') !== 'none') svg.setAttribute('preserveAspectRatio', 'none');
    }
  }
  function findOverlays() {
    overlays = wrap?.querySelectorAll('svg[data-practice-boxes],svg[data-beacon]') ?? [];
    beacon = wrap?.querySelector('[data-beacon] .armax-route-anchor');
    syncOverlays();
  }
  findOverlays();
  // The lab creates and removes its SVG after the corresponding paint.
  // Only observe direct children so changing hitboxes never queues extra work.
  const additions = new MutationObserver(findOverlays);
  if (wrap) additions.observe(wrap, { childList: true });

  function resize(w, h, controlsTop = h) {
    if (width !== w || height !== h || controlsTop !== replayTop) {
      previous = null;
      clockFraction = undefined;
    }
    width = w;
    height = h;
    replayTop = controlsTop;
  }
  function paint(state, sequence, reduced) {
    if (!width || !height) return;
    const touch = match?.dataset.touch === 'true';
    const tick = sequence?.frame ?? state.frame;
    const elapsed = last && tick - last.tick;
    if (
      !last ||
      last.state !== state ||
      last.round !== state.round ||
      reduced !== last.reduced ||
      touch !== last.touch ||
      (!sequence && !last.sequence && (elapsed < 0 || elapsed > 12))
    )
      previous = null;
    const steps = last?.sequence !== sequence?.kind ? 1 : clamp(elapsed ?? 0, 0, 12);
    const beaconX = beacon?.transform?.baseVal?.[0]?.matrix.e;
    const bounds = armaxBounds(state, composition.portraits, beaconX, sequence);
    const distance = Math.abs(state.players[0].x - state.players[1].x);
    const frame = armaxFrame({
      width,
      height,
      touch,
      reduced,
      bounds,
      distance,
      replayTop,
      halek: state.players[1].profile.id === HALEK_ID,
      previous,
      steps,
    });
    // Only a duo can have both a centred title and a live pause control.
    // Measure once at entry or after rotation, never on every hit.
    if (sequence?.kind !== 'duo' || state.paused) clockFraction = undefined;
    else if (clockFraction === undefined) {
      const bottom = match?.querySelector?.('.armax-chrono')?.getBoundingClientRect().bottom ?? 0;
      clockFraction = (bottom + 4) / height;
    }
    fitCaptions(composition.captions, frame, bounds, sequence, clockFraction ?? 0);
    const shade = composition.shade;
    if (shade?.visible) {
      shade.position.x = frame.centre;
      shade.position.y = (frame.top + frame.bottom) / 2;
      shade.scale.set(frame.width + 0.05, frame.height + 0.05, 1);
    }
    if (!previous || previous.height !== frame.height || previous.centre !== frame.centre) {
      camera.left = frame.left;
      camera.right = frame.right;
      camera.top = frame.top;
      camera.bottom = frame.bottom;
      camera.updateProjectionMatrix();
      viewBox = armaxViewBox(frame);
      syncOverlays();
    }
    const art = armaxBackdrop(frame, aspect, backdrop.position.x);
    backdrop.position.set(art.x, art.y, -2);
    backdrop.scale.set(art.width, art.height, 1);
    previous = frame;
    last = { state, tick, sequence: sequence?.kind, round: state.round, reduced, touch };
  }
  return {
    paint,
    resize,
    dispose() {
      additions.disconnect();
      last = previous = beacon = overlays = null;
    },
  };
}

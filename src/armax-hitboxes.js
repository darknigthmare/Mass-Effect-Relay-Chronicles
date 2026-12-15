// The simulation checks relative distances, preserving the original rounding
// at contact edges. The training overlay projects these same limits in world
// coordinates. Melee checks the opponent's foot, shots their own centre.
const REAR = 0.15;
const STANDING = { min: -1.2, max: 1.2 };
const ELEVATED = { min: -Infinity, max: 2.8 };
const LOW = { min: -Infinity, max: 0.5 };

function verticalRange(player, action) {
  if (action.effect === 'anti_air' || action.effect === 'launcher') return ELEVATED;
  if (action.level === 'low' && player.kit && !action.encounter) return LOW;
  return STANDING;
}

export function armaxMeleeBounds(player, action) {
  const vertical = verticalRange(player, action);
  const y = vertical === LOW ? 0 : player.y;
  return {
    left: player.x - (action.facing > 0 ? REAR : action.range),
    right: player.x + (action.facing > 0 ? action.range : REAR),
    bottom: y + vertical.min,
    top: y + vertical.max,
  };
}

export function armaxMeleeHits(player, action, target) {
  const dx = (target.x - player.x) * action.facing;
  if (dx < -REAR || dx > action.range) return false;
  const vertical = verticalRange(player, action);
  const dy = vertical === LOW ? target.y : target.y - player.y;
  return dy > vertical.min && dy < vertical.max;
}

const radiusOf = (shot) => shot.radius ?? 0.48;
const bottomOf = (target) => target.y + 0.18;
const topOf = (target) =>
  target.y + (Number.isFinite(target.profile.height) ? target.profile.height : 3.6) * 0.88;

export function armaxShotBounds(target, shot) {
  const radius = radiusOf(shot);
  // Traps expose a floor region, flying shots test against the target.
  const centre = shot.trap ? shot.x : target.x;
  return {
    left: centre - radius,
    right: centre + radius,
    bottom: shot.trap ? LOW.min : bottomOf(target),
    top: shot.trap ? LOW.max : topOf(target),
  };
}

export function armaxShotHits(target, shot) {
  return (
    !shot.armed &&
    Math.abs(target.x - shot.x) < radiusOf(shot) &&
    (shot.trap ? target.y < LOW.max : shot.y >= bottomOf(target) && shot.y <= topOf(target))
  );
}

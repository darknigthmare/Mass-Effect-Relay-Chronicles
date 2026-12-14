import { FRONTIER_VEHICLES } from './frontier-vehicles.js';
import { getLevelLayout, isLevelGround } from './level-layout-data.js';
import { findLevelPath, clearWalkableSegment } from './world-navigation.js';

const layout = getLevelLayout('therum');
const rover = FRONTIER_VEHICLES.mako;

function crossing(road, z) {
  for (let i = 1; i < road.points.length; i++) {
    const [x0, z0] = road.points[i - 1],
      [x1, z1] = road.points[i];
    if ((z0 - z) * (z1 - z) <= 0 && z0 !== z1) return x0 + ((x1 - x0) * (z - z0)) / (z1 - z0);
  }
}

// One transverse checkpoint covers both the mining road and the western
// approach. The saved encounter flag is the only key, even on a return visit.
export const THERUM_GATES = Object.freeze(
  ['encounter-1', 'encounter-2', 'boss'].map((key, i) => {
    const target = layout.pois[key],
      z = target.z + 9;
    const main = layout.paths[0];
    const flank = layout.paths.find((path) => path.kind !== 'main' && crossing(path, z) !== undefined);
    const stopZ = z + rover.radius + 1.25;
    return Object.freeze({
      id: 'therum:' + key,
      number: i + 1,
      target,
      z,
      x: crossing(main, z),
      west: crossing(flank, z),
      stop: Object.freeze({ x: crossing(main, stopZ), z: stopZ }),
      westStop: Object.freeze({ x: crossing(flank, stopZ), z: stopZ }),
    });
  }),
);

export function canDriveTherum(cleared, z, radius = rover.radius) {
  return radius <= rover.footRadius || THERUM_GATES.every((gate) => cleared.has(gate.id) || z >= gate.z + radius);
}

// Smooth the A* polyline by line of sight only. Preserve a tight turn instead
// of steering directly through a rock, especially at the edge of molten stone.
export function therumDrivePath(start, destination, cleared, walkable) {
  if (
    !start ||
    !destination ||
    typeof walkable !== 'function' ||
    !isLevelGround(layout, destination.x, destination.z, 0)
  )
    return null;
  const gate = THERUM_GATES.find((g) => !cleared.has(g.id) && destination.z < g.z + rover.radius);
  // Clicking the encounter itself always goes to its main drop-off. A driver
  // exploring the western fork can instead stop at that fork's own barrier.
  const stop = gate && Math.abs(destination.x - gate.west) < 5 ? gate.westStop : gate?.stop;
  const end = stop ?? destination;
  if (!walkable(start.x, start.z) || !walkable(end.x, end.z)) return null;
  if (clearWalkableSegment(start, end, walkable)) return [{ x: end.x, z: end.z }];
  const path = findLevelPath({ bounds: layout.bounds, start, destination: end, isWalkable: walkable });
  if (!path) return null;
  const route = [];
  let point = start;
  for (let i = 0; i < path.length; ) {
    let last = i;
    while (last + 1 < path.length && clearWalkableSegment(point, path[last + 1], walkable)) last++;
    if (!clearWalkableSegment(point, path[last], walkable)) return null;
    point = path[last];
    route.push(point);
    i = last + 1;
  }
  return route;
}

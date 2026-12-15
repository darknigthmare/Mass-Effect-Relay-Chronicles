// Two short convoy courses within the campaign. Coordinates are metres along
// the road (s) and metres to the right (x), independent of the world camera.
// Hazard radii already include the vehicle footprint.
import { FRONTIER_VEHICLES } from './frontier-vehicles.js';

const radius = FRONTIER_VEHICLES.mako.radius;
const width = 24;
const edge = width / 2 - radius;
const median = 2 + radius;
const lane = (edge + median) / 2;
const anticipation = 40;

function route(zone, title, destination, checkpoints, forks, hazards, storms) {
  const fixed = (items) => Object.freeze(items.map((item) => Object.freeze(item)));
  return Object.freeze({
    zone,
    title,
    destination,
    width,
    length: checkpoints.at(-1)[0],
    checkpoints: fixed(checkpoints.map(([s, name]) => ({ s, name }))),
    forks: fixed(forks.map(([start, end, left, right]) => ({ start, end, left, right }))),
    hazards: fixed(hazards.map(([s, x, kind]) => ({ s, x, kind, radius: kind === 'pulse' ? 2.7 : 2.2 }))),
    storms: fixed(storms.map(([start, end]) => ({ start, end }))),
  });
}

const noveria = route(
  'noveria',
  'Novéria · Traversée du col',
  'Pic 15',
  [
    [0, 'Garage du port'],
    [150, 'Abri du col'],
    [312, 'Entrée du Pic 15'],
  ],
  [
    [64, 116, 'Corniche', 'Viaduc'],
    [208, 260, 'Lac gelé', 'Galerie'],
  ],
  [
    [24, 0, 'pulse'],
    [47, 8, 'debris'],
    [80, 6, 'pulse'],
    [99, -3.5, 'debris'],
    [104, 9, 'debris'],
    [176, -8, 'debris'],
    [192, 3, 'pulse'],
    [224, -6, 'pulse'],
    [236, 3.5, 'debris'],
    [247, -9, 'pulse'],
    [282, -4, 'debris'],
    [295, 7, 'pulse'],
  ],
  [
    [35, 131],
    [181, 274],
  ],
);
const ilos = route(
  'ilos',
  'Ilos · Poursuite dans les ruines',
  'Vigil',
  [
    [0, 'Jardins'],
    [168, 'Atrium'],
    [336, 'Accès à Vigil'],
  ],
  [
    [72, 132, 'Aqueduc', 'Jardins bas'],
    [234, 294, 'Passage haut', 'Archives'],
  ],
  [
    [27, -6, 'debris'],
    [50, 8, 'pulse'],
    [88, 3.5, 'debris'],
    [98, -10, 'debris'],
    [115, 8, 'pulse'],
    [149, -6, 'debris'],
    [190, 7, 'debris'],
    [208, -4, 'debris'],
    [251, -9, 'pulse'],
    [263, 3.5, 'debris'],
    [280, -5, 'debris'],
    [311, 7, 'pulse'],
  ],
  [],
);

export function convoyRoute(zone) {
  return zone === 'noveria' ? noveria : zone === 'ilos' ? ilos : null;
}

function visibility(road, s, x) {
  for (const { start, end } of road.storms) {
    if (s < start || s > end) continue;
    // The covered gallery protects the right-hand lane in the second storm.
    const roof = road.forks[1];
    const cover = x > 0 ? Math.max(0, Math.min(1, (s - roof.start) / 10, (roof.end - s) / 10)) : 0;
    const snow = Math.min(1, (s - start) / 16, (end - s) / 16);
    return 96 - snow * (1 - cover) * 74;
  }
  return 96;
}

// Trips only persist at safe markers. No runtime pose, timer, in-flight turn,
// shield level or uncommitted choice can be imported from a save file.
function plainFields(value, keys, array = false) {
  if (!value || typeof value !== 'object') return false;
  const proto = Object.getPrototypeOf(value);
  if (
    array
      ? !Array.isArray(value) || proto !== Array.prototype
      : Array.isArray(value) || (proto !== null && proto !== Object.prototype)
  )
    return false;
  if (Reflect.ownKeys(value).length !== keys.length + Number(array)) return false;
  return keys.every((key) => {
    const field = Object.getOwnPropertyDescriptor(value, key);
    return field?.enumerable && Object.hasOwn(field, 'value');
  });
}

export function validConvoySnapshot(zone, raw) {
  try {
    const road = convoyRoute(zone);
    if (!road || !plainFields(raw, ['version', 'zone', 'checkpoint', 'hull', 'branches'])) return false;
    const { version, checkpoint, hull, branches } = raw;
    if (
      version !== 1 ||
      raw.zone !== zone ||
      !Number.isInteger(checkpoint) ||
      checkpoint < 0 ||
      checkpoint >= road.checkpoints.length ||
      !Number.isInteger(hull) ||
      hull < 10 ||
      hull > 100 ||
      hull % 10 !== 0 ||
      (checkpoint === 0 && hull !== 100)
    )
      return false;
    const passed = road.forks.filter((fork) => fork.end <= road.checkpoints[checkpoint].s);
    return (
      plainFields(
        branches,
        passed.map((_, i) => i),
        true,
      ) &&
      branches.length === passed.length &&
      branches.every((side) => side === 'left' || side === 'right')
    );
  } catch {
    return false;
  }
}

export function startConvoy(zone, snapshot = null) {
  const road = convoyRoute(zone);
  if (!road || (snapshot !== null && !validConvoySnapshot(zone, snapshot))) return null;
  const checkpoint = snapshot?.checkpoint ?? 0;
  const s = road.checkpoints[checkpoint].s;
  const hull = snapshot?.hull ?? 100;
  return {
    zone,
    checkpoint,
    s,
    x: 0,
    speed: 0,
    vx: 0,
    hull,
    checkpointHull: hull,
    shield: 100,
    hit: 0,
    recharge: 0,
    visibility: visibility(road, s, 0),
    branches: snapshot ? snapshot.branches.slice() : [],
    aim: null,
    nextHazard: road.hazards.filter((hazard) => hazard.s < s).length,
    status: s === road.length ? 'arrived' : 'driving',
  };
}

export function convoySnapshot(state) {
  const road = convoyRoute(state?.zone);
  if (!road || !road.checkpoints[state.checkpoint] || !Array.isArray(state.branches)) return null;
  const saved = {
    version: 1,
    zone: state.zone,
    checkpoint: state.checkpoint,
    hull: state.checkpointHull,
    branches: state.branches.slice(0, state.checkpoint),
  };
  return validConvoySnapshot(state.zone, saved) ? saved : null;
}

function approach(value, target, delta) {
  return value + Math.max(-delta, Math.min(delta, target - value));
}

function impact(car) {
  car.hull = Math.max(0, car.hull - (car.shield >= 40 ? 10 : 20));
  car.shield = Math.max(0, car.shield - 65);
  car.speed *= 0.55;
  car.hit = 1;
  car.recharge = 1.5;
  if (car.hull === 0) {
    car.status = 'wrecked';
    car.speed = car.vx = 0;
  }
}

// The coloured floor disc includes the width of the Mako. Sweep its centre
// along this step, including when the driver turns away before the midpoint.
// Discs do not overlap longitudinally and the convoy cannot reverse.
function checkDisc(road, car, x, s) {
  const hazard = road.hazards[car.nextHazard];
  if (!hazard || car.s < hazard.s - hazard.radius) return;
  const dx = car.x - x,
    ds = car.s - s;
  const lengthSquared = dx * dx + ds * ds;
  const along = (hazard.x - x) * dx + (hazard.s - s) * ds;
  const t = lengthSquared ? Math.max(0, Math.min(1, along / lengthSquared)) : 0;
  if (Math.hypot(x + t * dx - hazard.x, s + t * ds - hazard.s) <= hazard.radius) {
    impact(car);
    car.nextHazard++;
  } else if (car.s >= hazard.s + hazard.radius) car.nextHazard++;
}

// Integrate only the private copy owned by the current step. Substeps cap
// forward travel at 20 cm, even on a low-refresh display.
function advance(road, car, controls, dt) {
  const steer = controls.steer === 1 || controls.steer === -1 ? controls.steer : 0;
  const brake = controls.brake === true;
  const throttle = !brake && controls.throttle === true;
  const target = throttle ? (controls.boost === true ? 24 : 16) : 0;
  car.speed = approach(car.speed, target, (brake ? 32 : throttle ? 15 : 8) * dt);
  car.hit = Math.max(0, car.hit - dt * 2);
  car.recharge = Math.max(0, car.recharge - dt);
  if (!car.recharge) car.shield = Math.min(100, car.shield + dt * 30);

  const before = car.s,
    previousX = car.x;
  car.s = Math.min(road.length, car.s + car.speed * dt);
  const i = road.forks.findIndex((fork) => car.s >= fork.start - anticipation && car.s <= fork.end);
  const fork = road.forks[i];
  if (!fork) car.aim = null;
  else if (car.s < fork.start) {
    // A tap during the approach is enough to set the assisted lane.
    if (steer) car.aim = steer < 0 ? 'left' : 'right';
    else if (!car.aim) car.aim = i === 0 ? 'left' : 'right';
  } else if (before < fork.start) {
    // The lane is committed by the physical crossing, including late turns.
    car.aim = car.x < 0 ? 'left' : car.x > 0 ? 'right' : car.aim || 'left';
    car.branches.push(car.aim);
  }

  const side = car.aim === 'left' ? -1 : car.aim === 'right' ? 1 : steer;
  const limit = Math.min(10, car.speed * 0.8);
  const correction = (lane * side - car.x) * 5;
  const lateral = controls.assist === true ? Math.max(-limit, Math.min(limit, correction)) : steer * limit;
  car.vx = approach(car.vx, lateral, 40 * dt);
  car.x += car.vx * dt;

  // The island blocks crossing between branches. Glancing impacts are
  // charged once. Holding against the edge cannot drain a stationary car.
  const inside = fork && car.s >= fork.start;
  const min = inside && side > 0 ? median : -edge;
  const max = inside && side < 0 ? -median : edge;
  if (car.x < min || car.x > max) {
    const atNose = inside && before < fork.start && Math.abs(car.x) < median;
    if (car.speed > 3 && (Math.abs(car.vx) > 3 || atNose)) impact(car);
    car.x = Math.min(max, Math.max(min, car.x));
    car.vx = 0;
  }
  if (car.status === 'driving') checkDisc(road, car, previousX, before);

  car.visibility = visibility(road, car.s, car.x);
  if (car.status !== 'driving') return;
  if (car.s >= road.checkpoints[car.checkpoint + 1].s) {
    car.checkpoint++;
    car.checkpointHull = car.hull;
    car.shield = 100;
    car.recharge = 0;
  }
  if (car.s === road.length) {
    car.status = 'arrived';
    car.speed = car.vx = 0;
  }
}

export function stepConvoy(state, controls, dt) {
  const road = convoyRoute(state?.zone);
  if (!road || state.status !== 'driving' || !Number.isFinite(dt) || dt <= 0) return state;
  const car = { ...state, branches: state.branches.slice() };
  const duration = Math.min(dt, 0.25);
  const steps = Math.ceil(duration * 120);
  for (let i = 0; i < steps && car.status === 'driving'; i++) advance(road, car, controls ?? {}, duration / steps);
  return car;
}

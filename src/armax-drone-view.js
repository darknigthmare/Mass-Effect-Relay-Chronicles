import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { armaxDrone } from './armax-sequence.js';

// Keela's local support module. Bake the casing and lens into a single
// colour buffer so it needs neither lights nor a separate texture download.
function droneGeometry() {
  const parts = [];
  const light = new THREE.Vector3(-0.4, 0.85, 0.7).normalize(),
    normal = new THREE.Vector3();
  function section(part, colour, lit = true) {
    const shade = new THREE.Color(colour),
      colours = [];
    const normals = part.attributes.normal;
    for (let i = 0; i < normals.count; i++) {
      const strength = lit ? 0.28 + 0.72 * Math.max(0, normal.fromBufferAttribute(normals, i).dot(light)) : 1;
      colours.push(strength * shade.r, strength * shade.g, strength * shade.b);
    }
    part.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
    parts.push(part);
  }
  section(new THREE.CylinderGeometry(0.2, 0.15, 0.22, 8), 0x627b89);
  section(new THREE.CylinderGeometry(0.15, 0.23, 0.09, 8).translate(0, 0.135, 0), 0xffc974);
  for (const sign of [-1, 1]) {
    section(new THREE.BoxGeometry(0.27, 0.085, 0.18).translate(sign * 0.24, 0.055, 0), 0x456278);
    section(new THREE.CylinderGeometry(0.12, 0.085, 0.21, 8).translate(sign * 0.32, 0.04, 0), 0xe29847);
    section(new THREE.CylinderGeometry(0.07, 0.075, 0.055, 8).translate(sign * 0.32, -0.085, 0), 0x87f3ff, false);
  }
  section(new THREE.CylinderGeometry(0.105, 0.105, 0.11, 12).rotateX(Math.PI / 2).translate(0, 0, 0.18), 0x101f2e);
  section(
    new THREE.CylinderGeometry(0.067, 0.067, 0.03, 12).rotateX(Math.PI / 2).translate(0, 0, 0.238),
    0xfff1ac,
    false,
  );
  const result = mergeGeometries(parts);
  for (const part of parts) part.dispose();
  return result;
}

function buildDrone({ mesh, plane, ring, floor }, side) {
  const model = mesh(droneGeometry(), 7, { vertexColors: true });
  const area = mesh(ring, 5, { color: side ? '#ffb366' : '#72ecff' });
  const meter = mesh(new THREE.RingGeometry(0.83, 1, 40, 1, Math.PI / 2), 7, { color: '#ffde85' });
  const field = mesh(new THREE.CylinderGeometry(0.04, 1, 1, 20, 1, true), 5, { color: '#ffe29c' });
  const cross = [mesh(plane, 7, { color: '#ffdfb1' }), mesh(plane, 7, { color: '#ffdfb1' })];
  return (shot, broken, reduced) => {
    model.visible = meter.visible = field.visible = !!shot;
    area.visible = !!shot || !!broken;
    for (const mark of cross) mark.visible = !!broken;
    if (broken) {
      const amount = reduced ? 1 : broken.frames / 20;
      cross.forEach((mark, i) => {
        mark.position.set(broken.x, floor + 0.62, 0.96);
        mark.scale.set(0.59, 0.072, 1);
        mark.rotation.z = i ? -0.79 : 0.79;
        mark.material.opacity = amount;
      });
      area.position.set(broken.x, floor + 0.05, 0.56);
      area.scale.set(0.9 - 0.34 * amount, 0.14, 1);
      area.material.opacity = amount;
    }
    if (!shot) return;
    const active = !shot.armed;
    const progress = 1 - THREE.MathUtils.clamp(shot.armed / 30, 0, 1);
    const y = floor + 0.95 + (reduced ? 0 : Math.sin(progress * Math.PI) * 0.13);
    model.position.set(shot.x, y, 0.89);
    model.rotation.set(0.22, reduced ? 0 : (progress - 0.5) * 0.5, 0);
    field.position.set(shot.x, (y + floor) / 2, 0.6);
    field.scale.set(shot.radius, y - floor, 0.25);
    field.material.opacity = active ? 0.48 : 0.19;
    area.position.set(shot.x, floor + 0.06, 0.6);
    area.scale.set(shot.radius, 0.13, 1);
    area.material.opacity = 0.95;
    // This is a countdown of the vulnerable window, not a decorative loop.
    meter.position.set(shot.x, y, 0.88);
    meter.scale.setScalar(0.53);
    meter.geometry.setDrawRange(0, 6 * (active ? 40 : Math.ceil((40 * shot.armed) / 30)));
    meter.material.color.set(active ? '#fffced' : '#ffc16e');
  };
}

export function createDroneView(options) {
  const slots = [];
  return (state, reduced) => {
    state.players.forEach((p, i) => {
      const shot = armaxDrone(state, i);
      const broken = p.kit?.droneDestroyed;
      if (shot || broken) slots[i] ??= buildDrone(options, i);
      slots[i]?.(shot, broken, reduced);
    });
  };
}

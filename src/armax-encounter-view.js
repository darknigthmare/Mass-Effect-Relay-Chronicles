import * as THREE from 'three';
import { HALEK_ID, triageSignals } from './armax-triage.js';
import { IVEN_ID } from './armax-thermal.js';

// No hit test depends on these optional images. Numbers, cable, probe reticle,
// jet reach and the frozen patch are also drawn with plain geometry.
export function createEncounterView({ profile, effects, mesh, plane, disk, ring, resources, floor, layer }) {
  const triage = profile.id === HALEK_ID;
  if (!triage && profile.id !== IVEN_ID) return null;
  const labels = ['×', '1', '2', '3'].map((text) => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 96;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#07121a';
    ctx.beginPath();
    ctx.arc(48, 48, 46, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 74px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 48, 51);
    const map = new THREE.CanvasTexture(canvas);
    resources.add(map);
    return map;
  });
  const beacons = triage
    ? Array.from({ length: 3 }, () => ({
        zone: mesh(plane, 4, {}),
        badge: mesh(plane, 7, { map: labels[0] }),
        cable: mesh(plane, 5, {}),
      }))
    : [];
  function paintTriage(boss) {
    const signals = triageSignals(boss.action);
    beacons.forEach(({ zone, badge, cable }, i) => {
      const signal = signals[i];
      zone.visible = badge.visible = !!signal;
      cable.visible = !!signal?.number && signals.length === 2;
      if (!signal) return;
      const { x, number, highlight, active } = signal;
      const colour = active ? '#fff2a8' : highlight ? '#ffad39' : number ? '#ff7662' : '#8ba2b5';
      const height = active ? 1.3 : highlight ? 0.36 : 0.18;
      zone.position.set(x, floor + height / 2, 0.73);
      zone.scale.set(2 * boss.action.areaRadius, height, 1);
      zone.material.color.set(colour);
      zone.material.opacity = active ? 0.88 : 0.72;
      badge.position.set(x, floor - 0.88, 0.74);
      badge.scale.setScalar(active || highlight ? 0.86 : 0.68);
      badge.material.map = labels[number];
      badge.material.color.set(colour);
      if (cable.visible) {
        cable.position.set((boss.x + x) / 2, floor - 0.12, 0.72);
        cable.scale.set(Math.abs(boss.x - x), 0.07, 1);
        cable.material.color.set(colour);
      }
    });
  }

  const probe =
    triage &&
    mesh(effects.probe ? plane : disk, 7, effects.probe ? { map: effects.probe.texture } : { color: 0xffaa44 });
  const reticle = triage && mesh(new THREE.RingGeometry(0.94, 1, 6), 8, { color: 0xffe496 });
  function paintProbe(action, reduced) {
    const target = action?.probe;
    probe.visible = reticle.visible = !!target && !target.disabled && action.frame <= action.startup + action.active;
    if (!probe.visible) return;
    const { x, y, radius } = target;
    const dir = Math.sign(action.targetX - x) || action.facing;
    probe.position.set(x, floor + y, 0.9);
    if (effects.probe) probe.scale.set(dir * 2 * radius, (2 * radius) / effects.probe.aspect, 1);
    else probe.scale.set(radius * 0.75, radius * 0.4, 1);
    reticle.position.copy(probe.position);
    reticle.scale.setScalar(radius + 0.1);
    if (reduced) return;
    const dx = action.targetX - x;
    const span = Math.hypot(dx, y);
    layer.show('scan', x + dx / 2, floor + y / 2, span, 0.72, dir, -dir * Math.atan2(y, Math.abs(dx)));
  }

  const patch = !triage && mesh(plane, 4, { color: 0x66ccff, opacity: 0.7 });
  const rim = !triage && mesh(ring, 5, { color: 0xcff6ff });
  const valve = !triage && mesh(plane, 7, { map: labels[1] });
  const reach = !triage && mesh(plane, 4, { color: 0xffaa43 });
  function paintThermal(boss, x, reduced) {
    const action = boss.action,
      data = boss.encounterState.thermal;
    const zone = data.zone;
    patch.visible = rim.visible = !!zone;
    if (zone) {
      patch.position.set(zone.x, floor + 0.08, 0.63);
      patch.scale.set(2 * zone.radius, 0.16, 1);
      rim.position.set(zone.x, floor + 0.12, 0.67);
      rim.scale.set(zone.radius, 0.22, 1);
      if (!reduced) layer.show('frost', zone.x, floor + 0.46, 2 * zone.radius, Math.min(0.98, zone.frames / 20));
    }
    valve.visible = action?.thermal === 'reload';
    if (valve.visible) {
      valve.position.set(x, floor + boss.profile.height + 0.51, 0.84);
      valve.material.map = labels[data.valve];
      valve.scale.setScalar(0.86);
      if (!reduced)
        layer.show(
          'steam',
          x + action.facing * 0.8,
          floor + 1.15,
          1.9,
          0.32 + (0.45 * data.pressure) / 100,
          action.facing,
        );
    }
    reach.visible = action?.thermal === 'jet' && action.frame <= action.startup + action.active;
    if (reach.visible) {
      const active = action.frame > action.startup;
      const centre = boss.x + (action.facing * action.range) / 2;
      reach.position.set(centre, floor + 1.23, 0.66);
      reach.scale.set(action.range, active ? 0.57 : 0.08, 1);
      reach.material.opacity = active ? 0.76 : 0.92;
      if (!reduced && active) layer.show('heat', centre, floor + 1.23, action.range, 1, action.facing);
    }
    if (!reduced && action?.thermal === 'capsule' && action.frame <= action.startup) {
      const t = action.frame / action.startup;
      const y = 1.65 * (1 - t) + 0.15 + 4 * t * (1 - t);
      layer.show('capsule', x + (action.targetX - x) * t, floor + y, 1.15, 1, action.facing);
    }
  }

  // A loose spent cell falls from the belt during recovery. Its trajectory
  // depends only on the action frame, so hitstop and pause freeze it as well.
  const cell = mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.36, 10), 6, { color: 0xfbd48f });
  const band = mesh(new THREE.CylinderGeometry(0.092, 0.092, 0.14, 10), 7, { color: 0x1c4052 });
  function paint(boss, x, reduced) {
    layer.clear();
    if (triage) {
      paintTriage(boss);
      paintProbe(boss.action, reduced);
    } else paintThermal(boss, x, reduced);
    const frame = boss.action?.ejectionFrame;
    cell.visible = band.visible = frame > 0;
    if (!cell.visible) return;
    const t = reduced ? 1 : Math.min(1, frame / 31);
    const origin = boss.action.ejectionX ?? x;
    const side = origin > 5.5 ? -1 : origin < -5.5 ? 1 : -boss.facing;
    cell.position.set(origin + side * (0.34 + 1.08 * t), floor + 1.76 + 1.26 * t - 2.92 * t * t, 0.82);
    cell.rotation.z = side * t * Math.PI * 2.5;
    band.position.copy(cell.position);
    band.rotation.copy(cell.rotation);
  }
  return { paint };
}

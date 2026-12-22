import * as THREE from 'three';
import { TEAM_RULES } from './armax-team.js';

const { clamp, lerp, smoothstep } = THREE.MathUtils;
const sideColours = ['#72ecff', '#ffb366'];

// Stage the two or three native portraits as one group. Ease away from the
// collision centres only while input and the fight clock are suspended.
// Keeping every offset in facing space also handles changes of side at a wall.
export function sequenceStaging(sequence, positions, layouts, partner, reduced) {
  const { owner, kind, duration, frame, contact, phase } = sequence;
  const rival = 1 - owner;
  const dir = positions[owner] < positions[rival] ? 1 : -1;
  const lead = layouts[owner].width,
    target = layouts[rival].width;
  const reserve = partner?.layout.width ?? 0;
  const gap = (lead + target) / 2 + (kind === 'duo' ? 1.08 : 1.7);
  const space = partner ? (lead + reserve) / 2 + 0.32 : 0;
  // The lead is stationary through both impacts. Anchoring the framing
  // here keeps target knockback from moving the whole cast at the last hit.
  const centre = clamp((sequence.anchor ?? (positions[owner] + positions[rival]) / 2) * dir, -1.6, 1.6);
  const base = clamp(centre - gap / 2 + space * 0.32, -7.82 + space + reserve / 2, 7.82 - gap - target / 2);
  const focus = reduced ? 1 : smoothstep(frame, 0, 12) * smoothstep(duration - frame, 1, 15);
  const accent = kind === 'duo' && !reduced ? Math.max(0, 1 - Math.abs(contact) / 8) : 0;
  const shift = phase === 'lead' ? 0.32 * accent : 0;
  const xs = positions.slice();
  xs[owner] = lerp(positions[owner], dir * (base + shift), focus);
  xs[rival] = lerp(positions[rival], dir * (base + gap + 0.18 * accent), focus);
  const rear = clamp(
    dir * (base - space + (phase === 'partner' ? 0.36 * accent : 0)),
    -7.85 + reserve / 2,
    7.85 - reserve / 2,
  );
  return { xs, rear, dir, focus };
}

function lightCone() {
  const shape = new THREE.PlaneGeometry(1, 1, 20, 8);
  const position = shape.attributes.position,
    colours = [];
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i),
      y = position.getY(i);
    position.setX(i, x * (0.85 - 0.46 * y));
    colours.push(1, 1, 1, Math.cos(x * Math.PI) ** 2 * (0.5 - y));
  }
  shape.setAttribute('color', new THREE.Float32BufferAttribute(colours, 4));
  return shape;
}

// A curved, tapered ribbon from the contributing fighter to the target.
// Update vertices in place, including depth and falloff along the arc.
function ribbonGeometry() {
  const shape = new THREE.PlaneGeometry(1, 1, 28, 2);
  const colours = [];
  for (let row = 0; row <= 2; row++)
    for (let i = 0; i <= 28; i++) colours.push(1, 1, 1, row === 1 ? Math.sin((Math.PI * (i + 0.5)) / 29) ** 0.45 : 0);
  shape.setAttribute('color', new THREE.Float32BufferAttribute(colours, 4));
  return shape;
}

function drawArc(ribbon, start, end, lift, progress, width) {
  const position = ribbon.geometry.attributes.position;
  for (let i = 0; i <= 28; i++) {
    const t = (progress * i) / 28;
    const bend = 4 * t * (1 - t);
    const x = lerp(start.x, end.x, t),
      y = lerp(start.y, end.y, t) + lift * bend;
    for (let row = 0; row <= 2; row++) position.setXYZ(row * 29 + i, x, y + width * (row - 1), 0.38 * bend);
  }
  position.needsUpdate = true;
  ribbon.visible = true;
}

// One assembly per view, built only when a confirmed sequence is first seen.
// The parent mesh factory owns all geometries and materials for disposal.
function buildSequence({ mesh, body, plane, disk, floor, overlayLayer }) {
  const pieces = [];
  const part = (geometry, order, material = {}) => {
    const result = mesh(geometry, order, material);
    pieces.push(result);
    return result;
  };
  const shade = part(plane, 1, { color: '#020b1a' });
  shade.position.set(0, 4.5, -0.4);
  shade.scale.set(32, 18, 1);
  const cone = part(lightCone(), 1, { vertexColors: true, blending: THREE.AdditiveBlending });
  const reserve = part(body, 1, { alphaTest: 32 / 255 });
  const shadow = part(disk, 1, { color: '#010712' });
  const orbit = new THREE.TorusGeometry(1, 0.038, 5, 52, Math.PI * 1.65);
  const hoops = Array.from({ length: 3 }, () => part(orbit, 5));
  const ribbon = part(ribbonGeometry(), 5, {
    vertexColors: true,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
  ribbon.frustumCulled = false;
  const pulse = part(new THREE.TorusGeometry(1, 0.055, 6, 48), 7);
  const shell = part(new THREE.CylinderGeometry(1, 1, 1, 24, 1, true), 4, { color: '#64efdc' });
  const check = [part(plane, 7), part(plane, 7)];
  const layer = overlayLayer();
  function clear() {
    for (const item of pieces) item.visible = false;
    layer.clear();
  }
  function show(sequence, staging, layouts, partner, reduced, intensity) {
    clear();
    const { owner, phase, kind, frame, contact, duration } = sequence;
    const { xs, dir, rear, focus } = staging;
    const target = layouts[1 - owner],
      lead = layouts[owner];
    const tx = xs[1 - owner],
      lx = xs[owner];
    const hit = kind === 'duo',
      activePartner = partner && (phase === 'partner' || phase === 'locate');
    const colour = sideColours[owner];
    const accent = hit ? (activePartner ? '#ffe8ac' : colour) : '#82ffe0';
    const alpha = reduced ? 1 : focus;
    const elapsed = reduced ? 0 : frame;
    const source = activePartner ? partner.layout : lead;
    // The assisting member stands farther upstage. Its trajectory must
    // pass behind the lead, particularly when Dalo supports a tall fighter.
    ribbon.renderOrder = activePartner ? 1 : 5;
    const origin = { x: (activePartner ? rear : lx) + dir * source.width * 0.25, y: floor + source.height * 0.54 };
    const end = { x: tx - dir * target.width * 0.22, y: floor + target.height * 0.5 };
    shade.visible = true;
    shade.material.opacity = alpha * (reduced ? 0.25 : 0.42);
    if (partner) {
      const size = 0.94;
      reserve.visible = shadow.visible = true;
      reserve.material.map = partner.texture;
      reserve.material.opacity = alpha;
      reserve.position.set(rear, floor + 0.19 - partner.layout.foot * size, 0.12);
      reserve.scale.set(dir * partner.layout.width * size, partner.layout.height * size, 1);
      shadow.position.set(rear, floor + 0.19, 0);
      shadow.scale.set(partner.layout.width * 0.32, 0.095, 1);
      shadow.material.opacity = 0.5 * alpha;
    }
    if (!reduced) {
      cone.visible = true;
      cone.material.color.set(accent);
      cone.material.opacity = 0.32 * alpha * intensity;
      cone.position.set(activePartner ? rear : lx, floor + 3.8, -0.1);
      cone.scale.set(source.width * 1.8, 7.6, 1);
    }
    if (hit) {
      if (phase !== 'exit') {
        const next = activePartner ? TEAM_RULES.duoPartnerHit : TEAM_RULES.duoLeadHit;
        const progress = smoothstep(frame, next - 12, next);
        const charge = hoops[0];
        charge.visible = true;
        charge.material.color.set(accent);
        charge.position.set(activePartner ? rear : lx, floor + 0.15, 0.6);
        charge.rotation.set(1.35, 0, elapsed * 0.09);
        charge.scale.setScalar(source.width * 0.52);
        charge.material.opacity = alpha;
        if (!reduced && progress > 0 && frame <= next + 4) {
          drawArc(ribbon, origin, end, activePartner ? 2.45 : 0.52, progress, 0.17);
          ribbon.material.color.set(accent);
          ribbon.material.opacity = (1 - smoothstep(frame, next, next + 5)) * intensity;
        }
      }
      // The two contact rings begin precisely on the damage steps, not on
      // a timer started by the attack button or a speculative animation.
      if (contact >= 0 && contact < 12) {
        const age = contact / 12;
        pulse.visible = true;
        pulse.position.set(end.x, end.y, 0.92);
        pulse.scale.setScalar(reduced ? 0.49 : 0.22 + age * 0.86);
        pulse.material.color.set(accent);
        pulse.material.opacity = reduced ? 0.92 : 1 - age;
        if (!reduced) layer.show('impact', end.x, end.y, 1.7 + 0.54 * age, (1 - age) * 0.98, dir);
      }
      return;
    }
    // Both finishers are non-damaging. Trace the extraction perimeter,
    // close a translucent safety field and acknowledge the secured target.
    const progress = frame / duration;
    const radius = target.width * 0.58;
    const locked = phase === 'clear';
    const height = target.height + 0.18;
    const rise = reduced ? (phase === 'locate' ? 0 : 1) : smoothstep(progress, 0.27, 0.66);
    if (!reduced && progress < 0.42) {
      drawArc(ribbon, origin, { x: tx, y: floor + 0.12 }, 0.66, smoothstep(progress, 0.03, 0.28), 0.095);
      ribbon.material.color.set(colour);
      ribbon.material.opacity = 0.9 * alpha * (1 - smoothstep(progress, 0.3, 0.42)) * intensity;
    }
    shell.visible = rise > 0;
    shell.position.set(tx, floor + (height * rise) / 2, 0.35);
    shell.scale.set(radius, height * rise, radius);
    shell.material.opacity = 0.12 * alpha;
    for (const [i, hoop] of hoops.entries()) {
      hoop.visible = i === 0 || rise > 0;
      hoop.rotation.set(1.41, 0, i * 2 + elapsed * 0.036 * (i === 1 ? -1 : 1));
      hoop.position.set(tx, floor + 0.08 + (rise * height * i) / 2, 0.48);
      hoop.scale.setScalar(radius);
      hoop.material.color.set(locked ? accent : colour);
      hoop.material.opacity = alpha * (i === 1 ? 0.42 : 0.84);
    }
    if (locked) {
      const centre = floor + target.height + 0.84;
      for (const [i, line] of check.entries()) {
        line.visible = true;
        line.position.set(tx + (i ? 0.12 : -0.23), centre + (i ? 0.04 : -0.09), 0.9);
        line.scale.set(i ? 0.66 : 0.35, 0.095, 1);
        line.rotation.z = i ? 0.83 : -0.77;
        line.material.color.set(accent);
        line.material.opacity = alpha;
      }
    }
  }
  return { clear, show };
}

export function createSequenceView(options) {
  let assembly;
  return (sequence, positions, layouts, partner, reduced, intensity) => {
    if (!sequence) {
      assembly?.clear();
      return null;
    }
    assembly ??= buildSequence(options);
    const staging = sequenceStaging(sequence, positions, layouts, partner, reduced);
    assembly.show(sequence, staging, layouts, partner, reduced, intensity);
    return staging;
  };
}

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// Layout in the original 16 × 9 view. Each prop has its own floor contact
// behind the combat plane at y=1.8. Lights follow the fixtures in the art.
// Bounds are the selected native images' visibleBoundsAt51 (lot 22 manifest).
//           name, x, floor, visible height, bounds, light x/y, tint, trim
const placements = [
  ['Borne de caution', -5.7, 2.69, 2.38, [169, 24, 1146, 1175], -6.84, 8.07, 0xffaa61, 'hose'],
  ['Comptoir des transitaires', 5.43, 2.12, 1.91, [50, 17, 1485, 996], 2.92, 6.65, 0xffbb68, 'rail'],
  ['Module de triage', -5.65, 2.67, 1.64, [135, 84, 1463, 996], -4.58, 7.63, 0xc6e9ff, 'rim'],
  ['Casier de preuve', 5.69, 2.17, 2.86, [142, 10, 1061, 1297], -1.59, 4.24, 0xff934b, 'rail'],
  ['Treuil de cale', 5.57, 2.53, 1.55, [47, 100, 1490, 935], -1.7, 8.76, 0xffc78b, 'hose'],
  ['Kiosque des contrats', -5.51, 2.24, 1.69, [20, 76, 1517, 950], 0.23, 4.85, 0xffcd99, 'rim'],
  ['Amarre télescopique', -5.49, 2.79, 1.03, [19, 26, 2158, 706], 0, 6.29, 0xffbd73, 'hose'],
  ['Banc acoustique', 5.4, 2.65, 1.44, [156, 15, 1618, 868], -2.9, 8.92, 0xffb967, 'rim'],
  ['Coffre de garantie', 5.69, 2.56, 1.69, [21, 49, 1517, 980], -1.63, 6.74, 0xff975b, 'rim'],
  ['Séparateur de vivres', -5.63, 2.69, 1.45, [23, 38, 1737, 855], 3.77, 5.88, 0xffcf88, 'rail'],
  ['Chariot de minerai', 5.32, 2.64, 1.49, [17, 73, 1756, 852], 6.52, 8.77, 0xff9152, 'rail'],
  ['Presse de déconstruction', 5.45, 2.78, 2.23, [15, 5, 1522, 1015], -2.19, 8.88, 0x97d1ff, 'rim'],
  ['Bac hydroponique', -5.49, 2.56, 1.56, [9, 10, 1746, 882], 4.11, 5.16, 0xd59eff, 'hose'],
  ['Conteneur du Lest Gris', 5.56, 2.56, 1.93, [36, 20, 1501, 998], 1.16, 5.53, 0xff9541, 'rail'],
  ['Vanne de ballast', -5.62, 2.44, 1.78, [41, 11, 1496, 1008], 0.29, 6.82, 0x54edee, 'hose'],
  ['Cabine de combinaison', 5.23, 2.88, 2.76, [43, 15, 1270, 1156], 2.04, 7.9, 0xbde0ff, 'rim'],
  ['Cartouche thermique', 5.69, 2.33, 0.84, [33, 43, 2145, 686], -2.35, 7.93, 0xff8955, 'hose'],
  ['Antenne de témoignage', -5.72, 2.35, 3.27, [277, 115, 915, 1135], 0, 4.04, 0xa6f8c9, 'rim'],
  ['Registre isolé', -5.73, 2.59, 1.45, [46, 106, 1486, 956], -0.22, 6.19, 0x5abaff, 'rim'],
  ["Rampe d'évacuation", 5.23, 2.44, 1.63, [29, 34, 1727, 845], 6.21, 6.47, 0xffb87d, 'rail'],
];

const stages = new Map(
  placements.map(([name, x, floor, height, bounds, lightX, lightY, tint, trim], i) => {
    const number = String(i + 1).padStart(2, '0');
    const id = 'nacre_prop_' + number;
    const sprite = 'assets/armax/lot22/originals/props/' + id + (number === '18' ? '_r1' : '') + '.png';
    return [
      'nacre_stage_' + number,
      Object.freeze({ id, name, sprite, x, floor, height, bounds: Object.freeze(bounds), lightX, lightY, tint, trim }),
    ];
  }),
);

export const armaxStageProp = (stageId) => stages.get(stageId) ?? null;

// A soft-edged light or contact shadow using vertex alpha. No extra textures.
function falloff(beam = false) {
  const geometry = new THREE.PlaneGeometry(1, 1, 20, 16);
  const { position } = geometry.attributes;
  const colors = [];
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i),
      y = position.getY(i);
    let alpha;
    if (beam) {
      // The fixture sits at the top. The lower end fans out and fades.
      position.setX(i, x * (0.65 - 0.7 * y));
      alpha = Math.cos(x * Math.PI) ** 2 * (0.5 + y) * Math.min(1, (0.5 - y) * 10);
    } else {
      alpha = Math.max(0, 1 - 4 * (x * x + y * y)) ** 2;
    }
    colors.push(1, 1, 1, alpha);
  }
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 4));
  return geometry;
}

// Keep the nearest hardware entirely below the warning badges. Bake simple
// directional shading into the rails and fittings and submit them together.
function dockTrim({ trim, tint }) {
  const parts = [];
  const light = new THREE.Vector3(-0.2, 0.85, 0.48).normalize();
  const normal = new THREE.Vector3();
  function add(part, shade) {
    const color = new THREE.Color(shade);
    const normals = part.attributes.normal;
    const colors = [];
    for (let i = 0; i < normals.count; i++) {
      const diffuse = 0.24 + 0.76 * Math.max(0, normal.fromBufferAttribute(normals, i).dot(light));
      colors.push(color.r * diffuse, color.g * diffuse, color.b * diffuse);
    }
    part.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    parts.push(part);
  }
  for (const side of [-1, 1]) {
    const beam = (x, y, z, w, h, d, tint) =>
      add(new THREE.BoxGeometry(w, h, d).rotateX(0.25).translate(x * side, y, z), tint);
    if (trim === 'hose') {
      const bend = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 4.7, -0.27, 0),
        new THREE.Vector3(side * 5.72, 0.06, 0.22),
        new THREE.Vector3(side * 6.65, 0.16, 0.16),
        new THREE.Vector3(side * 9.3, 0.12, 0),
      ]);
      add(new THREE.TubeGeometry(bend, 16, 0.103, 10, false), 0x53565b);
    } else if (trim === 'rail') {
      beam(7.02, 0.09, 0, 4.3, 0.18, 0.18, 0x46424a);
      beam(7.02, 0.18, 0, 4.34, 0.048, 0.23, 0x999286);
    } else {
      beam(7.75, 0.07, 0, 2.9, 0.22, 0.25, 0x4e5660);
      beam(7.75, 0.2, 0, 2.86, 0.035, 0.17, 0x8a8d8c);
    }
    const mount = trim === 'rail' ? 5.04 : 6.44;
    beam(mount, 0.09, 0.3, 0.48, 0.36, 0.24, 0x665c53);
    beam(mount, 0.16, 0.49, 0.4, 0.16, 0.09, 0x191d21);
    beam(mount, 0.17, 0.57, 0.3, 0.07, 0.04, tint);
  }
  const geometry = mergeGeometries(parts);
  for (const part of parts) part.dispose();
  return geometry;
}

export function createArmaxStage({ stageId, propTexture, mesh, backdrop, resources }) {
  const prop = armaxStageProp(stageId);
  if (propTexture) resources.add(propTexture);
  if (!prop) return { paint() {} };

  // Render behind fighters (orders 2/3), shadows (1) and all gameplay cues.
  const gradient = falloff();
  const light = { vertexColors: true, color: prop.tint, blending: THREE.AdditiveBlending };
  const halo = mesh(gradient, -6, light);
  halo.scale.set(3.75, 1.42, 1);
  const shaft = mesh(falloff(true), -6, light);
  const length = prop.lightY - prop.floor;
  shaft.scale.set(3.2, length, 1);
  const reflection = mesh(gradient, -5, light);
  reflection.scale.set(2.7, 0.38, 1);
  const trim = mesh(dockTrim(prop), 0, { vertexColors: true });
  let art, shadow, centre;
  if (propTexture) {
    const [l, t, r, b] = prop.bounds;
    const { width, height } = propTexture.image;
    const unit = prop.height / (b - t);
    centre = prop.x + ((width - l - r) / 2) * unit;
    art = mesh(new THREE.PlaneGeometry(width * unit, height * unit), -3, {
      map: propTexture,
      alphaTest: 32 / 255,
      color: 0xc8cbd3,
    });
    art.position.set(centre, prop.floor + (b - height / 2) * unit, -0.8);
    shadow = mesh(gradient, -4, { vertexColors: true, color: 0x01040a, opacity: 0.76 });
    shadow.scale.set(1.36 * (r - l) * unit, 0.41, 1);
    shadow.position.set(prop.x, prop.floor + 0.015, -0.9);
  }

  function paint(state, reduced, intensity = 1) {
    // Fixed simulation coordinates keep the lights still during pause and hitstop.
    // Use the five Nacre depth coefficients without moving the actual floor.
    const gain = reduced ? 0 : intensity;
    const focus = (state.players[0].x + state.players[1].x) / 2;
    const pan = gain ? -THREE.MathUtils.clamp(focus / 6.5, -1, 1) * 0.8 * gain : 0;
    const pulse = reduced ? 0 : Math.sin(state.frame / 83 + prop.lightX);
    backdrop.position.x = pan * 0.08;
    halo.position.set(prop.lightX + backdrop.position.x, prop.lightY, -1.7);
    halo.material.opacity = (0.18 + pulse * 0.045) * intensity;
    shaft.position.set(prop.lightX + pan * 0.25, prop.lightY - length / 2, -1.5);
    shaft.material.opacity = (0.125 + pulse * 0.025) * intensity;
    if (art) {
      art.position.x = centre + pan * 0.55;
      shadow.position.x = prop.x + pan * 0.55;
    }
    reflection.position.set(prop.lightX + pan, 1.17, -1);
    reflection.material.opacity = (0.13 + pulse * 0.04) * intensity;
    trim.position.set(pan * 1.15, 0, 0.4);
  }
  return { paint };
}

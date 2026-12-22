import * as THREE from 'three';
import { isLevelGround } from './level-layout-data.js';
import { THERUM_GATES } from './therum-route.js';

// Place fresh vents outside the reserved arenas, the landing exercise and the
// centre lines of all three existing trails. The rim is the collision radius.
export const THERUM_VENTS = Object.freeze(
  [
    [-16, 50, 3.4, true],
    [-10.5, 49, 1.65],
    [-2, 20, 2.65],
    [6, -7, 3.3, true],
    [12, -15, 4],
    [19, -17, 1.8],
    [31, -2, 4],
    [34, -20, 2.25, true],
  ].map(([x, z, radius, sign]) => Object.freeze({ x, z, radius, sign: !!sign })),
);

const amber = '#ffc055',
  clear = '#7ef8db';
const facing = Math.atan2(23, 27);

function label(text, badge, ink, width, region) {
  if (typeof document === 'undefined') return new THREE.Group();
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 112;
  const ctx = canvas.getContext('2d');
  if (!ctx) return new THREE.Group();
  ctx.fillStyle = '#081420';
  ctx.fillRect(0, 0, 512, 112);
  ctx.fillStyle = ink;
  ctx.fillRect(0, 0, 104, 112);
  ctx.fillRect(104, 106, 408, 6);
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  ctx.font = 'bold 64px sans-serif';
  ctx.fillStyle = '#081420';
  ctx.fillText(badge, 52, 59, 90);
  if (region) {
    ctx.fillStyle = ink;
    ctx.font = 'bold 30px sans-serif';
    ctx.fillText(region.toUpperCase(), 308, 25, 376);
  }
  ctx.font = 'bold 51px sans-serif';
  ctx.fillStyle = '#fff7e6';
  ctx.fillText(text, 308, region ? 75 : 57, 368);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.MeshBasicMaterial({ map, toneMapped: false });
  material.userData.ownedMap = true;
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(width, (width * 112) / 512), material);
  sign.rotation.set(-0.65, facing, 0, 'YXZ');
  return sign;
}

function buildVents(world, root) {
  // Only the convection inside the pools drifts. The silhouette and solid
  // dark rim are fixed, including when the motion preference changes.
  const lava = new THREE.ShaderMaterial({
    uniforms: { clock: { value: 0 } },
    vertexShader: `
      varying vec2 p, origin;
      void main(){
        p=uv*2.-1.;
        origin=modelMatrix[3].xz;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec2 p, origin;
      uniform float clock;
      float hash(vec2 v){
        vec3 a=fract(vec3(v.xyx)*vec3(.1031,.11369,.13787));
        a+=dot(a,a.yzx+19.19);
        return fract((a.x+a.y)*a.z);
      }
      float noise(vec2 pos) {
        vec2 k=floor(pos), f=fract(pos);
        f=f*f*(3.-2.*f);
        return mix(mix(hash(k),hash(k+vec2(1.,0.)),f.x),
          mix(hash(k+vec2(0.,1.)),hash(k+1.),f.x),f.y);
      }
      void main(){
        float r=length(p);
        vec2 q=p*5.+origin;
        float t=clock*.125;
        vec2 warp=vec2(noise(q*.55+t),noise(q*.55-t+3.8));
        q+=warp*2.;
        float ridges=abs(noise(q+vec2(t,0.))+.19*noise(q*4.)-.58);
        float cracks=abs(noise(q*1.65)-.5);
        float heat=1.-smoothstep(.025,.27,ridges);
        vec3 ember=mix(vec3(.10,.014,.01),vec3(.97,.058,.004),heat);
        vec3 colour=mix(ember,vec3(1.,.6,.09),1.-smoothstep(0.,.1,ridges));
        colour+=vec3(.38,.065,.015)*(1.-smoothstep(.0,.045,cracks));
        float edge=smoothstep(.7,.98,r+.17*(warp.x-.5));
        gl_FragColor=vec4(mix(colour,vec3(.035,.007,.004),edge),1.);
        #include <colorspace_fragment>
      }`,
  });
  const rock = world._material(0x382e2b, 0.96, 0.05);
  const warning = label('LAVE', '!', amber, 4.6);
  for (const { x, z, radius, sign } of THERUM_VENTS) {
    world._circleCollider(x, z, radius);
    const pool = world._mesh(new THREE.CircleGeometry(radius, 36), lava, x, 0.09, z, root);
    pool.name = 'therum-lava';
    pool.rotation.x = -Math.PI / 2;
    pool.castShadow = false;
    const ridge = new THREE.TorusGeometry(radius * 0.95, radius * 0.067, 5, 36);
    const rim = world._mesh(ridge, rock, x, 0.11, z);
    rim.rotation.x = -Math.PI / 2;
    // Vary the height of the broken basalt crown without moving the field edge.
    const pos = ridge.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const a = Math.atan2(pos.getY(i), pos.getX(i));
      pos.setZ(i, pos.getZ(i) + 0.072 * Math.sin(a * 7) + 0.047 * Math.sin(a * 11));
    }
    ridge.computeVertexNormals();
    for (let j = 0; j < 23; j++) {
      const a = (j * Math.PI * 2) / 23;
      const width = radius * (0.115 + 0.035 * Math.sin(j * 6.93 + x));
      const edge = world._mesh(
        new THREE.IcosahedronGeometry(width, 0),
        rock,
        x + Math.cos(a) * radius * 0.9,
        0.12,
        z + Math.sin(a) * radius * 0.9,
      );
      edge.scale.set(0.9, 0.7 + 0.6 * Math.abs(Math.cos(x + j)), 1.6);
      edge.rotation.y = -a;
    }
    if (sign) {
      const postX = x - radius * 0.8,
        postZ = z + radius * 0.6;
      world._box(0.16, 2.1, 0.16, rock, postX, 1.05, postZ);
      const panel = warning.clone();
      panel.position.set(postX, 2.28, postZ);
      root.add(panel);
    }
  }
  return lava.uniforms.clock;
}

// Sample the cross-section of the actual ground mask, including disjoint
// western roads. Cut a one-person opening in each illuminated curtain.
function barrierSpans(layout, gate) {
  const spans = [];
  let first;
  for (let x = layout.bounds.minX; x <= layout.bounds.maxX; x += 0.25) {
    const lane = Math.min(Math.abs(x - gate.x), Math.abs(x - gate.west)) < 0.95;
    if (!lane && isLevelGround(layout, x, gate.z, 0)) first ??= x;
    else if (first !== undefined) {
      spans.push([first, x]);
      first = undefined;
    }
  }
  return spans;
}

function checkpoint(world, layout, root, gate) {
  const locked = new THREE.Group(),
    opened = new THREE.Group();
  locked.name = gate.id + '-foot-only';
  opened.name = gate.id + '-open';
  root.add(locked, opened);
  const steel = world._material(0x34434b, 0.62, 0.5);
  const enamel = world._material(0xb4b8af, 0.54, 0.26);
  const beam = new THREE.MeshBasicMaterial({ color: amber, transparent: true, opacity: 0.3, depthWrite: false });
  const signal = new THREE.MeshBasicMaterial({ color: amber, toneMapped: false });
  const number = String(gate.number).padStart(2, '0');
  const region = ['Raffinerie', 'Ruines', 'Fouille'][gate.number - 1];
  const stop = label('À PIED', number, amber, 6.8, region),
    go = label('OUVERT', number, clear, 6.8, region);
  const sections = [];
  for (const [start, end] of barrierSpans(layout, gate)) {
    sections.push({ kind: 'rect', minX: start, maxX: end, minZ: gate.z - 0.06, maxZ: gate.z + 0.06 });
    const width = end - start,
      x = (start + end) / 2;
    const curtain = world._mesh(new THREE.PlaneGeometry(width, 1.38), beam, x, 0.82, gate.z, locked);
    curtain.castShadow = false;
    for (const y of [0.21, 1.5]) world._box(width, 0.072, 0.062, signal, x, y, gate.z, false, locked);
  }
  for (const lane of [gate.x, gate.west]) {
    for (const sign of [stop, go]) {
      const panel = sign.clone();
      panel.position.set(lane - 4.4, 3.03, gate.z);
      (sign === stop ? locked : opened).add(panel);
    }
    for (const side of [-1, 1]) {
      const x = lane + 4.4 * side;
      world._circleCollider(x, gate.z, 0.54);
      world._box(0.92, 0.24, 1.1, steel, x, 0.16, gate.z);
      world._box(0.6, 1.67, 0.62, enamel, x, 1, gate.z);
      world._box(0.66, 0.62, 0.68, steel, x, 1.47, gate.z);
      world._box(0.62, 0.18, 0.64, signal, x, 1.82, gate.z, false, root);
      if (side < 0) world._box(0.15, 1.2, 0.18, steel, x, 2.1, gate.z);
      for (let i = 0; i < 3; i++) {
        const arrow = world._box(
          0.93,
          0.035,
          0.17,
          signal,
          lane + side * 0.37,
          0.075,
          gate.z + 1.7 + i * 0.83,
          false,
          root,
        );
        arrow.rotation.y = -side * 0.58;
      }
    }
  }
  return (cleared, barriers) => {
    const open = cleared.has(gate.id);
    if (!open) barriers.push(...sections);
    locked.visible = !open;
    opened.visible = open;
    signal.color.set(open ? clear : amber);
  };
}

// The shoulders follow the same segment widths used to sample tyre grip.
// Bake the paint into one batch and leave the encounter floors clear.
function markRoads(world, layout) {
  const vertices = [];
  for (const path of layout.paths) {
    const half = path.kind === 'return' ? 1.48 : 2.68;
    for (let i = 1; i < path.points.length; i++) {
      const [a, b] = path.points[i - 1],
        [c, d] = path.points[i];
      const length = Math.hypot(c - a, d - b),
        dx = (c - a) / length,
        dz = (d - b) / length;
      for (let u = 1.7; u < length - 1.3; u += 2.7) {
        const z = b + dz * u,
          x = a + dx * u;
        if (THERUM_GATES.some((g) => Math.abs(z - g.z) < 2.5 || Math.hypot(x - g.target.x, z - g.target.z) < 8))
          continue;
        for (const side of [-1, 1]) {
          for (const [along, cross] of [
            [-1, -1],
            [-1, 1],
            [1, 1],
            [1, 1],
            [1, -1],
            [-1, -1],
          ]) {
            const offset = side * half + cross * 0.064;
            vertices.push(x + along * dx * 0.68 + dz * offset, 0.049, z + along * dz * 0.68 - dx * offset);
          }
        }
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  const material = new THREE.MeshBasicMaterial({
    color: 0xeecb87,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.56,
    depthWrite: false,
    toneMapped: false,
  });
  const paint = world._mesh(geometry, material);
  paint.castShadow = false;
}

export function buildTherumRoute(world, layout) {
  const root = new THREE.Group();
  root.name = 'therum-road';
  root.userData.keep = true;
  world.stage.add(root);
  world.combatOccluders.push(root);
  const gates = THERUM_GATES.map((g) => checkpoint(world, layout, root, g));
  const vents = new THREE.Group();
  vents.name = 'therum-vents';
  vents.userData.keep = true;
  world.stage.add(vents);
  const clock = buildVents(world, vents);
  markRoads(world, layout);
  const parking = layout.vehicleSpawn;
  const sign = label('VÉHICULE', 'P', clear, 6.5);
  sign.position.set(parking.x - 1, 2.8, parking.z - 3.7);
  root.add(sign);
  const mark = world._material(0xf1bf69, 0.6, 0.4, 0x6b4319);
  for (const side of [-1, 1]) {
    world._box(0.12, 0.04, 5.5, mark, parking.x + side * 3, 0.075, parking.z);
    for (const lane of [-1, 1])
      world._box(1.25, 0.04, 0.12, mark, parking.x + side * 2.38, 0.075, parking.z + lane * 2.7);
  }
  const cursor = new THREE.Mesh(
    new THREE.RingGeometry(1.7, 1.85, 36),
    new THREE.MeshBasicMaterial({ color: clear, toneMapped: false }),
  );
  cursor.name = 'therum-stop';
  cursor.rotation.x = -Math.PI / 2;
  cursor.visible = false;
  root.add(cursor);
  const barriers = [];
  function setCleared(cleared) {
    barriers.length = 0;
    for (const apply of gates) apply(cleared, barriers);
  }
  setCleared(world.cleared);
  return {
    barriers,
    setCleared,
    update(view, dt) {
      const explore = view.mode === 'explore';
      if (
        explore &&
        view.visualAccessibility?.ambientPulse !== false &&
        view.visualAccessibility?.effectIntensity !== 0
      )
        clock.value += dt;
      const goal = view.targetPath?.at(-1);
      cursor.visible = explore && view.isVehicleMounted() && !!goal;
      if (cursor.visible) cursor.position.set(goal.x, 0.13, goal.z);
      sign.visible =
        !!view.makoState &&
        view._vehicleInPeriod() &&
        !view.isVehicleMounted() &&
        Math.hypot(view.makoState.position.x - parking.x, view.makoState.position.z - parking.z) < 5;
    },
  };
}

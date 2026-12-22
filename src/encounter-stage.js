import * as THREE from 'three';

// Local presentation profiles, in order of contact. These are decorative cues
// for the condensed sectors. They never create an obstacle or an area of effect.
const profiles = {
  'eden-prime': [
    ['pollen', 0xffd488, 80],
    ['embers', 0xff8549, 126],
    ['sparks', 0x8ef7cc, 86],
  ],
  therum: [
    ['dust', 0xffc990, 132],
    ['spray', 0xff7936, 116],
    ['columns', 0x62daff, 64],
  ],
  feros: [
    ['sparks', 0xffb57d, 74],
    ['spores', 0xc7f288, 105],
    ['spores', 0xff956d, 148],
  ],
  noveria: [
    ['snow', 0xe4fcff, 200],
    ['mist', 0xb3f6ce, 90],
    ['crystals', 0xcfafff, 80],
  ],
  virmire: [
    ['spray', 0x96f9ff, 108],
    ['sparks', 0xffd37d, 88],
    ['rain', 0xb9edff, 182],
  ],
  ilos: [
    ['leaves', 0xc0df84, 58],
    ['columns', 0xffc776, 54],
    ['columns', 0x7ffad9, 106],
  ],
  'citadel-finale': [
    ['sparks', 0xff9e6a, 118],
    ['columns', 0xa5ddff, 78],
    ['debris', 0xff5642, 158],
  ],
};
const contacts = ['encounter-1', 'encounter-2', 'boss'];
const phases = ['entry', 'active', 'victory', 'defeat'];

function projection(uniforms, vertexShader, fragmentShader) {
  // Keep the floor and motes behind sprite silhouettes in the transparent
  // pass. No depth writes, extra lights, shadow casters or screen overlays.
  return new THREE.ShaderMaterial({
    transparent: true,
    depthTest: true,
    depthWrite: false,
    toneMapped: false,
    uniforms,
    vertexShader,
    fragmentShader,
  });
}

function perimeter(uniforms) {
  const material = projection(
    uniforms,
    /* glsl */ `
    varying vec2 ground;
    void main() {
      ground = position.xy;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
    }`,
    /* glsl */ `
    varying vec2 ground;
    uniform vec3 tint;
    uniform float order, time, strength, sweep, radius, reveal;
    float band(float distanceFromCenter, float width) {
      float pixel = max(fwidth(distanceFromCenter), .001);
      return 1. - smoothstep(width - pixel * .5, width + pixel * .5, abs(distanceFromCenter));
    }
    void main() {
      float r = length(ground);
      float a = atan(ground.y, ground.x) / 6.2831853 + .5;
      // Split the outer scales into two, three or four banks per side.
      float sector = (4. + 2. * order) * a;
      float local = abs(fract(sector) - .5);
      float gap = 1. - smoothstep(.405, .418, local);
      float d = r - 8.45;
      float tick = band(fract(sector * 8.) - .5, .052);
      float rim = band(d, .027) * .9 + band(d + .24, .016) * .48;
      float bars = band(d - .19, .115) * tick + band(d - .23, .058) * step(.32, local);
      float glow = exp(-abs(d) * 4.) * (.25 + .12 * sin(time * 1.4 + sector * 6.2831853));
      float arc = gap * (rim + bars + glow);
      float track = band(d - .07, .33) * .37 * gap;
      float wave = sweep * (band(r - radius, .035) + .34 * exp(-abs(r - radius) * 2.6));
      float light = clamp(arc * .78 + wave, 0., 1.);
      // A darker bed under the scale keeps the ticks readable on snow.
      vec3 col = mix(vec3(.002, .011, .021), tint, smoothstep(.07, .6, light));
      // Dim reflected light on the ground separates dark silhouettes from
      // dark terrain. Preserve the original floor, markings and shadows.
      float reflected = .135 * (1. - smoothstep(5.8, 8.18, r)) + .12 * exp(-abs(d) * 1.9);
      float alpha = max(track, light);
      col = mix(mix(tint, vec3(.8, .95, 1.), .47), col, smoothstep(.0, .26, alpha));
      gl_FragColor = vec4(col, max(reflected, alpha) * reveal * strength);
      #include <colorspace_fragment>
    }`,
  );
  const mesh = new THREE.Mesh(new THREE.RingGeometry(0.05, 13, 84), material);
  mesh.name = 'encounter-perimeter';
  mesh.rotation.x = -Math.PI / 2;
  mesh.renderOrder = -2;
  return mesh;
}

// Each mote travels through the local 3D volume. Only the final light patch
// faces the orthographic camera. The projectile arcs use a parabolic height,
// whereas wind and convection follow their own drift, lift and fall cycles.
function atmosphere(uniforms, kind, count) {
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  geometry.instanceCount = count;
  const seeds = new Float32Array(count * 4);
  let seed = count * 7 + uniforms.order.value;
  for (let i = 0; i < seeds.length; ++i) {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    seeds[i] = seed / 4294967296;
  }
  geometry.setAttribute('seed', new THREE.InstancedBufferAttribute(seeds, 4));
  // The instanced centers move in the shader, outside the unit patch.
  geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 25);
  const material = projection(
    uniforms,
    /* glsl */ `
    attribute vec4 seed;
    uniform float time, order;
    varying vec2 uvPatch;
    varying float opacity;
    void main() {
      float angle = seed.x * 6.2831853;
      vec2 direction = vec2(cos(angle), sin(angle));
      float pace = .6 + .7 * seed.w;
      float t = time * pace;
      float age = fract(seed.z + .23 * t);
      float size = .07 + .10 * seed.y;
      vec2 horizontal = direction * (8.4 + seed.y * 6.);
      float height = .1 + 4. * age;
      vec2 patchSize = vec2(size);
      float tilt = 0.;
      #if defined(SPARKS) || defined(DEBRIS)
        age = fract(seed.z + t * .69);
        height = 7. * (1. - age * age);
        horizontal += vec2(2.4, -.8) * age;
        tilt = .22;
        patchSize = vec2(.044, size * (1. + 2.1 * age));
        #ifdef DEBRIS
          horizontal *= 1. - age * .31;
          patchSize.x *= 1.6;
          tilt += (seed.x - .5) * 1.4;
        #endif
      #elif defined(RAIN) || defined(SNOW)
        age = fract(seed.z + t * .52);
        horizontal = vec2(seed.x - .5, seed.y - .5) * 29.;
        horizontal.x += 6. * (age - .5);
        height = 6. * (1. - age);
        tilt = .53;
        patchSize = vec2(.035, .64);
        #ifdef SNOW
          horizontal.y += sin(t * 1.5 + angle) * .72;
          patchSize = vec2(.073, .18) * pace;
        #endif
      #elif defined(SPRAY)
        age = fract(seed.z + t * .49);
        horizontal = direction * (10. + 3. * (seed.y - age));
        height = .05 + 12. * age * (1. - age) * pace;
        patchSize = vec2(.075, .14) * pace;
        tilt = cos(angle) * (2. * age - 1.);
      #elif defined(COLUMNS)
        horizontal = floor(horizontal * 1.4) / 1.4;
        height = .05 + age * (2. + 1.6 * order);
        patchSize = vec2(.034 + .021 * pace, .14 + .54 * seed.y);
      #elif defined(LEAVES) || defined(CRYSTALS)
        height = 5. * (1. - age);
        horizontal += vec2(sin(3. * t + angle) * .42 + 3. * age, cos(t + angle) * .7);
        patchSize = vec2(.09, .185) * pace;
        tilt = sin(t * 1.5 + angle) * 1.4;
      #elif defined(EMBERS)
        horizontal += vec2(sin(t * 1.7 + angle) * .46 + 3.5 * age, age);
        height = .2 + age * age * 5.;
        patchSize = vec2(.095, .18) * pace;
        tilt = -.54;
      #elif defined(SPORES) || defined(MIST)
        horizontal += vec2(cos(t * .8 + angle), sin(t * .62 + angle)) * .96;
        height = .55 + age * 3. + sin(angle + t) * .26;
        patchSize *= 1.7;
        #ifdef MIST
          height *= .37;
          patchSize *= vec2(6., 2.);
        #endif
      #else
        horizontal += vec2(5. * (age - .5), sin(t + angle));
        height = 1.6 + sin(6.2831853 * age + angle);
        #ifdef DUST
          height *= .46;
          patchSize *= vec2(4., 1.4);
        #endif
      #endif
      vec4 view = modelViewMatrix * vec4(horizontal.x, height, horizontal.y, 1.);
      uvPatch = position.xy;
      view.xy += mat2(cos(tilt),sin(tilt),-sin(tilt),cos(tilt)) * (uvPatch * patchSize);
      opacity = sin(3.1415927 * age) * (.62 + .38 * seed.w);
      // Sparse in the center where the camera projects the two formations.
      opacity *= mix(.16, 1., smoothstep(4., 8., length(view.xy)));
      gl_Position = projectionMatrix * view;
    }`,
    /* glsl */ `
    varying vec2 uvPatch;
    varying float opacity;
    uniform vec3 tint;
    uniform float strength, reveal;
    void main() {
      float r = length(uvPatch);
      float weight = 1. - smoothstep(.1, 1., r);
      #if defined(LEAVES) || defined(CRYSTALS)
        weight = 1. - smoothstep(.68, 1., abs(uvPatch.x) + abs(uvPatch.y));
      #elif defined(COLUMNS)
        weight = (1. - abs(uvPatch.x)) * (1. - abs(uvPatch.y));
      #elif defined(MIST) || defined(DUST)
        weight *= .26;
      #elif defined(SPORES)
        weight *= .65;
        weight += .24 * (1. - smoothstep(.03, .18, abs(r - .54)));
      #endif
      gl_FragColor = vec4(mix(tint, vec3(1.), weight * .43), weight * opacity * strength * reveal);
      #include <colorspace_fragment>
    }`,
  );
  material.defines = { [kind.toUpperCase()]: 1 };
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'encounter-' + kind;
  mesh.renderOrder = -1;
  return mesh;
}

export function createEncounterStage(scene, arena, id, groundHeight) {
  if (typeof id !== 'string' || !Number.isFinite(arena?.x) || !Number.isFinite(arena?.z)) return null;
  const [zone, contact, extra] = id.split(':');
  const order = contacts.indexOf(contact);
  if (extra !== undefined || order < 0 || !Object.hasOwn(profiles, zone)) return null;
  const [kind, color, count] = profiles[zone][order];
  const uniforms = {
    order: { value: order },
    tint: { value: new THREE.Color(color) },
    time: { value: 0 },
    strength: { value: 1 },
    reveal: { value: 1 },
    sweep: { value: 0 },
    radius: { value: 0 },
  };
  const group = new THREE.Group();
  group.name = 'encounter-stage';
  group.visible = false;
  group.position.set(arena.x, groundHeight(arena.x, arena.z) + 0.073, arena.z);
  const ring = perimeter(uniforms);
  const motes = atmosphere(uniforms, kind, count);
  group.add(ring, motes);
  scene.add(group);
  let disposed = false,
    previousPhase,
    offset = 0;

  return {
    update(staging, policy) {
      if (disposed) return;
      group.visible =
        phases.includes(staging?.phase) && Number.isFinite(staging.elapsed) && policy?.effectIntensity !== 0;
      if (!group.visible) return;
      const { phase, elapsed, duration } = staging;
      const reduced = staging.reducedMotion || policy?.reducedMotion || policy?.ambientPulse === false;
      const finish = phase === 'victory' || phase === 'defeat';
      const defeat = phase === 'defeat';
      const progress = reduced || !(duration > 0) ? 1 : THREE.MathUtils.clamp(elapsed / duration, 0, 1);
      // Stage time comes only from the campaign, so menus and hidden tabs
      // freeze both the drift and the sweep without scheduling another loop.
      if (phase !== previousPhase) {
        offset = uniforms.time.value;
        previousPhase = phase;
      }
      uniforms.time.value = reduced ? 0 : offset + elapsed;
      uniforms.strength.value = THREE.MathUtils.clamp(policy?.effectIntensity ?? 1, 0, 1);
      uniforms.tint.value.set(finish ? (defeat ? 0xff685d : 0x6dfddb) : color);
      uniforms.sweep.value = reduced || phase === 'active' ? 0 : Math.sin(Math.PI * progress);
      uniforms.radius.value = phase === 'entry' ? progress * 8.45 : 8.45 + progress * (defeat ? -8 : 4);
      uniforms.reveal.value = reduced
        ? 0.74
        : finish
          ? 1 - progress * progress
          : phase === 'entry'
            ? Math.min(1, progress * 4)
            : 1;
      motes.visible = !reduced && policy?.particles !== false;
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      group.removeFromParent();
      for (const child of group.children) {
        child.geometry.dispose();
        child.material.dispose();
      }
      group.clear();
    },
  };
}

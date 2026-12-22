import * as THREE from 'three';
import { armaxStageProp } from './armax-stage.js';
import { createView, armaxEffectDefinitions } from './armax-view.js';

// Fighters and scenery are required. An optional effect or stage prop can
// fall back to geometry without invalidating the session or its checkpoint.
export async function loadArmaxView(host, { profiles, partners, stage, repertoire, baseUrl, valid }) {
  const loader = new THREE.TextureLoader(),
    effectDefs = armaxEffectDefinitions([...profiles, ...partners], repertoire),
    required = 3 + partners.length,
    prop = armaxStageProp(stage.id),
    paths = [
      ...profiles.map((p) => p.sprite),
      stage.image,
      ...partners.map((p) => p.sprite),
      ...effectDefs.map((effect) => effect.sprite),
    ];
  if (prop) paths.push(prop.sprite);
  const loaded = await Promise.allSettled(paths.map((path) => loader.loadAsync(`${baseUrl}${path}`))),
    allTextures = loaded.filter((item) => item.status === 'fulfilled').map((item) => item.value),
    textures = loaded
      .slice(0, 3)
      .filter((item) => item.status === 'fulfilled')
      .map((item) => item.value);
  if (!valid()) {
    allTextures.forEach((texture) => texture.dispose());
    return;
  }
  if (loaded.slice(0, required).some((item) => item.status === 'rejected')) {
    allTextures.forEach((texture) => texture.dispose());
    return { error: 'Un visuel de ce duel est indisponible. Le point de contrôle éventuel est conservé.' };
  }
  allTextures.forEach((texture) => {
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.minFilter = THREE.LinearFilter;
    texture.magFilter = THREE.LinearFilter;
  });
  const effects = {};
  effectDefs.forEach((definition, index) => {
    const result = loaded[required + index];
    if (result.status !== 'fulfilled') return;
    const texture = result.value,
      w = texture.image.width,
      h = texture.image.height,
      b = definition.visualBounds || [0, 0, w, h];
    const left = Math.max(0, b[0] - 8),
      top = Math.max(0, b[1] - 8),
      right = Math.min(w, b[2] + 8),
      bottom = Math.min(h, b[3] + 8);
    texture.repeat.set((right - left) / w, (bottom - top) / h);
    texture.offset.set(left / w, 1 - bottom / h);
    effects[definition.kind] = {
      texture,
      aspect: (right - left) / (bottom - top),
      facingSign: definition.facingSign || 1,
    };
  });
  try {
    const propTexture = prop ? loaded.at(-1).value : null;
    return {
      view: createView(
        host,
        profiles,
        textures,
        effects,
        stage,
        propTexture,
        partners.map((profile, i) => ({ profile, texture: loaded[3 + i].value })),
      ),
    };
  } catch {
    allTextures.forEach((texture) => texture.dispose());
    return {
      error: 'Le rendu de l’arène ne peut pas démarrer. Réessayez après avoir activé l’accélération graphique.',
    };
  }
}

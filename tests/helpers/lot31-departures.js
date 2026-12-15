import assert from 'node:assert/strict';
import {
  applyResolveVirmireInteraction,
  decodeSave,
  encodeSave,
  travelCampaign,
  winEncounter,
} from '../../src/state.js';
import { RESOLVE_VIRMIRE_POIS } from '../../src/resolve-virmire.js';
import { WORLD_ZONES } from '../../src/world-data.js';
import { dispatchFixture } from './ship-dispatch.js';

// Leave Saren, the chapter reward and both departure sequences to the caller.
export function beforeVirmireDuel({ volunteer = 'kaidan', survivor = 'ashley', pending = null } = {}) {
  const s = dispatchFixture({ survivor: null, pending });
  assert.ok(travelCampaign(s, 'virmire').ok);
  const act = (key, choice) => {
    const { x, z } = RESOLVE_VIRMIRE_POIS[key];
    s.position = { x, z };
    const result = applyResolveVirmireInteraction(s, 'resolve:virmire:' + key, choice);
    assert.ok(result.ok, result.reason);
  };
  act('briefing', 'send-' + volunteer);
  assert.ok(winEncounter(s, 'virmire:encounter-1'));
  assert.ok(winEncounter(s, 'virmire:encounter-2'));
  act('rana', 'release');
  act('beacon', 'activate');
  act('sovereign', 'confront');
  act('bomb', 'acknowledge');
  act('rescue', 'save-' + survivor);
  const { x, z } = WORLD_ZONES.virmire.pois.find((p) => p.id === 'virmire:boss');
  s.position = { x, z };
  const ready = decodeSave(encodeSave(s));
  assert.ok(ready);
  return ready;
}

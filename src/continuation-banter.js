import { takeLiftBulletin } from './ship-dispatch.js';
import { CREW } from './game-data.js';
import { migrateStoryState, BANTER_CAMPAIGN_LIMIT, STORY_HISTORY_LIMIT } from './story.js';
import { EXPLORATION_BANTERS, isExplorationBanterKey, explorationBanterPossible } from './continuation-banter-data.js';

export const BANTER_FIRST_DELAY = 8;
export const BANTER_COOLDOWN = 24;
export { BANTER_CAMPAIGN_LIMIT };

export function availableExplorationBanter(state) {
  const story = migrateStoryState(state?.story, state);
  if (!story || story.heard.filter(isExplorationBanterKey).length >= BANTER_CAMPAIGN_LIMIT || story.heard.length >= STORY_HISTORY_LIMIT) return null;
  const entry = EXPLORATION_BANTERS.find(candidate => !story.heard.includes(candidate.id) && explorationBanterPossible(state, story, candidate));
  if (!entry) return null;
  const lines = entry.lines.map(line => ({ ...line, speaker: CREW[line.speakerId].name }));
  return { id: entry.id, catalogId: entry.catalogId, lines, text: lines.map(line => `${line.speaker} : ${line.text}`).join('\n') };
}

/** The caller supplies actual foreground simulation steps, never wall time. */
export function createExplorationBanterController() {
  let owner = null, context = '', elapsed = 0, delay = BANTER_FIRST_DELAY, lift = null;
  const reset = () => { lift = null; owner = null; context = ''; elapsed = 0; delay = BANTER_FIRST_DELAY; };
  return {
    reset,
    // The zone loader only arms a bulletin for a real transfer. Consumption
    // waits for the first foreground frame, sharing the one silent subtitle
    // channel and its cooldown with all squad conversations.
    arrive(state, fromZone) {
      reset();
      if (fromZone === 'normandy' && state?.zone === 'citadel') lift = { state, fromZone };
    },
    update(state, foregroundDt, { eligible = false } = {}) {
      const nextContext = `${state?.zone || ''}|${state?.party?.join(',') || ''}`;
      if (state !== owner || nextContext !== context) {
        owner = state; context = nextContext; elapsed = 0; delay = BANTER_FIRST_DELAY;
      }
      if (!eligible || !state || !Number.isFinite(foregroundDt) || foregroundDt <= 0 || foregroundDt > 1) return null;
      if (lift) {
        const pending = lift;
        lift = null;
        const bulletin = state === pending.state && takeLiftBulletin(state, pending.fromZone);
        if (bulletin) {
          elapsed = 0;
          delay = BANTER_COOLDOWN;
          return bulletin;
        }
      }
      elapsed += foregroundDt;
      if (elapsed + 1e-9 < delay) return null;
      elapsed = 0; delay = BANTER_COOLDOWN;
      const event = availableExplorationBanter(state);
      if (!event) return null;
      // Rebuild the validated story before the sole mutation. A refusal leaves
      // the entire state untouched. Playback has no progression/reward effect.
      const story = migrateStoryState(state.story, state);
      if (!story) return null;
      story.heard.push(event.id);
      state.story = story;
      return event;
    },
  };
}

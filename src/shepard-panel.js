import { initialCustomization } from './customization.js';
import { customizationFaceSVG } from './customization-ui.js';
import { personalLog, recordPersonalLog } from './shepard-log.js';

// The original crew art remains available for the untouched presentations.
export function personalPortrait(state, prefix) {
  const defaults = initialCustomization(state.appearance);
  return ['face', 'armor'].some((section) =>
    Object.keys(defaults[section]).some((key) => state.customization?.[section]?.[key] !== defaults[section][key]),
  ) && state.customization
    ? customizationFaceSVG(state, prefix)
    : '';
}

export function renderPersonalPanel(state, inBattle) {
  const entries = personalLog(state);
  const labels = ['Premier quart', 'Après la Citadelle', 'Après Virmire'];
  const buttons = entries
    .map(({ index, title, available, archived, saved }) => {
      const hint = saved ? 'Relire' : archived ? 'Non consigné' : available ? 'Consigner' : 'En attente';
      return `<button type="button" data-do="personal-record" data-id="${index}" ${!available || inBattle ? 'disabled' : ''}>
      <span>0${index + 1}</span><strong>${available || archived ? title : labels[index]}</strong><small>${hint}</small></button>`;
    })
    .join('');
  return `<section class="personal-log" aria-labelledby="personal-heading">
    <div class="personal-scan"><canvas width="240" height="326" data-custom-canvas role="img" aria-label="Tenue actuelle de Shepard"></canvas></div>
    <div class="personal-entries">
      <div class="eyebrow">Canal privé · ${entries.filter((e) => e.saved).length} / ${entries.length}</div>
      <h3 id="personal-heading">Journal de bord</h3>
      <p>${inBattle ? 'Canal suspendu pendant le combat.' : 'Une seule entrée par période. Le choix est définitif.'}</p>
      ${buttons}
    </div>
  </section>`;
}

export function openPersonalLog(state, index, { speak, back, autosave, addLog }) {
  const entry = personalLog(state)[index];
  if (!entry?.available) return;
  const name = (state.appearance === 'female' ? 'Commandante ' : 'Commandant ') + state.name;
  const exit = { label: 'Retour au dossier', run: back };
  const replay = (entry) => speak(name, entry.prompt + ' ' + entry.saved, [exit], 'shepard');
  if (entry.saved) return replay(entry);
  const choices = entry.replies.map(({ label, key }) => ({
    label,
    run() {
      const recorded = recordPersonalLog(state, index, key);
      if (!recorded) return back();
      addLog(state, 'Journal personnel · ' + recorded.title, recorded.saved);
      autosave(true);
      replay(recorded);
    },
  }));
  speak(name, entry.prompt, [...choices, { label: 'Plus tard', run: back }], 'shepard');
}

import { answerDeparture, departureModel, destinations, pendingDeparture } from './lot31-departures.js';

// These are route diagrams, shown on top of the existing party. They never
// instantiate another member of the squad or edit the world's character list.
const corridors = {
  coast: 'M35 51 Q120 98 215 67 T443 43',
  ridge: 'M35 51 L126 18 L221 33 L316 12 L443 43',
  port: 'M35 51 H132 V76 H334 V43 H443',
  office: 'M35 51 H133 L192 17 H300 L358 43 H443',
};
export function renderDepartureScene(d) {
  const frame = d?.departure;
  if (!frame) return '';
  const { key, step, method, title, methodLabel } = frame;
  const coast = key === 'extraction';
  const status =
    step === 'ready'
      ? coast
        ? 'À bord'
        : 'Départ autorisé'
      : step === 'method'
        ? 'Liaison établie'
        : coast
          ? 'Rampe ouverte'
          : 'Voie libre';
  const terrain = coast
    ? '<path d="M-30 62 L70 36 L101 43 L171 32 L248 46 L275 43 L358 72 L377 71 L409 92 L520 84 V-20 H-30 Z"/>'
    : '<path d="M-10 88 H66 V65 H118 V24 H202 V36 H274 V32 H334 V19 H376 V58 H415 V47 H496 V-16 H-10 Z"/>';
  const options = method ? [method] : key === 'extraction' ? ['coast', 'ridge'] : ['port', 'office'];
  return `<div class="departure-stage" data-departure="${key}" data-corridor="${method || 'pending'}" data-stage="${step}">
  <div class="departure-route"><header><b>${title}</b><span>${methodLabel || 'Choisir un itinéraire'}</span></header>
  <svg viewBox="0 0 480 100" focusable="false" aria-hidden="true">
   <g class="departure-terrain">${terrain}${[5, 11, 18, 26].map((dy) => `<g transform="translate(0 ${dy})">${terrain}</g>`).join('')}</g>
   <g class="departure-orbits"><circle r="56" cx="443" cy="43"/><circle r="38" cx="443" cy="43"/><circle r="18" cx="35" cy="51"/></g>
   ${options.map((id) => `<path class="departure-line" data-course="${id}" pathLength="1" d="${corridors[id]}"/>`).join('')}
   <circle cx="35" cy="51" r="5"/><circle cx="443" cy="43" r="5"/>
   ${method ? `<path class="departure-shuttle" style="offset-path:path('${corridors[method]}');offset-distance:${step === 'ready' ? 100 : 48}%" d="M-8 -6 L10 0 L-8 6 L-4 0Z"/>` : ''}
  </svg>
  <div class="departure-readout"><span>${frame.summary}</span><strong>${status}</strong></div>
  </div></div>`;
}

export function renderDepartureJournal(state) {
  return ['extraction', 'blockade']
    .map((key) => {
      const m = departureModel(state, key);
      if (!m) return '';
      return `<article class="journal-entry" data-departure-report="${key}"><h3>${m.title}</h3><p>${m.summary} · ${m.methodLabel || 'Itinéraire en attente'}</p>${m.reactionLabel ? `<p>${m.reactionLabel}</p><p>${m.speaker} · ${m.text}</p>` : ''}</article>`;
    })
    .join('');
}

export function openDeparture(state, { speak, save, travel, leave }) {
  const key = pendingDeparture(state);
  if (!key) return false;
  function present() {
    const frame = departureModel(state, key);
    if (!frame) return false;
    const choices = frame.choices.map(({ label, id }) => ({
      label,
      replyId: id,
      run: () => {
        if (!answerDeparture(state, key, frame.step, id)) return;
        save();
        present();
      },
    }));
    if (key === 'blockade' && frame.step === 'method')
      choices.push({
        label: 'Différer le départ.',
        blockedExit: true,
        replyId: 'later',
        run: () => {
          if (pendingDeparture(state) !== key || state.departures.blockade.method !== null) return;
          state.departures.blockade = null;
          save();
          leave();
        },
      });
    if (frame.step === 'ready')
      choices.push({
        label: key === 'extraction' ? 'Regagner le Normandy.' : 'Mettre le cap sur Ilos.',
        replyId: 'depart',
        run: () => travel(destinations[key]),
      });
    speak(frame.speaker, frame.text, choices, frame.portrait, {
      conversationId: 'departure-' + key,
      topicId: frame.step,
      departure: frame,
    });
    return true;
  }
  return present();
}

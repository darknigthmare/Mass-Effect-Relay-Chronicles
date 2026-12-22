import { ENCOUNTERS } from './game-data.js';

// The camera and the animation clock use the same phase. These data live on
// the battle instance only, never on the campaign save or an enemy template.
const openings = {
  'eden-prime': ['Ouvrir la voie vers les quais', 'Sécuriser le passage des colons', 'Reprendre le site de la balise'],
  therum: ['Franchir le barrage de la mine', 'Dégager l’entrée des ruines', 'Rompre l’encerclement du site'],
  feros: ['Rétablir le passage vers ExoGeni', 'Descendre sous la colonie', 'Couper le lien du Thorien'],
  noveria: [
    'Rejoindre le complexe du Pic 15',
    'Isoler le foyer de contamination',
    'Briser la défense de la matriarche',
  ],
  virmire: ['Dégager la tête de pont', 'Ouvrir la voie au commando', 'Contenir la riposte de Saren'],
  ilos: ['Traverser les jardins', 'Rouvrir le passage des galeries', 'Forcer le passage vers le Conduit'],
  'citadel-finale': ['Tenir le quai d’évacuation', 'Ouvrir l’accès à la tour', 'Protéger la chambre du Conseil'],
};
const phases = ['encounter-1', 'encounter-2', 'boss'];
const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export function directEncounter(battle, poi, chapter, reducedMotion) {
  if (!poi || poi.operationId || poi.resolveCitadelEncounter || battle.vehicleExercise || battle.staging) return false;
  const [zone, suffix, extra] = poi.id.split(':');
  const index = phases.indexOf(suffix);
  if (extra !== undefined || index < 0 || !Object.hasOwn(ENCOUNTERS, zone) || !openings[zone]) return false;
  battle.encounterId = poi.id;
  battle.staging = {
    phase: 'entry',
    elapsed: 0,
    duration: 1.2,
    reducedMotion: !!reducedMotion,
    index,
    region: chapter.name,
    title: poi.label,
    objective: openings[zone][index],
  };
  return true;
}

export function encounterTransition(battle) {
  return !!battle?.staging && battle.staging.phase !== 'active';
}

export function advanceDirection(battle, dt) {
  const stage = battle.staging;
  if (!stage || !Number.isFinite(dt) || dt < 0) return false;
  if (stage.phase === 'active') {
    if (battle.winner) {
      stage.phase = battle.winner === 'party' ? 'victory' : 'defeat';
      stage.elapsed = 0;
      stage.duration = 1.1;
    } else stage.elapsed += dt;
    return false;
  }
  stage.elapsed = Math.min(stage.duration, stage.elapsed + dt);
  if (stage.elapsed + 1e-8 < stage.duration) return false;
  if (stage.phase !== 'entry') return true;
  stage.phase = 'active';
  stage.duration = 0;
  stage.elapsed = 0;
  return false;
}

export function encounterClock(seconds) {
  return [Math.floor(seconds / 60), Math.floor(seconds % 60)].map((n) => String(n).padStart(2, '0')).join(':');
}

const insignia = `<svg class="enc-sign" viewBox="0 0 44 44" fill="none" aria-hidden="true">
  <path d="M2 17 11 5h22l9 12v10L33 39H11L2 27Z" stroke="currentColor" opacity=".55"/>
  <path d="m7 25 15-16 15 16-15-7Z M10 30l12-8 12 8-12-3Z" fill="currentColor"/>
</svg>`;

export function renderEncounterHud({ staging: s, mode }) {
  return `<section class="enc-head" data-direction="${s.phase}">
   <div class="enc-location">${insignia}<div><small>${esc(s.region)} <b> / 0${s.index + 1}</b></small><strong>${esc(s.title)}</strong></div></div>
   <div class="enc-centre">
    <div class="combat-badge"><i></i><span data-enc-atb></span><time></time></div>
    <div class="combat-log" aria-live="polite"></div>
   </div>
   <div class="enc-tools"><small>ATB · ${mode === 'wait' ? 'Attente' : 'Actif'}</small>
     <button data-do="pause" aria-label="Pause"><span aria-hidden="true" class="enc-pause"></span> Pause</button></div>
  </section>`;
}

// Update text in place so that the pause button retains controller focus.
export function refreshEncounterHud(root, battle) {
  const head = root.querySelector('.enc-head');
  if (!head) return;
  const phase = battle.staging.phase;
  head.dataset.direction = phase;
  const text = (selector, value) => {
    const el = head.querySelector(selector);
    if (el.textContent !== value) el.textContent = value;
  };
  text('time', encounterClock(battle.elapsed));
  text(
    '[data-enc-atb]',
    phase === 'entry'
      ? 'Déploiement'
      : phase !== 'active'
        ? 'Fin de contact'
        : battle.waiting
          ? 'Ordres attendus'
          : 'Jauges actives',
  );
  head.classList.toggle('enc-hold', battle.waiting);
  const log = head.querySelector('.combat-log');
  const lines = battle.log.slice(-3);
  if (log.textContent !== lines.join(''))
    log.replaceChildren(
      ...lines.map((line) => {
        const el = root.ownerDocument.createElement('p');
        el.textContent = line;
        return el;
      }),
    );
}

export function renderEncounterCut(battle) {
  const s = battle.staging,
    intro = s.phase === 'entry',
    won = s.phase === 'victory';
  const label = intro
    ? s.index === 2
      ? 'Contact prioritaire'
      : 'Contact hostile'
    : won
      ? 'Secteur sécurisé'
      : 'Commando hors combat';
  return `<section class="enc-cut" data-shot="${s.phase}" aria-label="${label}">
    <div><small>${label}</small>
     <strong>${esc(intro ? s.objective : won ? 'Voie libre' : 'Signal interrompu')}</strong>
    </div>
    <button data-do="enc-skip">${intro ? 'Engager' : 'Bilan'} <span aria-hidden="true">❯</span></button>
    <i aria-hidden="true"></i>
  </section>`;
}

export function renderEncounterDebrief(battle) {
  if (!battle?.staging) return '';
  const operators = battle.actors.filter((a) => a.team === 'party' && !a.ownerId);

  const counts = new Map();
  for (const e of battle.events) if (e.type === 'action') counts.set(e.actorId, (counts.get(e.actorId) || 0) + 1);
  const foes = battle.actors.filter((a) => a.team === 'enemy').reduce((sum, a) => sum + (counts.get(a.id) || 0), 0);
  return `<section class="enc-report" aria-label="Bilan du commando">
   <div><b>${encounterClock(battle.elapsed)}</b> de combat · ${foes} action${foes === 1 ? '' : 's'} adverse${foes === 1 ? '' : 's'}</div>
   <ul>${operators
     .map((a) => {
       const n = counts.get(a.id) || 0;
       return `<li><strong>${esc(a.name)}</strong><span>${n} ordre${n === 1 ? '' : 's'}</span><b>${a.hp > 0 ? Math.ceil(a.hp) + ' PV' : 'K.-O.'}</b></li>`;
     })
     .join('')}</ul>
   ${!operators.some((a) => counts.has(a.id)) && battle.winner !== 'party' ? '<p>En mode Attente, le temps se fige dès qu’une jauge alliée est pleine. Vous pouvez changer de mode dans les options de pause.</p>' : ''}
  </section>`;
}

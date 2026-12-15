import { ferosColonyReport } from './advance-feros.js';
import { getCompanionBond } from './companion-relations.js';
import { endgameReport, getPoliticalEpilogue } from './resolve-endgame.js';
import { noveriaResolutionReport } from './resolve-noveria.js';
import { virmireReport } from './resolve-virmire.js';

// Old saves contain the internal mission choice in a single, fixed sentence.
// Translate only that sentence at display time, leaving the original log intact.
const missionLogLabels = new Map([
  ['save', 'Le commando a choisi de protéger les colons de Zhu’s Hope.'],
  ['force', 'Le commando a repris Zhu’s Hope par la force.'],
  ['release', 'Shepard a libéré la reine rachni.'],
  ['destroy', 'Shepard a éliminé la reine rachni.'],
  ['save-kaidan', 'Le Normandy a secouru Kaidan Alenko.'],
  ['save-ashley', 'Le Normandy a secouru Ashley Williams.'],
  ['save-council', 'La flotte a porté secours au Conseil.'],
  ['focus-sovereign', 'La flotte a concentré ses tirs sur Sovereign.'],
]);

export function missionLogText(text) {
  const match = /^Objectif accompli · décision : ([a-z-]+)\.$/.exec(text);
  return match ? missionLogLabels.get(match[1]) ?? text : text;
}

// Derived facts only. A rescue order isn't a death certificate. The loss is
// final only when the mission and the crew roster both record it.
function extraction(state) {
  const v = virmireReport(state);
  if (!v.known || !v.stgVolunteer) return null;
  const returned = state.completed.includes('virmire') && state.lost.includes(v.lost);
  const partner = returned
    ? [v.survivor, v.lost].find((id) => getCompanionBond(state, id)?.stage === 'partners')
    : null;
  return {
    tower: v.stgVolunteer,
    bomb: v.bombDefender,
    orderedSite: v.extractionSite,
    returned: returned ? v.survivor : null,
    fallen: returned ? v.lost : null,
    partner: partner ?? null,
  };
}

// This records who can take part in the immediate post-battle talks. It
// doesn't appoint a successor, or infer the composition of a future Council.
export function decisionReport(state) {
  const final = endgameReport(state);
  if (!final) return null;
  const f = ferosColonyReport(state);
  const n = noveriaResolutionReport(state);
  const report = {
    citadel: final.fleetOrder
      ? {
          order: final.fleetOrder,
          incumbentDelegations: final.councilFate === 'saved' ? ['asari', 'salarian', 'turian'] : [],
        }
      : null,
    virmire: extraction(state),
    feros: f.jeong
      ? {
          jeong: f.jeong,
          exogeniSupportPledged: f.jeong !== 'killed',
          spared: f.spared,
          killed: f.killed,
          pending: f.pending,
        }
      : null,
    noveria:
      n.lorikTestimony || n.pass
        ? {
            testimony: n.lorikTestimony,
            evidence: n.evidence,
            gianna: n.gianna,
            anoleis: n.anoleis,
            pass: n.pass,
          }
        : null,
  };
  return Object.values(report).some(Boolean) ? report : null;
}

const names = { ashley: 'Ashley Williams', kaidan: 'Kaidan Alenko' };
const sites = { 'aa-tower': 'Tour antiaérienne', bomb: 'Site de la bombe' };
const jeong = {
  persuaded: 'Jeong a renoncé à la purge après négociation.',
  intimidated: 'Sous la pression de Shepard, Jeong a annulé la purge.',
  killed: 'Shepard a abattu Jeong lorsqu’il a dégainé.',
};
const testimony = {
  charmed: 'Lorik a accepté de témoigner après discussion.',
  intimidated: 'Lorik a cédé à la pression de Shepard.',
  declined: 'Shepard a choisi de ne pas impliquer Lorik.',
};
const passes = {
  lorik: 'Lorik Qui’in',
  'anoleis-evidence': 'Anoleis',
  gianna: 'Gianna Parasini',
  opold: 'Colis d’Opold',
  'anoleis-corpse': 'Bureau d’Anoleis',
};
function line(label, value, kind = '') {
  return `<div class="decision-fact ${kind}"><dt>${label}</dt><dd>${value}</dd></div>`;
}
function entry(id, title, text, rows) {
  return `<article data-decision="${id}"><h4>${title}</h4><p>${text}</p><dl>${rows}</dl></article>`;
}

function council(c, state) {
  const saved = c.incumbentDelegations.length > 0;
  return entry(
    'citadel',
    'Citadelle',
    saved
      ? 'Le Conseil offre à l’humanité un siège aux côtés des trois délégations en place.'
      : 'L’Alliance doit réunir un nouveau Conseil. Les trois sièges ont perdu leurs titulaires.',
    line('Conseil sortant', saved ? 'Asari · Galarien · Turien' : 'Aucun survivant', saved ? '' : 'loss') +
      line('Candidature humaine', getPoliticalEpilogue(state)?.representativeName ?? 'Recommandation en attente'),
  );
}

function crew(v) {
  const bond = v.partner
    ? v.partner === v.returned
      ? ` ${names[v.partner]} retrouve Shepard à bord. Leur relation se poursuit.`
      : ` Shepard pleure ${names[v.partner]}.`
    : '';
  const summary = v.returned
    ? `Le Normandy a évacué ${names[v.returned]}.${bond}`
    : v.orderedSite
      ? `Extraction demandée. ${sites[v.orderedSite]} en attente du Normandy.`
      : 'Kirrahe a reçu les affectations du commando.';
  const post = (site, id) => {
    const outcome =
      id === v.returned ? ' · à bord' : id === v.fallen ? ' · en mémoire' : v.orderedSite === site ? ' · priorité' : '';
    return line(sites[site], names[id] + outcome, id === v.fallen ? 'loss' : '');
  };
  return entry('virmire', 'Virmire', summary, post('aa-tower', v.tower) + post('bomb', v.bomb));
}

function colony(f) {
  const count = f.pending ? `${f.pending} en attente` : `${f.killed} pertes`;
  return entry(
    'feros',
    'Féros',
    jeong[f.jeong],
    line('ExoGeni', f.exogeniSupportPledged ? 'Soutien promis' : 'Aucun engagement') +
      line('Zhu’s Hope', `${f.spared} en vie · ${count}`),
  );
}

function inquiry(n) {
  const investigation =
    n.anoleis === 'dead'
      ? 'Gianna et Anoleis ont péri'
      : n.anoleis === 'arrested'
        ? 'Gianna a arrêté Anoleis'
        : 'Anoleis reste en poste';
  return entry(
    'noveria',
    'Novéria',
    testimony[n.testimony] ?? 'Aucun témoignage de Lorik consigné.',
    line('Enquête de Gianna', investigation) + line('Laissez-passer', passes[n.pass] ?? 'En attente'),
  );
}

export function renderDecisionReport(state) {
  const report = decisionReport(state);
  if (!report) return '';
  const rows = Object.entries({ citadel: council, virmire: crew, feros: colony, noveria: inquiry })
    .map(([id, render]) => (report[id] ? render(report[id], state) : ''))
    .join('');
  return `<section class="decision-report" data-decision-report aria-label="Décisions de campagne">
    <h3>Décisions de campagne</h3>${rows}</section>`;
}

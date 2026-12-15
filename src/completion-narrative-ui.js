import { getNarrativeSummary, getCompanionRelations } from './completion-narrative.js';
import { getCompanionBond, changeCompanionBond } from './companion-relations.js';
const esc = value => String(value ?? '').replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);

// The journal summarizes only choices actually exchanged. Private notes stay
// in the squad view, even after a relationship ends or the companion is lost.
function bondReport(state, companions) {
  const rows = [];
  for (const companion of companions) {
    const bond = getCompanionBond(state, companion.id);
    if (!bond?.history.length) continue;
    const status = bond.status === 'away' ? ' · En mission' : '';
    rows.push(`<li data-bond-report="${esc(companion.id)}"><strong>${esc(companion.name)}</strong> · ${esc(bond.label)}${status}</li>`);
  }
  if (!rows.length) return '';
  return `<article class="journal-entry bond-report"><h3>Liens du commando</h3><ul>${rows.join('')}</ul></article>`;
}

export function renderNarrativeSummary(state) {
  const summary = getNarrativeSummary(state);
  if (!summary) return '';
  return `<section data-narrative-summary aria-label="Décisions et conséquences"><div class="section-label">Décisions et conséquences</div><p data-narrative-reputation>Conciliation <strong>${summary.reputation.paragon}</strong> · Pragmatisme <strong>${summary.reputation.renegade}</strong></p><p class="small">Les options de persuasion affichent leur prérequis au moment du choix.</p>${summary.consequences.length ? summary.consequences.map(item => `<article class="journal-entry" data-narrative-consequence="${esc(item.id)}"><h3>${esc(item.name)}</h3><p>${esc(item.text)}</p>${item.limit ? `<p class="small">${esc(item.limit)}</p>` : ''}</article>`).join('') : '<p class="small">Aucune décision de mission encore enregistrée.</p>'}${summary.recruitment?.late ? `<article class="journal-entry" data-recruitment-context="liara"><h3>Liara · arrivée dans l’enquête</h3><p>${esc(summary.recruitment.text)}</p></article>` : ''}${bondReport(state, summary.companions)}</section>`;
}

function shortcutLabel(bond) {
  if (bond.status === 'away') return 'En mission';
  if (bond.actions.some(action => action.id === 'choose')) return 'Décision à trois';
  if (bond.actions.some(action => action.id === 'confide')) return 'Déclaration possible';
  if (bond.actions.some(action => action.id === 'accept')) return 'Réponse attendue';
  if (bond.actions.some(action => action.id === 'invite')) return 'Invitation possible';
  if (bond.actions.some(action => action.id === 'befriend')) return 'Amitié à proposer';
  return bond.label;
}

export function renderBondShortcuts(state, { editable = false } = {}) {
  const links = [];
  for (const companion of getCompanionRelations(state)) {
    const bond = getCompanionBond(state, companion.id, { editable });
    if (!bond) continue;
    const id = esc(companion.id);
    links.push(`<button type="button" class="secondary" data-do="companion-link" data-id="${id}" id="bond-link-${id}" aria-controls="bond-${id}">
      <strong>${esc(companion.name)}</strong><span>${esc(shortcutLabel(bond))}</span>
    </button>`);
  }
  if (!links.length) return '';
  return `<nav class="bond-shortcuts" aria-label="Liens du commando">
    <span class="section-label">Liens du commando</span>${links.join('')}
  </nav>`;
}

function bondHistory({ history }) {
  if (!history.length) return '';
  const latest = history.at(-1);
  const previous = history.slice(0, -1).map((item) =>
    `<li><strong>Votre choix · ${esc(item.label)}</strong><p>${esc(item.response)}</p></li>`).join('');
  return `<blockquote class="bond-reply"><strong>Votre choix · ${esc(latest.label)}</strong><p>${esc(latest.response)}</p></blockquote>
    ${previous ? `<details class="bond-history"><summary>Échanges précédents (${history.length - 1})</summary><ol>${previous}</ol></details>` : ''}`;
}

function sharedBond(companion, bond, editable) {
  if (!bond) return '';
  const id = esc(companion.id);
  const dispute = bond.actions.some(action => action.id === 'choose');
  const actions = bond.actions.map(action => `<button type="button" class="secondary" data-do="companion-bond"
    data-id="${id}" data-bond-action="${esc(action.id)}"${action.other ? ` data-bond-other="${esc(action.other)}"` : ''} aria-describedby="bond-title-${id} bond-state-${id}" aria-haspopup="dialog">${esc(action.label)}</button>`);
  if (editable && bond.status === 'available' && !companion.exchanges.length) {
    actions.push(`<button type="button" class="secondary" data-do="companion-link" data-bond-target="talk" data-id="${id}" aria-haspopup="dialog">
      Parler à ${esc(companion.name)}</button>`);
  }
  return `<section class="bond-shared" data-companion-bond="${id}" data-bond-stage="${esc(bond.stage)}"
      data-bond-status="${esc(bond.status)}" aria-labelledby="bond-state-${id}">
    <h4 id="bond-state-${id}">${esc(bond.label)}</h4>
    ${bondHistory(bond)}
    ${bond.reason ? `<p class="bond-reason">${esc(bond.reason)}</p>` : ''}
    ${dispute ? '<p class="bond-decision">Une seule invitation peut rester ouverte. Vous pourrez ensuite l’accepter ou la refuser en tête à tête.</p>' : ''}
    ${actions.length ? `<div class="bond-actions">${actions.join('')}</div>` : ''}
  </section>`;
}

function privateNote({ note, id }) {
  if (!note.label && !note.actions.length) return '';
  const title = note.label ? `<p data-companion-note="${esc(note.stage)}">Note privée · ${esc(note.label)}</p>` : '<p>Note privée de Shepard</p>';
  const actions = note.actions.map(action => `<button type="button" class="secondary" data-do="companion-note" data-id="${esc(id)}" data-choice="${esc(action.id)}" aria-describedby="bond-title-${esc(id)} bond-note-${esc(id)}">${esc(action.label)}</button>`);
  return `<aside class="bond-note" aria-label="Note privée de Shepard">${title}
    <p id="bond-note-${esc(id)}">Cette note reste personnelle. Elle ne change pas votre lien.</p>
    ${actions.length ? `<div class="bond-actions">${actions.join('')}</div>` : ''}
  </aside>`;
}

export function renderCompanionRelations(state, { editable = false, portraitStyle } = {}) {
  const companions = getCompanionRelations(state, { editable });
  if (!companions.length) return '';
  return `<section data-companion-relations aria-label="Dossiers du commando">
    <div class="section-label">Liens du commando</div>
    ${companions.map(companion => {
      const id = esc(companion.id);
      const bond = getCompanionBond(state, companion.id, { editable });
      const availability = companion.away ? 'Affecté temporairement à un autre objectif.'
        : companion.selected ? 'Dans le groupe sélectionné.'
          : companion.available ? 'Disponible pour le prochain déploiement.'
            : 'Indisponible définitivement. Les échanges déjà enregistrés restent dans le dossier.';
      const portrait = portraitStyle ? `<div class="bond-portrait" aria-hidden="true" style="${esc(portraitStyle(companion.id))}"></div>` : '';
      const topics = companion.exchanges.map(topic => esc(topic.label)).join(' · ');
      return `<article class="journal-entry bond-card" id="bond-${id}" data-companion-relation="${id}" data-relation-status="${esc(companion.status)}" aria-labelledby="bond-title-${id}">
        <header>${portrait}<div>
          <h3 id="bond-title-${id}">${esc(companion.name)} · ${esc(companion.label)}</h3><p>${availability}</p>
          ${topics ? `<p class="small">Sujets abordés · ${topics}</p>` : ''}
        </div></header>
        ${sharedBond(companion, bond, editable)}
        ${privateNote(companion)}
        ${bond ? `<button type="button" class="bond-up" data-do="companion-link" data-id="${id}" data-bond-target="directory" aria-controls="bond-link-${id}">↑ Tous les liens</button>` : ''}
      </article>`;
    }).join('')}
  </section>`;
}

// Focus an actionable control so keyboard and controller navigation can
// continue without being pulled back to the first button after a re-render.
function focusCard(doc, id, choice) {
  const card = doc.getElementById('bond-' + id);
  if (!card) return;
  const previous = choice && [...card.querySelectorAll('[data-bond-action]')].find(el => el.dataset.bondAction === choice);
  const target = previous || card.querySelector('[data-bond-action], [data-bond-target="talk"]')
    || card.querySelector('summary, [data-bond-target="directory"]');
  target?.focus({ preventScroll: true });
  // On narrow screens the full record is taller than the viewport. Begin
  // with the companion's name and only move down if the action needs it.
  const viewport = card.closest('.screen-body');
  card.scrollIntoView({ block: viewport && card.clientHeight > viewport.clientHeight ? 'start' : 'center' });
  target?.scrollIntoView({ block: 'nearest' });
}

function consequence(action) {
  if (action === 'stay-friends' || action === 'decline')
    return 'Votre lien restera amical jusqu’à la fin de la campagne.';
  if (action === 'confide') return 'Vous devrez décider à trois avant de répondre à l’invitation.';
  if (action === 'choose' || action === 'yield') return 'L’autre lien restera amical. Vous garderez le choix de former un couple.';
  if (action === 'neither') return 'Ces deux liens resteront amicaux jusqu’à la fin de la campagne.';
  if (action === 'end') return 'Cette rupture sera définitive.';
  if (action === 'invite') return 'Vous pourrez encore accepter ou refuser de former un couple.';
}

// The first selection only opens a question. Return, Escape, B and an
// accidental repeat cannot acknowledge it. Recheck eligibility on commit.
export function handleCompanionBond(state, button, { speak, openScreen, autosave, toast }) {
  const { id, bondAction, bondTarget } = button.dataset;
  const companions = getCompanionRelations(state);
  const companion = companions.find(item => item.id === id);
  if (!companion) return;
  const doc = button.ownerDocument;
  const bond = getCompanionBond(state, id, { editable: true });
  if (!bond) return;
  if (button.dataset.do === 'companion-link') {
    if (bondTarget === 'directory') {
      const entry = doc.getElementById('bond-link-' + id);
      entry?.focus({ preventScroll: true });
      entry?.scrollIntoView({ block: 'center' });
    } else if (bondTarget === 'talk') {
      if (bond.status === 'available') doc.querySelector(`[data-ship-exchanges] [data-do="conversation"][data-id="${id}"]`)?.click();
    } else focusCard(doc, id);
    return;
  }
  const action = bond.actions.find(item => item.id === bondAction);
  if (!action || action.other !== button.dataset.bondOther) return toast('Cet échange est indisponible.', true);
  const context = { conversationId: id, topicId: 'bond-' + action.id };
  const other = action.other && companions.find(item => item.id === action.other);
  const shared = other && action.id !== 'confide';
  let answered = false, returnTo = id;
  function resume() {
    answered = true;
    openScreen('squad');
    focusCard(doc, returnTo, action.id);
  }
  function confirm() {
    if (answered) return;
    answered = true;
    if (other && !getCompanionBond(state, id, { editable: true })?.actions.some(item =>
      item.id === action.id && item.other === other.id)) {
      resume();
      return toast('Cette discussion n’est plus possible.', true);
    }
    const result = changeCompanionBond(state, id, action.id);
    if (!result.ok) {
      resume();
      return toast(result.reason, true);
    }
    if (!autosave()) toast('Lien enregistré pour cette session. La sauvegarde locale a échoué.', true);
    const back = { label: 'Retour au commando.', conversationEnd: true, blockedExit: true, run: resume };
    if (action.id === 'yield') returnTo = other.id;
    const recorded = state.companionBonds;
    function hearOther() {
      const reply = getCompanionBond(state, other.id);
      if (recorded !== state.companionBonds || reply?.status !== 'available') return resume();
      const last = reply.history.at(-1);
      speak(other.name, last.response, [back], other.id, {
        conversationId: other.id, topicId: 'bond-' + last.id, replyId: last.id,
      });
    }
    const next = shared ? { label: 'Écouter ' + other.name, replyId: 'listen', run: hearOther } : back;
    speak(companion.name, result.response, [next], id, { ...context, replyId: action.id });
  }
  const speaker = shared ? companion.name + ' · ' + other.name : companion.name;
  speak('Shepard · ' + speaker, action.prompt, [
    { label: 'Pas maintenant.', conversationBack: true, blockedExit: true, run: resume },
    { label: action.label, replyId: action.id, consequence: consequence(action.id), run: confirm },
  ], 'shepard', context);
  doc.querySelector('.dialogue [data-conversation-back]')?.focus();
}

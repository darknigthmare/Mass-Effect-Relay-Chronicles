import { ARMAX_FIGHTERS, ARMAX_STAGES } from './armax-data.js';
import { ARMAX_BOSSES, ARMAX_ENEMIES } from './armax-expansion-data.js';
import { esc } from './armax-guide.js';
import { localKeyGuide } from './armax-local.js';
import { armaxCampaignEncounter, createArmaxCampaign } from './armax-campaign.js';
import { armaxTournamentEncounter, createArmaxTournament } from './armax-tournament.js';

const modes = [
  ['cpu', 'Duel contre l’IA', 'Lancer le duel'],
  ['training', 'Entraînement', 'S’entraîner'],
  ['tournament', 'Tournoi · 8 combattants', 'Voir le tableau'],
  ['boss', 'Défi de boss', 'Défier le boss'],
  ['enemy', 'Avant-poste', 'Engager le combat'],
  ['campaign', 'Route personnelle', 'Commencer la route'],
  ['local', 'Duel local · J1 contre J2', 'Jouer à deux'],
];
const rulesList = [
  ['classic', 'Classique'],
  ['repertoire', 'Répertoire Nacre'],
];
const targets = [
  ['idle', 'Immobile'],
  ['guard', 'Garde haute'],
  ['low', 'Garde basse'],
];
const selectable = (list) => list.map((x) => [x.id, x.name, x.assetAvailable === false]);

function field(name, label, list, selected, disabled = false) {
  return `<label>${label}<select name="${name}"${disabled ? ' disabled' : ''}>
    ${list.map(([id, title, unavailable]) => `<option value="${id}"${selected === id ? ' selected' : ''}${unavailable ? ' disabled' : ''}>${esc(title)}${unavailable ? ' · visuel en production' : ''}</option>`).join('')}
  </select></label>`;
}

export const newRoute = (selection) =>
  createArmaxCampaign(selection.player, {
    repertoire: selection.rules === 'repertoire',
    stage03: 'nacre_boss_03',
  });

export function selectedDuel(selection) {
  const { mode, player } = selection;
  if (mode === 'campaign') return armaxCampaignEncounter(newRoute(selection));
  if (mode === 'tournament') return armaxTournamentEncounter(createArmaxTournament(player));
  const opponents = mode === 'boss' ? ARMAX_BOSSES : mode === 'enemy' ? ARMAX_ENEMIES : ARMAX_FIGHTERS;
  const opponent =
    opponents.find((o) => o.id === selection.opponent && o.assetAvailable !== false) ||
    opponents.find((o) => o.id !== player && o.assetAvailable !== false);
  return { opponent, opponents, stageId: opponent.stageId ?? selection.stage };
}

export function lobbyMarkup(selection, saved, notice) {
  const { mode, rules, player } = selection;
  const local = mode === 'local';
  const { opponents, opponent, stageId } = selectedDuel(selection);
  const launch = modes.find(([id]) => id === mode)[2];
  const resumed = saved && ARMAX_FIGHTERS.find((p) => p.id === saved.fighterId);
  return `<section class="armax-screen armax-lobby" role="dialog" aria-modal="true" aria-label="Armax Relay Clash">
    <header class="armax-header"><div><p class="armax-eyebrow">ARMAX RELAY CLASH · 2185</p>
      <h1>Les Dettes de Nacre</h1></div><button class="secondary" data-armax="exit">Retour</button></header>
    <div class="armax-lobby-body">
      <article class="armax-preview">
        <div class="armax-versus">
          <img data-backdrop alt=""><img data-sprite="player" alt=""><img data-sprite="opponent" alt="">
          <strong data-stage></strong>
        </div>
        <div class="armax-profiles"><div data-profile="player"></div><div data-profile="opponent"></div></div>
        ${local ? `<div class="armax-local-guides">
          <button class="secondary" data-armax="guide">Guide de J1</button>
          <button class="secondary" data-armax="guide-p2">Guide de J2</button>
        </div>` : '<button class="secondary" data-armax="guide">Guide des coups</button>'}
        ${saved ? `<button class="secondary" data-armax="campaign-resume">${saved.status === 'completed' ? (saved.decision ? 'Revoir la conclusion' : 'Choisir la conclusion') : 'Reprendre la route'} · ${esc(resumed.name)} · ${saved.index}/8</button>` : ''}
      </article>
      <form class="armax-setup">
        <div class="armax-field-row">${field(
          'mode',
          'Mode',
          modes.map(([id, title]) => [id, title]),
          mode,
        )}${field('rules', 'Règles', rulesList, rules)}</div>
        ${field('player', local ? 'Joueur 1' : 'Votre combattant', selectable(ARMAX_FIGHTERS), player)}
        ${field('opponent', local ? 'Joueur 2' : opponents ? 'Adversaire' : 'Premier adversaire', selectable(opponents ?? [opponent]), opponent.id, !opponents)}
        ${field('stage', 'Arène', selectable(ARMAX_STAGES), stageId, !['training', 'cpu', 'local'].includes(mode))}
        ${local ? '<p class="armax-profile">Deux joueurs sur le même écran. Partagez le clavier ou activez une ou deux manettes avant le duel.</p>' : ''}
        ${mode === 'training' ? field('dummy', 'Cible d’entraînement', targets, selection.dummy) : ''}
        ${mode === 'campaign' ? '<p class="armax-profile">Huit combats avec sauvegarde automatique séparée. Une nouvelle route remplace la précédente.</p>' : ''}
        ${mode === 'tournament' ? '<p class="armax-profile">Trois victoires pour le titre. Une défaite vous élimine. Le tableau reste en mémoire jusqu’au retour à la sélection.</p>' : ''}
        <button class="primary armax-launch" type="submit">${launch} <span>→</span></button>
        <p class="armax-message" role="status">${esc(notice)}</p>
      </form>
    </div>
    <footer class="armax-help">${
      local
        ? localKeyGuide(rules === 'repertoire')
        : `<span>Flèches / ZQSD · Haut pour sauter · Bas pour s’accroupir · Arrière ou Maj pour bloquer · Échap pour la pause</span>
      <span>J léger · K moyen · L lourd · U spécial · I super · O prise · Manette standard prise en charge</span>`
    }</footer>
  </section>`;
}

export function refreshDuel(root, selection, baseUrl) {
  const { opponent, opponents, stageId } = selectedDuel(selection);
  const player = ARMAX_FIGHTERS.find((p) => p.id === selection.player);
  const stage = ARMAX_STAGES.find((s) => s.id === stageId);
  const form = root.querySelector('form');
  if (!opponents) form.elements.opponent.replaceChildren(new Option(opponent.name, opponent.id));
  form.elements.opponent.value = opponent.id;
  form.elements.stage.value = stageId;
  root.querySelector('[data-stage]').textContent = stage.name;
  const display = (selector, path) => {
    const img = root.querySelector(selector);
    if (img.getAttribute('src') !== baseUrl + path) img.src = baseUrl + path;
  };
  display('[data-backdrop]', stage.image);
  for (const [side, profile] of Object.entries({ player, opponent })) {
    display(`[data-sprite="${side}"]`, profile.sprite);
    root.querySelector(`[data-profile="${side}"]`).innerHTML =
      `<strong>${esc(profile.name)}</strong><span>${esc(profile.role)}</span><small>${profile.life} PV · ${profile.shield} de protection</small>`;
  }
}

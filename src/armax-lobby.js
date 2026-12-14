import { ARMAX_FIGHTERS, ARMAX_STAGES } from './armax-data.js';
import { ARMAX_BOSSES, ARMAX_ENEMIES } from './armax-expansion-data.js';
import { esc } from './armax-guide.js';
import { localKeyGuide } from './armax-local.js';
import { armaxCampaignEncounter, createArmaxCampaign } from './armax-campaign.js';
import { challenges, challengeById } from './armax-challenges.js';
import { teamModeOf, selectedPartners, partnerPreview, teamRulesText } from './armax-team-ui.js';
import { createArmaxRush, armaxRushEncounter } from './armax-rush.js';
import { ARMAX_TOURNAMENT_SIZES, armaxTournamentEncounter, createArmaxTournament } from './armax-tournament.js';

const modes = [
  ['cpu', 'Duel contre l’IA', 'Lancer le duel'],
  ['training', 'Entraînement', 'S’entraîner'],
  ['challenge', 'Défis bonus', 'Lancer le défi'],
  ['tournament', 'Tournoi', 'Voir le tableau'],
  ['boss', 'Défi de boss', 'Défier le boss'],
  ['rush', 'Série de boss', 'Voir le parcours'],
  ['enemy', 'Avant-poste', 'Engager le combat'],
  ['campaign', 'Route personnelle', 'Commencer la route'],
  ['local', 'Duel local · J1 contre J2', 'Jouer à deux'],
];
const formats = [
  ['solo', 'Duel · 1 contre 1'],
  ['tag', 'Relais · 2 contre 2'],
  ['assist', 'Duel avec assistance'],
  ['hybrid', 'Hybride · relais et soutien'],
];
const difficultyOptions = [
  ['easy', 'Découverte'],
  ['standard', 'Standard'],
  ['veteran', 'Vétéran'],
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

export const newTournament = (selection) =>
  createArmaxTournament(selection.player, {
    size: Number(selection.tournamentSize ?? 8),
    repertoire: selection.rules === 'repertoire',
  });
export const newRush = (selection) =>
  createArmaxRush(selection.player, {
    size: Number(selection.rushSize ?? 5),
    repertoire: selection.rules === 'repertoire',
  });

export function selectedDuel(selection) {
  const { mode, player } = selection;
  if (mode === 'campaign') return armaxCampaignEncounter(newRoute(selection));
  if (mode === 'tournament') return armaxTournamentEncounter(newTournament(selection));
  if (mode === 'rush') return armaxRushEncounter(newRush(selection));
  const opponents = mode === 'boss' ? ARMAX_BOSSES : mode === 'enemy' ? ARMAX_ENEMIES : ARMAX_FIGHTERS;
  const opponent =
    opponents.find((o) => o.id === selection.opponent && o.assetAvailable !== false) ||
    opponents.find((o) => o.id !== player && o.assetAvailable !== false);
  return { opponent, opponents, stageId: opponent.stageId ?? selection.stage };
}

function resumeButtons(campaign, rush, tournament) {
  const fighter = (save) => esc(ARMAX_FIGHTERS.find((p) => p.id === save.fighterId).name);
  return `<div class="armax-resumes">
    ${campaign ? `<button class="secondary" data-armax="campaign-resume">${campaign.status === 'completed' ? (campaign.decision ? 'Revoir la conclusion' : 'Choisir la conclusion') : 'Reprendre la route'} · ${fighter(campaign)} · ${campaign.index}/8</button>` : ''}
    ${rush ? `<button class="secondary" data-armax="rush-resume">${rush.status === 'ready' ? 'Reprendre la série' : 'Bilan de la série'} · ${fighter(rush)} · ${rush.index}/${rush.size}</button>` : ''}
    ${tournament ? `<button class="secondary" data-armax="tournament-resume">${tournament.status === 'ready' ? 'Reprendre le tournoi' : 'Revoir le tournoi'} · ${fighter(tournament)} · ${tournament.size} places</button>` : ''}
  </div>`;
}

export function lobbyMarkup(selection, saved, notice, { rush, tournament, replay } = {}) {
  const { mode, rules, player } = selection;
  const local = mode === 'local';
  const { opponents, opponent, stageId } = selectedDuel(selection);
  const launch = modes.find(([id]) => id === mode)[2];
  const team = teamModeOf(selection),
    partners = selectedPartners(selection, opponent);
  const players = selectable(ARMAX_FIGHTERS);
  const withPartner = (html, i) =>
    !team
      ? html
      : `<div class="armax-field-row">${html}${field(i ? 'rivalPartner' : 'partner', (team === 'assist' ? 'Soutien' : 'Réserve') + (i ? (local || mode === 'training' ? ' J2' : ' IA') : ' J1'), players, partners[i].id)}</div>`;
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
        ${
          local
            ? `<div class="armax-local-guides">
          <button class="secondary" data-armax="guide">Guide de J1</button>
          <button class="secondary" data-armax="guide-p2">Guide de J2</button>
        </div>`
            : '<button class="secondary" data-armax="guide">Guide des coups</button>'
        }
        <button class="secondary" data-armax="archive">Archives de Nacre</button>
        <button class="secondary" data-armax="canonical">Archives canoniques</button>
        ${replay ? `<button class="secondary" data-armax="replay">Revoir le dernier duel · ${replay.result.wins.join(' – ')}</button>` : ''}
        ${resumeButtons(saved, rush, tournament)}
      </article>
      <form class="armax-setup">
        <div class="armax-field-row">${field(
          'mode',
          'Mode',
          modes.map(([id, title]) => [id, title]),
          mode,
        )}${field('rules', 'Règles', rulesList, rules)}</div>
        ${mode === 'cpu' ? `<div class="armax-field-row">${field('teamMode', 'Format', formats, team ?? 'solo')}${field('difficulty', 'Niveau IA', difficultyOptions, selection.difficulty ?? 'standard')}</div>` : local || mode === 'training' ? field('teamMode', 'Format', formats, team ?? 'solo') : ''}
        ${
          mode === 'tournament'
            ? field(
                'tournamentSize',
                'Participants',
                ARMAX_TOURNAMENT_SIZES.map((n) => [String(n), n + ' combattants']),
                selection.tournamentSize ?? '8',
              )
            : ''
        }
        ${
          mode === 'rush'
            ? field(
                'rushSize',
                'Parcours',
                [
                  ['5', 'Sélection · 5 boss'],
                  ['20', 'Intégrale · 20 boss'],
                ],
                selection.rushSize ?? '5',
              )
            : ''
        }
        ${
          mode === 'challenge'
            ? `${field(
                'challenge',
                'Défi',
                challenges.map((c) => [c.id, c.name]),
                selection.challenge ?? challenges[0].id,
              )}
        <p class="armax-profile">${esc(challengeById(selection.challenge).brief)}</p>`
            : ''
        }
        ${withPartner(field('player', local ? 'Joueur 1' : 'Votre combattant', players, player), 0)}
        ${withPartner(field('opponent', local ? 'Joueur 2' : opponents ? 'Adversaire' : 'Premier adversaire', selectable(opponents ?? [opponent]), opponent.id, !opponents), 1)}
        ${team ? `<p class="armax-profile">${teamRulesText(team, local)}</p>` : ''}
        ${field('stage', 'Arène', selectable(ARMAX_STAGES), stageId, !['training', 'challenge', 'cpu', 'local'].includes(mode))}
        ${local ? '<p class="armax-profile">Deux joueurs sur le même écran. Partagez le clavier ou activez une ou deux manettes avant le duel.</p>' : ''}
        ${mode === 'training' ? field('dummy', 'Cible d’entraînement', targets, selection.dummy) : ''}
        ${mode === 'campaign' ? '<p class="armax-profile">Huit combats avec sauvegarde automatique séparée. Une nouvelle route remplace la précédente.</p>' : ''}
        ${mode === 'tournament' ? '<p class="armax-profile">Élimination directe. Vous pouvez enregistrer le tableau entre les tours et le reprendre depuis la sélection.</p>' : ''}
        ${mode === 'rush' ? '<p class="armax-profile">Trois tentatives. Chaque victoire rend 25 % des PV max. Une défaite ou un abandon coûte une tentative. Sauvegarde automatique séparée.</p>' : ''}
        <button class="primary armax-launch" type="submit">${launch} <span>→</span></button>
        <p class="armax-message" role="status">${esc(notice)}</p>
      </form>
    </div>
    <footer class="armax-help">${
      local
        ? localKeyGuide(rules === 'repertoire', team)
        : `<span>Flèches / ZQSD · Haut pour sauter · Bas pour s’accroupir · Arrière ou Maj pour bloquer · Échap pour la pause</span>
      <span>J léger · K moyen · L lourd · U spécial · I super · O prise · T provocation · Manette standard prise en charge</span>`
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
  const partners = selectedPartners(selection, opponent),
    team = teamModeOf(selection);
  for (const [side, profile] of Object.entries({ player, opponent })) {
    const index = side === 'player' ? 0 : 1,
      partner = partners[index];
    display(`[data-sprite="${side}"]`, profile.sprite);
    root.querySelector(`[data-profile="${side}"]`).innerHTML =
      `<strong>${esc(profile.name)}</strong><span>${esc(profile.role)}</span><small>${profile.life} PV · ${profile.shield} de protection</small>${partner ? partnerPreview(partner, team) : ''}`;
    if (partner) {
      const key = index ? 'rivalPartner' : 'partner',
        field = form.elements[key];
      for (const opt of field.options)
        opt.disabled = opt.value === profile.id || !ARMAX_FIGHTERS.find((p) => p.id === opt.value)?.assetAvailable;
      selection[key] = field.value = partner.id;
      display(`[data-profile="${side}"] [data-ally-sprite]`, partner.sprite);
    }
  }
}

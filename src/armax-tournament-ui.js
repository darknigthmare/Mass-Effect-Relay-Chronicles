import { armaxTournamentEncounter } from './armax-tournament.js';

const escapeHTML = (value) =>
  String(value).replace(
    /[&<>"']/g,
    (c) =>
      ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;',
      })[c],
  );
const rounds = ['Quarts de finale', 'Demi-finales', 'Finale'];
const codes = ['Q', 'D', 'F'];

function matchMarkup(tournament, round, index) {
  const match = tournament.rounds[round]?.[index];
  const current = match && !match.result && index === 0;
  const rows = [0, 1].map((side) => {
    const fighter = match?.fighters[side];
    if (!fighter) return `<div>Vainqueur ${codes[round - 1]}${2 * index + side + 1}</div>`;
    const result = match.result;
    const winner = result?.winner === side;
    const you = fighter.id === tournament.fighterId;
    const tieBreak = winner && result.reason === 'limite_ia';
    return `<div class="${winner ? 'won' : result ? 'lost' : ''}">
      <span>${escapeHTML(fighter.name)}${you ? ' <small>Vous</small>' : ''}${tieBreak ? ' <small>Départage IA</small>' : ''}</span>
      ${result ? `<b>${result.wins[side]}</b>` : ''}
    </div>`;
  });
  return `<li><article class="armax-pair${match ? '' : ' pending'}" ${current ? 'aria-current="step"' : ''}>
    <strong>${codes[round]}${index + 1}</strong>${rows.join('')}
  </article></li>`;
}

export function armaxTournamentMarkup(tournament, notice = '', baseUrl = import.meta.env?.BASE_URL ?? './') {
  const encounter = armaxTournamentEncounter(tournament);
  const stage = tournament.stages[encounter ? tournament.round : 2];
  const tieBreak = tournament.rounds.some((matches) => matches.some((match) => match.result?.reason === 'limite_ia'));
  const headline = encounter
    ? `Face à ${escapeHTML(encounter.opponent.name)}`
    : `${escapeHTML(tournament.champion.name)} remporte le tournoi`;
  const outcome =
    tournament.status === 'champion'
      ? 'Victoire · 3 duels gagnés'
      : `Élimination en ${['quart de finale', 'demi-finale', 'finale'][tournament.round]}`;
  return `<section class="armax-screen armax-tournament" role="dialog" aria-modal="true" aria-label="Tournoi de Nacre">
    <header class="armax-header">
      <div><p class="armax-eyebrow">ARMAX RELAY CLASH</p><h1>Tournoi de Nacre</h1></div>
      <nav><button class="secondary" data-armax="selection">Sélection</button><button class="secondary" data-armax="exit">Retour</button></nav>
    </header>
    <div class="armax-draw">
      <div class="armax-fixture">
        <img src="${escapeHTML(baseUrl + stage.image)}" alt="">
        <div>
          <span class="armax-kicker">${encounter ? `${encounter.title} · ${tournament.round + 1}/3` : outcome}</span>
          <h2>${headline}</h2>
          ${encounter ? `<p>${escapeHTML(stage.name)} · Deux manches gagnantes</p>` : ''}
          ${notice ? `<p class="armax-message" role="status">${escapeHTML(notice)}</p>` : ''}
        </div>
        ${tournament.status === 'ready' ? '<button class="primary" data-armax="tournament-fight">Entrer dans l’arène</button>' : ''}
      </div>
      <div class="armax-bracket">${rounds
        .map(
          (title, round) => `
        <section><h3>${title}</h3><ol>${Array.from({ length: 4 >> round }, (_, i) => matchMarkup(tournament, round, i)).join('')}</ol></section>
      `,
        )
        .join('')}</div>
      ${tieBreak ? '<p class="armax-tournament-note">Départage IA · À la limite de simulation, le meilleur score passe. En cas d’égalité, la première place dans le duel donne la qualification.</p>' : ''}
      <p class="armax-tournament-note">Élimination directe. Les duels entre adversaires sont simulés à la fin de chaque tour. Quitter le tournoi efface le tableau.</p>
    </div>
  </section>`;
}

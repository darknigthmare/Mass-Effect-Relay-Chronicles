import { armaxTournamentEncounter, armaxTournamentTitle } from './armax-tournament.js';
import { esc } from './armax-guide.js';

const labels = ['Huitièmes de finale', 'Quarts de finale', 'Demi-finales', 'Finale'];
const codes = ['H', 'Q', 'D', 'F'];

function matchMarkup(tournament, round, index) {
  const match = tournament.rounds[round]?.[index];
  const current = match && !match.result && index === 0;
  const column = codes.length - tournament.stages.length + round;
  const rows = [0, 1].map((side) => {
    const fighter = match?.fighters[side];
    if (!fighter) return `<div>Vainqueur ${codes[column - 1]}${2 * index + side + 1}</div>`;
    const result = match.result;
    const winner = result?.winner === side;
    const you = fighter === tournament.rounds[0][0].fighters[0];
    const tieBreak = winner && result.reason === 'limite_ia';
    const forfeited = !winner && result?.reason === 'forfait';
    return `<div class="${winner ? 'won' : result ? 'lost' : ''}">
      <span>${esc(fighter.name)}${you ? ' <small>Vous</small>' : ''}${tieBreak ? ' <small>Départage IA</small>' : ''}${forfeited ? ' <small>Forfait</small>' : ''}</span>
      ${result?.wins ? `<b>${result.wins[side]}</b>` : ''}
    </div>`;
  });
  return `<li><article class="armax-pair${match ? '' : ' pending'}" ${current ? 'aria-current="step"' : ''}>
    <strong>${codes[column]}${index + 1}</strong>${rows.join('')}
  </article></li>`;
}

export function armaxTournamentMarkup(tournament, notice = '', baseUrl = import.meta.env?.BASE_URL ?? './') {
  const encounter = armaxTournamentEncounter(tournament);
  const { stages, status, rounds, size, round } = tournament;
  const stage = encounter ? stages[round] : stages.at(-1);
  const tieBreak = rounds.some((matches) => matches.some((match) => match.result?.reason === 'limite_ia'));
  const headline = encounter
    ? `Face à ${esc(encounter.opponent.name)}`
    : `${esc(tournament.champion.name)} remporte le tournoi`;
  const lostBy = rounds[round][0].result?.reason === 'forfait' ? 'Forfait' : 'Élimination';
  const outcome =
    status === 'champion'
      ? `Victoire · ${stages.length} duels gagnés`
      : `${lostBy} en ${armaxTournamentTitle(tournament).toLowerCase()}`;
  return `<section class="armax-screen armax-tournament" role="dialog" aria-modal="true" aria-label="Tournoi de Nacre" data-tournament-size="${size}">
    <header class="armax-header">
      <div><p class="armax-eyebrow">ARMAX RELAY CLASH</p><h1>Tournoi de Nacre</h1></div>
      <nav><button class="secondary" data-armax="selection">Sélection</button><button class="secondary" data-armax="exit">Retour</button></nav>
    </header>
    <div class="armax-draw">
      <div class="armax-fixture">
        <img src="${esc(baseUrl + stage.image)}" alt="">
        <div>
          <span class="armax-kicker">${encounter ? `${encounter.title} · ${round + 1}/${stages.length}` : outcome}</span>
          <h2>${headline}</h2>
          ${encounter ? `<p>${esc(stage.name)} · Deux manches gagnantes</p>` : ''}
          ${notice ? `<p class="armax-message" role="status">${esc(notice)}</p>` : ''}
        </div>
        ${status === 'ready' ? '<button class="primary" data-armax="tournament-fight">Entrer dans l’arène</button>' : ''}
      </div>
      <div class="armax-tournament-actions">
        <p>${size} places · Tirage nº ${tournament.seed + 1} · ${tournament.repertoire ? 'Répertoire Nacre' : 'Classique'}</p>
        ${status === 'ready' && round === 0 ? '<button class="secondary" data-armax="tournament-redraw">Nouveau tirage</button>' : ''}
        ${status === 'in-battle' ? '' : '<button class="secondary" data-armax="tournament-save">Enregistrer le tableau</button>'}
        ${status === 'ready' ? '<button class="secondary" data-armax="tournament-forfeit">Déclarer forfait</button>' : ''}
      </div>
      <p class="armax-tournament-note">Seul le dernier tableau enregistré reste disponible après la sortie.
        ${size === 16 ? 'Dix profils distincts. Six adversaires « Miroir » pilotés par l’IA reprennent chacun un de ces profils.' : ''}
      </p>
      <div class="armax-bracket">${labels
        .slice(-stages.length)
        .map(
          (title, column) => `
        <section><h3>${title}</h3><ol>${Array.from({ length: size >> (column + 1) }, (_, i) => matchMarkup(tournament, column, i)).join('')}</ol></section>
      `,
        )
        .join('')}</div>
      ${tieBreak ? '<p class="armax-tournament-note">Départage IA · À la limite de simulation, le meilleur score passe. En cas d’égalité, la première place dans le duel donne la qualification.</p>' : ''}
      <p class="armax-tournament-note">Élimination directe. Les duels entre adversaires sont simulés à la fin de chaque tour. Un forfait qualifie l’adversaire et termine le tableau.</p>
    </div>
  </section>`;
}

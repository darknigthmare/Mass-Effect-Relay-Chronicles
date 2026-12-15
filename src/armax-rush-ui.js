import { ARMAX_FIGHTERS, ARMAX_STAGES } from './armax-data.js';
import { ARMAX_RULES, createArmaxMatch } from './armax-engine.js';
import { esc } from './armax-guide.js';
import { armaxRushBoss } from './armax-rush.js';

function elapsed(frames) {
  const seconds = Math.floor(frames / ARMAX_RULES.hz);
  const part = Math.floor(((frames % ARMAX_RULES.hz) * 100) / ARMAX_RULES.hz);
  const pad = (value) => String(value).padStart(2, '0');
  return `${pad(Math.floor(seconds / 60))}:${pad(seconds % 60)},${pad(part)}`;
}

function route(rush) {
  return Array.from({ length: rush.size }, (_, i) => {
    const boss = armaxRushBoss(rush, i);
    const results = rush.history.filter((entry) => entry.bossId === boss.id);
    const done = i < rush.index;
    const current = i === rush.index;
    const label = done ? 'Victoire' : !current ? 'À venir' : rush.status === 'eliminated' ? 'Échec' : 'À combattre';
    const time = results.reduce((total, entry) => total + (entry.frames ?? 0), 0);
    return `<li class="${done ? 'cleared' : current ? 'current' : ''}"${current ? ' aria-current="step"' : ''}>
      <span>${String(i + 1).padStart(2, '0')}</span>
      <div><strong>${esc(boss.name)}</strong><small>${label}${results.length > 1 ? ' · ' + results.length + ' essais' : ''}</small></div>
      <b>${time ? elapsed(time) : '—'}</b>
    </li>`;
  }).join('');
}

function lastResult(rush) {
  const last = rush.history.at(-1);
  if (!last) return 'Trois tentatives pour toute la série';
  if (last.reason === 'abandon') return 'Abandon · une tentative perdue';
  if (last.winner === 1)
    return `Défaite ${last.reason === 'temps_ecoule' ? 'au temps' : 'par KO'} · une tentative perdue`;
  const previous = armaxRushBoss(rush, rush.index - 1);
  return `Victoire contre ${previous.name}${rush.status === 'ready' ? ' · +' + (rush.hp - last.hp) + ' PV' : ''}`;
}

export function armaxRushMarkup(rush, notice = '', baseUrl = import.meta.env?.BASE_URL ?? './') {
  const fighter = ARMAX_FIGHTERS.find((item) => item.id === rush.fighterId);
  const ready = rush.status === 'ready';
  const won = rush.status === 'completed';
  const boss = armaxRushBoss(rush, won ? rush.size - 1 : rush.index);
  const stage = ARMAX_STAGES.find((item) => item.id === boss.stageId);
  // Use the actual opening pattern, including custom boss mechanics.
  const opening =
    ready &&
    createArmaxMatch({ fighters: [fighter, boss], repertoire: rush.repertoire }).players[1].profile.encounter.phases[0];
  const headline = ready ? boss.name : won ? 'Série remportée' : 'Tentatives épuisées';
  const hint = ready
    ? `${opening.actionName} · ${opening.counterplay}`
    : won
      ? `${fighter.name} a vaincu les ${rush.size} boss de la série.`
      : `${fighter.name} s’arrête face à ${boss.name}. Lancez une nouvelle série depuis la sélection.`;
  return `<section class="armax-screen armax-rush" role="dialog" aria-modal="true" aria-label="Série de boss">
    <header class="armax-header">
      <div><p class="armax-eyebrow">ARMAX RELAY CLASH · NACRE</p><h1>Série de boss</h1></div>
      <nav><button class="secondary" data-armax="selection">Sélection</button><button class="secondary" data-armax="exit">Retour</button></nav>
    </header>
    <div class="armax-rush-body">
      <div class="armax-rush-meta">
        <strong>${esc(fighter.name)}</strong>
        <span>${rush.repertoire ? 'Répertoire Nacre' : 'Classique'} · Standard · ${esc(rush.ruleSetId)} · Série v${rush.version}</span>
      </div>
      <dl class="armax-rush-stats">
        <div><dt>Boss vaincus</dt><dd>${rush.index} / ${rush.size}</dd></div>
        <div><dt>Tentatives</dt><dd>${rush.attemptsLeft} / 3</dd></div>
        <div><dt>Score</dt><dd>${rush.score}</dd></div>
        <div><dt>Temps</dt><dd>${elapsed(rush.frames)}</dd></div>
      </dl>
      <div class="armax-rush-banner">
        <img class="armax-rush-stage" src="${esc(baseUrl + stage.image)}" alt="">
        <img class="armax-rush-portrait" src="${esc(baseUrl + (won ? fighter.sprite : boss.sprite))}" alt="">
        <article>
          <p class="armax-kicker">${esc(lastResult(rush))}</p>
          <h2>${esc(headline)}</h2>
          ${ready ? `<strong>${esc(stage.name)}</strong>` : ''}
          <p>${esc(hint)}</p>
          ${
            ready
              ? `<div class="armax-rush-health">${rush.hp} / ${fighter.life} PV · ${fighter.shield} de protection · Jauge 0</div>
          <button class="primary" data-armax="rush-fight">Combattre · ${rush.index + 1}/${rush.size}</button>`
              : ''
          }
        </article>
      </div>
      ${notice ? `<p class="armax-message" role="status">${esc(notice)}</p>` : ''}
      ${ready && !boss.encounter.stationary ? '<p class="armax-rush-rules">Ce boss reconnaît les coups et séquences répétés. Variez vos attaques ou bloquez sa riposte et frappez pendant sa récupération.</p>' : ''}
      <p class="armax-rush-rules">${
        ready
          ? 'Chaque victoire rend 25 % des PV max. La protection revient à son maximum et la jauge repart à zéro. Une défaite ou un abandon coûte une tentative. Vous reprenez alors ce boss avec vos PV de départ.'
          : 'La série est terminée. Ce bilan reste consultable jusqu’à la prochaine série.'
      }</p>
      <h2>Parcours</h2>
      <ol class="armax-rush-route">${route(rush)}</ol>
      <p class="armax-rush-rules">Chaque victoire rapporte 1 000 points, plus un point par pourcentage de vie restant et par seconde entière gagnée sur 99. Le temps cumule les duels terminés, hors pauses, arrêts sur impact et abandons.</p>
    </div>
  </section>`;
}

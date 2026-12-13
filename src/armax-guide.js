import { armaxRepertoire } from './armax-moves.js';
import { ARMAX_PAD_HELP } from './armax-gamepad.js';

export const esc = (value) =>
  String(value).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
const heights = {
  mid: 'Les deux gardes',
  low: 'Garde basse',
  high: 'Garde haute',
  overhead: 'Garde haute',
  throw: 'Prise',
};
const directions = { 2: 'Bas + ', 4: 'Arrière + ', 5: '', 6: 'Avant + ', j: 'En saut + ' };
const keys = { L: 'J', M: 'K', H: 'L' };

const tips = {
  nacre_mara_vey:
    'Vous disposez de trois salves. H réarme les trois après la récupération. Une interruption annule la recharge.',
  nacre_tavin_rhex:
    'P pose un couvert temporaire. Il absorbe un projectile léger. G permet de dévier un tir au bon moment.',
  nacre_ilyra_senn:
    'P soulève une cible privée de protection. La stase de G immobilise la cible et la préserve des dégâts.',
  nacre_keela_vess:
    'Un seul appareil à la fois. Le drone de P verrouille la position adverse lors de son lancement. H rappelle l’appareil.',
  nacre_ghoran_brakk:
    'Bloquez un coup lourd pour accumuler un ancrage, jusqu’à deux. G utilise un ancrage pour absorber un projectile léger.',
  nacre_neral_vesh: 'P réduit votre visibilité pendant 45 pas. Une attaque ou un coup reçu vous révèle.',
  nacre_selek_dhan: 'U peut poser deux balises. G déclenche la plus ancienne une fois armée. H retire les deux.',
  nacre_varek_hesk:
    'P contre une frappe frontale à mi-hauteur. La lecture qui en résulte augmente la portée et la durée d’impact du prochain U.',
  nacre_dalo_ruun:
    'Deux réserves par manche. U rend jusqu’à 120 points de protection après récupération. Une interruption consomme la réserve.',
  nacre_nyra_korr:
    'P repère la position adverse pendant deux secondes. Le prochain tir consomme la marque et conserve sa trajectoire droite.',
};

function moveRow(move, key) {
  return `<li>
    <div><kbd>${esc(key)}</kbd><small>${esc(move.input)}</small></div>
    <div><strong>${esc(move.name)}</strong><small>${esc(heights[move.guard] ?? move.guard)}</small></div>
    <div><b>${move.damage}</b><small>dégâts</small></div>
    <div><b>${move.startupFrames} / ${move.activeFrames} / ${move.recoveryFrames}</b><small>début / actif / récup.</small></div>
  </li>`;
}

export function guideMarkup(fighter, repertoire, baseUrl) {
  const kit = armaxRepertoire(fighter.id);
  const specials = [...kit.specials, kit.super];
  return `<section class="armax-screen armax-guide" role="dialog" aria-modal="true" aria-label="Guide des coups">
    <header class="armax-header">
      <div><p class="armax-eyebrow">${repertoire ? 'RÉPERTOIRE NACRE' : 'RÈGLES CLASSIQUES'}</p><h1>${esc(fighter.name)}</h1></div>
      <button class="secondary" data-armax="guide-close">Retour</button>
    </header>
    <div class="armax-guide-body">
      <aside>
        <img alt="" src="${esc(baseUrl + fighter.sprite)}">
        <h2>${esc(fighter.role)}</h2>
        <p>${fighter.life} PV · ${fighter.shield} de protection</p>
        <p>Flèches ou ZQSD pour se déplacer. Haut pour sauter. Reculez ou maintenez Maj pour bloquer. Ajoutez Bas pour une garde basse.</p>
        <p>O ou J + K pour saisir ou se dégager. La super coûte 100 points de jauge. F propose une neutralisation après un KO final compatible.</p>
        <h3>Manette standard</h3><p>${esc(ARMAX_PAD_HELP)}</p>
      </aside>
      <article>${
        repertoire
          ? `
        <h2>Spéciaux et super</h2>
        <p class="armax-prototype">${esc(tips[fighter.id])}</p>
        <p>Au sol, utilisez les touches indiquées ou les directions suivies de U. Imaginez un pavé numérique avec l’adversaire à droite. 2 = bas, 3 = bas avant, 6 = avant, 4 = arrière et 1 = bas arrière.</p>
        <ul>${specials.map((move, i) => moveRow(move, ['U', 'P', 'G', 'H', 'I'][i])).join('')}</ul>
        <p>Valeurs de base de la fiche à 60 pas par seconde. La protection, les enchaînements et les ressources modifient le résultat. Les effets sont adaptés au prototype.</p>
        <h2>Coups et prises</h2>
        <ul>${[kit.command, ...kit.normalMoves].map((move) => moveRow(move, directions[move.input[0]] + keys[move.input[1]])).join('')}${moveRow(kit.throw, 'O')}</ul>
        <p>Avec une direction arrière, O inverse la prise contre une cible mobile. Après une touche, enchaînez les coups légers, moyens et lourds ou passez au spécial, puis à la super.</p>`
          : `
        <h2>Commandes classiques</h2>
        <p>J léger · K moyen · L lourd · U ${esc(fighter.specialName)} · I super.</p>
        <p>Enchaînez J puis K sur une touche confirmée. K ou L permet ensuite un spécial, suivi de la super si la jauge le permet.</p>
        <p>Revenez à la sélection et choisissez « Répertoire Nacre » pour les quatre spéciaux et la super de ${esc(fighter.name)}.</p>`
      }
        <h2>Entraînement</h2>
        <p>« Au contact » réinitialise le duel à portée de prise. « Jauge max » prépare la super. « Enregistrer » vous donne le contrôle de la cible pendant cinq secondes au maximum. « Boucle » répète ces commandes et vous rend votre personnage. « Arrêter » rétablit la cible choisie.</p>
      </article>
    </div>
  </section>`;
}

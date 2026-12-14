import { ARMAX_RULES, createArmaxMatch, stepArmaxMatch } from './armax-engine.js';
import { armaxRepertoire, specialButtons } from './armax-moves.js';
import { ARMAX_LOCAL_PADS } from './armax-local.js';
import { TEAM_RULES, canTag, canAssist, teamProfile } from './armax-team.js';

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
const keyboards = [
  { L: 'J', M: 'K', H: 'L', S: 'U', S2: 'P', S3: 'G', S4: 'H', super: 'I', throw: 'O' },
  { L: '1', M: '2', H: '3', S: '4', S2: '5', S3: '6', S4: '7', super: '8', throw: '9' },
];
const pad = { L: 'X', M: 'Y', H: 'B', S: 'A', S2: 'RT + X', S3: 'RT + Y', S4: 'RT + B', super: 'LT', throw: 'RB' };

const tips = {
  nacre_mara_vey: (k) =>
    `Trois salves. Une fois à court, utilisez ${k.S2} ou rechargez avec ${k.S4}. Une interruption annule la recharge.`,
  nacre_tavin_rhex: (k) =>
    `${k.S2} pose un couvert temporaire qui absorbe un projectile léger. ${k.S3} permet de dévier un tir léger au bon moment.`,
  nacre_ilyra_senn: (k) =>
    `${k.S2} soulève une cible mobile privée de protection. Avec ${k.S3}, la stase immobilise la cible et la préserve des dégâts.`,
  nacre_keela_vess: (k) =>
    `Un seul appareil à la fois. Lancez le drone avec ${k.S2} pour viser la position actuelle de la cible. ${k.S4} rappelle l’appareil. Utilisez ${k.S3} pour frapper directement. Face au drone, appuyez sur ↓ + ${k.L} à son point de chute pendant les 30 pas d’armement.`,
  nacre_ghoran_brakk: (k) =>
    `Bloquez un coup lourd pour gagner un ancrage, jusqu’à deux. ${k.S3} peut en dépenser un pour absorber un projectile léger. La super est une prise. Attendez que la cible puisse agir et restez au contact.`,
  nacre_neral_vesh: (k) =>
    `${k.S2} réduit votre visibilité pendant 45 pas. Une attaque ou un coup reçu vous révèle.`,
  nacre_selek_dhan: (k) =>
    `${k.S} pose jusqu’à deux balises. ${k.S3} déclenche la plus ancienne une fois armée. ${k.S4} retire les deux. ${k.S2} ralentit les déplacements.`,
  nacre_varek_hesk: (k) =>
    `${k.S2} contre une frappe frontale à mi-hauteur. En cas de réussite, votre prochain coup d’arrêt (${k.S}) gagne en portée et étourdit plus longtemps.`,
  nacre_dalo_ruun: (k) =>
    `Deux réserves par manche. ${k.S} rend jusqu’à 120 points de protection après récupération. Une interruption consomme la réserve. Pour repousser la cible, utilisez ${k.S4}.`,
  nacre_nyra_korr: (k) =>
    `${k.S2} repère la position adverse pendant deux secondes. Tirez avec ${k.S} pour consommer la marque. Le tir garde sa trajectoire droite.`,
};

function routes(fighter, repertoire) {
  const opening = ['L', 'M'];
  if (!repertoire) {
    if (fighter.specialKind === 'shield') return [opening, ['2L', 'M']];
    // A classic trap arms too late to follow M without a break in hitstun.
    const special = fighter.specialKind === 'trap' ? ['H', 'S'] : [...opening, 'S'];
    return [opening, special, ['H', 'S', 'super']];
  }
  // Use an immediate attack instead of a trap, delayed device or shield.
  const special = { nacre_keela_vess: 'S3', nacre_selek_dhan: 'S2', nacre_dalo_ruun: 'S4' }[fighter.id] ?? 'S';
  const short = fighter.id === 'nacre_mara_vey' ? 'S2' : special;
  const finish = fighter.id === 'nacre_ghoran_brakk' ? ['S4'] : [special, 'super'];
  return [[...opening, 'H'], ['H', short], [...opening, 'H', ...finish]];
}

// Rehearse once on opening the guide. Keep the actual match and its inputs
// untouched. A blocked, late or out-of-range hit must never appear as a combo.
function rehearse(fighter, repertoire, seat, sequence) {
  const match = createArmaxMatch({ fighters: [fighter, fighter], repertoire, mode: 'training' });
  match.players[0].x = -0.34;
  match.players[1].x = 0.34;
  const player = match.players[seat], dummy = match.players[1 - seat];
  const cost = sequence.includes('super') ? ARMAX_RULES.superCost : 0;
  player.meter = cost;
  let sent = 0;
  for (let tick = 0; tick < 4 * ARMAX_RULES.hz; tick++) {
    const inputs = [{}, {}];
    if (sent === 0 || dummy.combo?.count === sent) {
      const command = sequence[sent++];
      inputs[seat] = command === '2L' ? { attack: 'L', down: true } : { attack: command };
    }
    stepArmaxMatch(match, inputs);
    if (dummy.combo?.count === sequence.length) {
      return { sequence, cost, damage: dummy.combo.damage };
    }
  }
  return null;
}

export function armaxGuideCombos(fighter, repertoire, seat = 0) {
  return routes(fighter, repertoire).map((route) => rehearse(fighter, repertoire, seat, route)).filter(Boolean);
}

function comboMarkup(fighter, repertoire, seat) {
  const rows = armaxGuideCombos(fighter, repertoire, seat).map(({ sequence, cost, damage }) => {
    const controls = (keys) => sequence.map((button) => button === '2L' ? '↓ + ' + keys.L : keys[button]).join(' → ');
    return `<div class="armax-combo">
      <div><kbd>${controls(keyboards[seat])}</kbd><small>Manette · ${controls(pad)}</small></div>
      <div><strong>${damage} dégâts</strong><small>${cost ? cost + ' de jauge' : 'Sans jauge'}</small></div>
    </div>`;
  });
  return `<section class="armax-combos">
    <h2>Enchaînements au contact</h2>
    ${rows.join('')}
    <p>Au sol, relâchez chaque touche et pressez la suivante dès l’impact. Sur garde, la chaîne s’arrête. Dégâts cumulés sur une cible immobile, protection comprise, avec les ressources de début de manche et la jauge indiquée.</p>
  </section>`;
}

function moveRow(move, button, keys, prefix = '') {
  return `<li>
    <div><kbd>${prefix}${keys[button]}</kbd><small>${prefix}${pad[button]}</small></div>
    <div><strong>${esc(move.name)}</strong><small>${esc(move.input)} · ${esc(move.damage || move.kind === 'stasis' ? heights[move.guard] : 'Soutien')}</small></div>
    <div><b>${move.damage}</b><small>dégâts</small></div>
    <div><b>${move.startupFrames} / ${move.activeFrames} / ${move.recoveryFrames}</b><small>début / actif / récup.</small></div>
  </li>`;
}

function commands(fighter, repertoire, keys) {
  if (!repertoire) {
    const special = fighter.specialKind === 'shield'
      ? 'Deux réserves par manche. Chaque utilisation rend jusqu’à 120 points de protection. Lancez la super séparément.'
      : fighter.specialKind === 'trap'
        ? 'Le piège demande un délai pour s’armer. Enchaînez-le après une frappe lourde et attendez son impact avant la super.'
        : 'Après une frappe moyenne ou lourde qui touche, passez au spécial. S’il touche pendant votre action, vous pouvez enchaîner la super.';
    return `<h2>Commandes classiques</h2>
      <p>${keys.L} léger · ${keys.M} moyen · ${keys.H} lourd · ${keys.S} ${esc(fighter.specialName)} · ${keys.super} super.</p>
      <p class="armax-prototype">${special}</p>
      <p>Ajoutez Bas pour une frappe basse. Pour accéder aux quatre spéciaux de ${esc(fighter.name)}, choisissez « Répertoire Nacre » à la sélection.</p>`;
  }
  const kit = armaxRepertoire(fighter.id);
  return `<h2>Spéciaux et super</h2>
    <p class="armax-prototype">${esc(tips[fighter.id](keys))}</p>
    <p>Au sol, utilisez les raccourcis clavier ou manette, ou composez les directions puis pressez ${keys.S} (A à la manette). Dans les codes terminés par S, les chiffres indiquent les directions, avec 2 pour bas, 3 pour bas avant, 6 pour avant, 4 pour arrière et 1 pour bas arrière.</p>
    <ul>${kit.specials.map((move, i) => moveRow(move, specialButtons[i], keys)).join('')}${moveRow(kit.super, 'super', keys)}</ul>
    <p>Valeurs de base à 60 pas par seconde. Les dégâts diminuent à chaque coup de la chaîne.</p>
    <h2>Coups et prises</h2>
    <ul>${[kit.command, ...kit.normalMoves].map((move) => moveRow(move, move.input[1], keys, directions[move.input[0]])).join('')}${moveRow(kit.throw, 'throw', keys)}</ul>
    <p>Avec une direction arrière, ${keys.throw} inverse la prise contre une cible mobile.</p>`;
}

const supportTips = {
  nacre_mara_vey: 'Avancez derrière la salve pour approcher un adversaire qui garde.',
  nacre_tavin_rhex: 'Restez derrière l’écran pour intercepter le premier projectile léger.',
  nacre_ilyra_senn: 'Appelez Ilyra au contact pour repousser votre adversaire et reprendre de la distance.',
  nacre_keela_vess: 'Placez la décharge devant un adversaire proche. Il doit bloquer en bas ou éviter la zone.',
  nacre_ghoran_brakk: 'Lancez la charge à mi-distance pour repousser un adversaire qui avance.',
  nacre_neral_vesh: 'À courte portée, Neral peut traverser la cible puis la frapper de l’autre côté.',
  nacre_selek_dhan: 'Reculez après la pose pour attirer votre adversaire vers la balise. Elle se bloque en bas.',
  nacre_varek_hesk: 'Attendez que la cible soit proche. Un coup trop tôt laisse Varek hors de portée.',
  nacre_dalo_ruun: 'Attendez de perdre de la protection. Dalo peut vous en rendre 60 points.',
  nacre_nyra_korr: 'Suivez le tir lent pour réduire la distance. Surveillez les sauts adverses.',
};

function orderLine(title, keys, command, advice) {
  const delay = TEAM_RULES[command + 'Cooldown'] / ARMAX_RULES.hz;
  return `<div class="armax-guide-order">
    <div class="armax-team-input">
      <strong>${title}</strong><kbd>${keys}</kbd><b>${TEAM_RULES[command + 'Cost']} points</b>
    </div>
    <p>${advice} Après l’action, attendez ${delay} s avant le prochain appel.</p>
  </div>`;
}

function partnerGuide(mode, partner, baseUrl, seat, training) {
  if (!partner || (!canTag(mode) && !canAssist(mode))) return '';
  const label = { tag: 'Relais', assist: 'Assistance', hybrid: 'Hybride' }[mode];
  const primary = (seat ? '0' : 'R') + ' ou L3';
  const support = mode === 'hybrid'
    ? (seat ? 'Touche à droite du 0 ou − du pavé' : 'E') + ' ou RT + L3'
    : primary;
  const orders = [];
  if (canTag(mode)) {
    orders.push(orderLine('Relais', primary, 'tag',
      `Un coup peut interrompre le retrait pendant ${TEAM_RULES.tagTransfer} pas. L’entrée prend ensuite ${TEAM_RULES.tagDuration - TEAM_RULES.tagTransfer} pas. Au KO, la relève est gratuite. En réserve, ni les PV ni la protection ne remontent.`));
  }
  if (canAssist(mode)) {
    orders.push(orderLine(esc(teamProfile(partner.id).assist.name), support, 'assist',
      `${supportTips[partner.id]} Le soutien reste vulnérable. Vous gardez la main.`));
  }
  if (canTag(mode)) {
    const keys = (seat ? '= ou + du pavé' : 'Y') + ' ou RT + R3';
    const distance = String(TEAM_RULES.duoRange).replace('.', ',');
    orders.push(orderLine('Super duo', keys, 'duo',
      `Visez une cible au sol à ${distance} unité ou moins. Si l’ouverture touche, votre partenaire enchaîne pour un total de ${TEAM_RULES.duoDamage} dégâts de base. Les deux gardes bloquent la suite. En cas d’échec, vous restez exposé pendant ${TEAM_RULES.duoRecovery} pas.`));
  }
  const victory = mode === 'assist'
    ? 'Le KO du combattant principal décide de la manche.'
    : 'Battez les deux adversaires pour gagner la manche.';
  return `<section class="armax-partner-guide" aria-label="${label}">
    <img alt="" src="${esc(baseUrl + partner.sprite)}">
    <div>
      <h2>${label} · ${esc(partner.name)}</h2>
      <strong>${partner.life} PV · ${partner.shield} de protection au départ</strong>
      <p>${victory} Relâchez la garde au sol et attendez la fin de votre action. La coordination est commune aux deux partenaires.</p>
    </div>
    <div class="armax-partner-rules">
      ${orders.join('')}
      ${training ? '' : `<p class="armax-team-finish"><strong>Neutralisation coordonnée</strong> · Après le KO final, appuyez sur F dans les ${ARMAX_RULES.finisherWindow / ARMAX_RULES.hz} s si votre partenaire est encore en vie. La scène est gratuite et le résultat reste acquis.</p>`}
    </div>
  </section>`;
}

function practiceGuide(teamMode) {
  const demo = canTag(teamMode)
    ? ' En mode libre, lancez « Démo duo J2 » et maintenez la garde pour bloquer l’ouverture. Choisissez « Réinitialiser » pour quitter la démo.'
    : '';
  return `<h2>Entraînement</h2>
    <p>Choisissez « Exercices » puis « Commencer ». « Suivant » passe à l’objectif suivant après réussite. « Libre » rétablit vos réglages.${demo}</p>
    <p>Dans « Réglages », choisissez votre côté, la distance, les ressources et le comportement de la cible. « Analyse » affiche les dernières commandes, les dégâts et les zones de contact.</p>
    <p>« Au contact » réinitialise le duel à portée de prise. « Jauge max » prépare la super. « Enregistrer » vous donne le contrôle de la cible pendant cinq secondes au maximum. « Boucle » répète ces commandes et vous rend votre personnage. « Arrêter » rétablit la cible choisie.</p>
    <p>À la manette, maintenez View (Select) et appuyez sur X pour le contact, Y pour la jauge max, A pour enregistrer, B pour la boucle ou RB pour arrêter.</p>`;
}

export function guideMarkup(fighter, repertoire, baseUrl, seat = 0, local = false, teamMode, partnerProfile, training = false) {
  const partner = partnerGuide(teamMode, partnerProfile, baseUrl, seat, training);
  const { taunt } = teamProfile(fighter.id);
  const keys = keyboards[seat];
  const movement = seat === 1
    ? 'Déplacez-vous avec les flèches. Haut pour sauter, Maj droite pour bloquer. Utilisez les chiffres du haut ou le pavé numérique.'
    : `Déplacez-vous avec ${local ? '' : 'les flèches, '}ZQSD ou WASD. ${local ? 'Z, W' : 'Haut'} ou Espace pour sauter, ${local ? 'Maj gauche' : 'Maj'} pour bloquer.`;
  return `<section class="armax-screen armax-guide" role="dialog" aria-modal="true" aria-label="Guide des coups">
    <header class="armax-header">
      <div><p class="armax-eyebrow">${local ? 'JOUEUR ' + (seat + 1) + ' · ' : ''}${repertoire ? 'RÉPERTOIRE NACRE' : 'RÈGLES CLASSIQUES'}</p><h1>${esc(fighter.name)}</h1></div>
      <button class="secondary" data-armax="guide-close">Retour</button>
    </header>
    <div class="armax-guide-body">
      <aside>
        <img alt="" src="${esc(baseUrl + fighter.sprite)}">
        <h2>${esc(fighter.role)}</h2>
        <p>${fighter.life} PV · ${fighter.shield} de protection</p>
        <h3>Clavier${local ? ' · J' + (seat + 1) : ''}</h3>
        <p>${movement} Reculez pour garder ou ajoutez Bas pour une garde basse.</p>
        <p>${keys.throw} ou ${keys.L} + ${keys.M} pour saisir ou se dégager. La super coûte ${ARMAX_RULES.superCost} points de jauge.${training || partner ? '' : ' F propose une neutralisation après un KO final compatible.'}</p>
        <h3>Manette standard</h3>
        ${local ? `<p>${esc(ARMAX_LOCAL_PADS)}</p>` : ''}
        <p>Croix ou stick gauche pour se déplacer, ↑ pour sauter, LB pour bloquer. X / Y / B pour les frappes, A pour le spécial${repertoire ? ', RT + X / Y / B pour les spéciaux 2 à 4' : ''}, RB pour la prise, LT pour la super et Start pour la pause. Faites défiler le guide au stick droit.</p>
        <h3>Provocation · ${seat ? 'Retour arrière' : 'T'} ou R3</h3>
        <p class="armax-taunt"><strong>${esc(taunt.name)}</strong><br>« ${esc(taunt.line)} »</p>
        <p>Au sol, le geste dure ${TEAM_RULES.tauntDuration} pas. Vous restez vulnérable et ne gagnez ni jauge ni protection.</p>
      </aside>
      <article>
        ${partner}
        ${comboMarkup(fighter, repertoire, seat)}
        ${commands(fighter, repertoire, keys)}
        ${!local && (training || !partner) ? practiceGuide(teamMode) : ''}
      </article>
    </div>
  </section>`;
}

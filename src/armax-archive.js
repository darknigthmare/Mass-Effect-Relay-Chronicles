import { ARMAX_FIGHTERS, ARMAX_STAGES } from './armax-data.js';
import { ARMAX_ENEMIES, ARMAX_BOSSES, ARMAX_EFFECTS } from './armax-expansion-data.js';
import { armaxStageProp } from './armax-stage.js';
import { createArmaxMatch } from './armax-engine.js';
import { esc } from './armax-guide.js';

// Spoiler-free captions from the Nacre world bible. Reuse the runtime's
// selected art paths (including revised versions), never the discarded takes.
const stages = [
  'La couronne d’accueil de Nacre donne sur les cargos en attente au-dessus de Tessère.',
  'Les passagers du marché couvert suivent les départs sur les écrans suspendus.',
  'Les cabines de la clinique de transit sont isolées derrière une paroi vitrée.',
  'Un réseau de pinces et de rails répartit les colis entre les casiers de la salle de tri.',
  'Les équipes de maintenance travaillent directement sous les coques ouvertes des cargos.',
  'Les arcades de la galerie abritent les comptoirs où les transitaires signent leurs contrats.',
  'Les câbles de l’ascenseur de fret relient les pylônes de la plateforme de service.',
  'Sous le dôme de verre, quelques plantes résistantes poussent parmi les roches.',
  'Les passerelles de la banque longent une rangée de coffres sous pression.',
  'Les manutentionnaires répartissent les rations entre deux voies de chargement.',
  'Sur Tessère, les convoyeurs de la mine passent devant les vitres de l’abri pressurisé.',
  'Sous la verrière de Tessère, les grues détachent les pièces encore utilisables des navettes.',
  'Les serres de Tessère nourrissent les cultures en faisant circuler l’eau sous les rangées de plants.',
  'Dans la cale centrale du Lest Gris, des rails suspendus guident les conteneurs.',
  'Une baie de la galerie hydraulique donne sur le grand réservoir de ballast du Lest Gris.',
  'Les techniciens de Nacre vérifient l’étanchéité des tenues dans les chambres du fond.',
  'Les tours du répartiteur évacuent la chaleur produite par les installations de la station.',
  'Les paraboles de la tour civile captent les transmissions des navettes au-dessus de Tessère.',
  'La chambre des archives réunit les dossiers physiques et les serveurs de la station.',
  'Des balises blanches guident les passagers de la digue jusqu’aux navettes civiles.',
];

const props = [
  'Le guichet délivre les quittances dans un tiroir sous l’écran.',
  'Un volet protège la tablette où les passagers déposent leurs documents.',
  'Les équipes médicales transportent ensemble les cartouches stériles et le lecteur de dossiers.',
  'Un verrou mécanique ferme les compartiments réservés aux pièces à conviction.',
  'Le câble du treuil s’enroule autour d’un tambour fixé au plancher.',
  'Les signataires peuvent lire un même contrat depuis plusieurs côtés du kiosque.',
  'Les segments de l’amarre s’étendent pour saisir les points de fixation du cargo.',
  'Des cloisons orientables isolent les conversations du bruit des quais.',
  'Deux verrous maintiennent la couronne de fermeture de la capsule de dépôt.',
  'Le séparateur oriente les caisses de rations vers leur quai de départ.',
  'Un châssis bas permet de transporter les bennes au pied de la paroi rocheuse.',
  'Les mâchoires de la presse compriment les morceaux de coque sur un plateau renforcé.',
  'Des conduites alimentent les racines en eau et en nutriments.',
  'Les points de levage servent à suspendre le conteneur aux rails de la cale.',
  'Une roue permet de régler le passage du liquide entre les conduites.',
  'La station de diagnostic permet d’inspecter les combinaisons derrière une vitre.',
  'Une poignée rabattable facilite le remplacement du module de refroidissement.',
  'La parabole orientable communique avec les relais civils du quai.',
  'Les deux voyants du lecteur indiquent l’état de la cartouche d’archives.',
  'Des garde-corps repliables bordent la passerelle d’embarquement.',
];

const effects = {
  kinetic: ["Trace d'accélérateur", 'Le trait pâle matérialise le trajet du projectile.'],
  burst: ['Gerbe cinétique courte', 'Les traces groupées accompagnent la super à distance. Les dégâts se comptent une seule fois.'],
  flare: ['Flamme de bouche', 'Un bref éclat lumineux signale le départ du tir.'],
  overload: ['Arc de surcharge', 'Les segments cyan marquent la perturbation de la protection.'],
  biotic: ['Impulsion biotique', 'Les filaments bleu violet accompagnent la projection d’Ilyra.'],
  guard: ['Ride de barrière', 'Une ondulation cyan indique où la garde a absorbé le coup.'],
  recharge: ["Recharge d'émetteur", 'Les bandes lumineuses accompagnent la restauration de la protection de Dalo.'],
  capsule: ['Capsule de refroidissement', 'Le voyant bleu signale la capsule lancée par Iven. Surveillez la zone au sol.'],
  frost: ['Cristallisation locale', 'Le givre délimite une zone froide. Chez Iven, sautez pour franchir le sol ralenti.'],
  cutter: ['Trait de découpe', 'Un éclat blanc et orange marque la pointe du chalumeau en activité.'],
  heat: ['Jet thermique', 'La lueur orangée accompagne le jet de chaleur. Restez attentif à l’annonce de l’attaque.'],
  smoke: ['Écran de fumée', 'Le voile de fumée accompagne le camouflage de Neral. Son adversaire peut encore le toucher.'],
  scan: ['Cône de détection', 'Le faisceau quadrillé indique une recherche de cible. Profitez du délai pour bouger.'],
  impact: ['Décharge de contact', 'Le bref anneau électrique rend le point d’impact visible.'],
  trap: ['Balise à impulsion', 'La balise indique un piège au sol. Il faut un délai pour l’armer.'],
  hook: ['Grappin de fret', 'Le crochet magnétique accompagne la prise de la mule de manutention.'],
  shard: ['Éclats de tôle', 'Les éclats soulignent les impacts sur les machines sans infliger de dégâts supplémentaires.'],
  steam: ['Purge de vapeur', 'Le panache s’échappe du circuit de refroidissement d’Iven.'],
  anchor: ['Ancrage de champ', 'L’anneau segmenté sert de repère au sol, notamment quand Nyra marque une position.'],
  proof: ['Validation de preuve', 'Les segments ambrés signalent une décision consignée dans une route personnelle.'],
};

function opponentCard(profile) {
  const phase = createArmaxMatch({ fighters: [ARMAX_FIGHTERS[0], profile] }).players[1].profile.encounter.phases[0];
  return {
    id: profile.id, name: profile.name, image: profile.sprite,
    role: profile.species,
    text: `${profile.life} PV · ${profile.shield} de protection`,
    hint: `${phase.actionName} · ${phase.counterplay}`,
  };
}

export function armaxArchive() {
  return [
    {
      id: 'fighters', label: 'Combattants',
      items: ARMAX_FIGHTERS.map(f => ({
        id: f.id, name: f.name, image: f.sprite, role: f.species,
        text: `${f.role} · ${f.life} PV · ${f.shield} de protection`,
        hint: `Spécial classique · ${f.specialName}. Consultez le guide des coups à la sélection pour essayer les enchaînements.`,
      })),
    },
    {
      id: 'stages', label: 'Arènes',
      items: ARMAX_STAGES.map((stage, i) => ({
        id: stage.id, name: stage.name, image: stage.image, role: 'Décor de duel',
        text: stages[i], hint: `Accessoire du décor · ${armaxStageProp(stage.id).name}`,
      })),
    },
    { id: 'enemies', label: 'Avant-postes', items: ARMAX_ENEMIES.map(opponentCard) },
    { id: 'bosses', label: 'Boss', items: ARMAX_BOSSES.map(opponentCard) },
    {
      id: 'props', label: 'Accessoires',
      items: ARMAX_STAGES.map((stage, i) => {
        const prop = armaxStageProp(stage.id);
        return {
          id: prop.id, name: prop.name, image: prop.sprite,
          role: stage.name, text: props[i], hint: 'Cet élément du décor laisse la ligne de combat libre.',
        };
      }),
    },
    {
      id: 'fx', label: 'Effets visuels',
      items: ARMAX_EFFECTS.map(fx => ({
        id: fx.id, name: effects[fx.kind][0], image: fx.sprite,
        role: 'Repère visuel', text: effects[fx.kind][1],
      })),
    },
  ];
}

export function mountArmaxArchive(root, baseUrl) {
  const groups = armaxArchive();
  const count = groups.reduce((n, group) => n + group.items.length, 0);
  root.innerHTML = `<section class="armax-screen armax-archive" role="dialog" aria-modal="true" aria-label="Archives de Nacre">
    <header class="armax-header">
      <div><p class="armax-eyebrow">ARMAX · ${count} VISUELS ORIGINAUX</p><h1>Archives de Nacre</h1></div>
      <button class="secondary" data-armax="selection">Retour</button>
    </header>
    <div class="armax-archive-body">
      <div class="armax-archive-picker">
        <label>Collection<select name="archive-category">${groups.map(group =>
          `<option value="${group.id}">${esc(group.label)} · ${group.items.length}</option>`
        ).join('')}</select></label>
        <label>Fiche<select name="archive-item"></select></label>
      </div>
      <div class="armax-archive-sheet">
        <figure class="armax-archive-visual"></figure>
        <article>
          <div aria-live="polite" aria-atomic="true" data-archive-info></div>
          <nav aria-label="Parcourir la collection">
            <button class="secondary" data-armax="archive-prev">← Précédent</button>
            <button class="secondary" data-armax="archive-next">Suivant →</button>
          </nav>
        </article>
      </div>
    </div>
  </section>`;
  const panel = root.querySelector('.armax-archive');
  const category = panel.querySelector('[name="archive-category"]');
  const item = panel.querySelector('[name="archive-item"]');
  const visual = panel.querySelector('figure');
  const info = panel.querySelector('[data-archive-info]');
  const scope = new AbortController();

  function render() {
    const group = groups[category.selectedIndex];
    const current = group.items[item.selectedIndex];
    panel.dataset.collection = group.id;
    info.innerHTML = `<p class="armax-kicker">${esc(group.label)} · ${item.selectedIndex + 1} / ${group.items.length}</p>
      <h2 data-archive-name>${esc(current.name)}</h2>
      <strong>${esc(current.role)}</strong><p>${esc(current.text)}</p>
      ${current.hint ? `<p class="armax-prototype">${esc(current.hint)}</p>` : ''}`;
    // Load only this plate. A late load/error on an older image cannot replace it.
    const img = new Image();
    img.alt = current.name;
    img.onerror = () => {
      if (visual.contains(img)) visual.textContent = 'Ce visuel est indisponible.';
    };
    visual.replaceChildren(img);
    img.src = baseUrl + current.image;
  }

  function chooseGroup() {
    const group = groups[category.selectedIndex];
    item.replaceChildren(...group.items.map(entry => new Option(entry.name, entry.id)));
    item.selectedIndex = 0;
    render();
  }

  category.addEventListener('change', chooseGroup, { signal: scope.signal });
  item.addEventListener('change', render, { signal: scope.signal });
  for (const [name, direction] of [['prev', -1], ['next', 1]]) {
    panel.querySelector(`[data-armax="archive-${name}"]`).addEventListener('click', () => {
      item.selectedIndex = (item.selectedIndex + direction + item.length) % item.length;
      render();
    }, { signal: scope.signal });
  }
  chooseGroup();
  category.focus();
  return () => scope.abort();
}

// Local casts for original tactical exercises. The dossier key, not the
// ordinal in a volume, selects a team. These labels never create party IDs.
const role = (name, skill, kind) => Object.freeze({ name, skill, kind });
const liara = role('Liara', 'Canaliser le champ', 1),
  feron = role('Feron', 'Préparer l’accès', 0);
const jack = role('Jack Harper', 'Tenir le périmètre', 1),
  eva = role('Eva', 'Brouiller le signal', 0);
const aria = role('Aria', 'Verrouiller le couloir', 1),
  guard = role('Garde locale', 'Guider la relève', 2);
const james = role('James Vega', 'Observer le passage', 0),
  garrus = role('Garrus', 'Maintenir la position', 1);
const rasa = role('Rasa', 'Croiser les indices', 0),
  miranda = role('Miranda', 'Coordonner l’appui', 1),
  jacob = role('Jacob', 'Ouvrir le repli', 2);
const thane = role('Thane', 'Caler le passage', 0),
  bailey = role('Bailey', 'Confronter les relevés', 0);
const tiran = role('Tiran', 'Observer la surcharge', 0),
  luna = role('Luna Shanks', 'Isoler le circuit', 1);

const relays = ['Antenne', 'Passerelle', 'Accès'],
  port = ['Darse', 'Contrôle', 'Sas'],
  hall = ['Archives', 'Coursive', 'Ascenseur'];
const route = ['Analyse', 'Protection', 'Passage'];
// The five beats give each dossier its own pattern of movement. Repeating
// a character in another period never transfers a position or an outcome.
function drill(id, crew, goal, lanes, pattern, alerts = route) {
  return Object.freeze({
    id,
    crew: Object.freeze(crew),
    goal,
    lanes: Object.freeze(lanes),
    pattern,
    alerts: Object.freeze(alerts),
  });
}
const lab = ['Sonde', 'Station', 'Relais'],
  wing = ['Tribune', 'Hall', 'Sortie'];
const stories = [
  drill('red-1-choix-anterieurs', [liara], 'Filtrez les appels en double avant de quitter le port.', port, '02102'),
  drill('red-dossier-duo', [liara, feron], 'Rétablissez une liaison et protégez votre partenaire.', relays, '10201'),
  drill(
    'red-3-organisation-des-acces',
    [liara, feron],
    'Faites passer une équipe de maintenance par les accès restés libres.',
    hall,
    '20120',
  ),
  drill(
    'red-4-portee-du-dossier',
    [liara],
    'Refermez les canaux du dossier avant le prochain départ.',
    relays,
    '12010',
  ),
  drill(
    'red-approche-de-liaison',
    [liara, feron],
    'Établissez un canal de secours sans laisser le quai à découvert.',
    port,
    '02012',
  ),
  drill(
    'evo-1-hostilites',
    [jack, eva],
    'Maintenez la liaison avec la relève pendant son évacuation.',
    relays,
    '21021',
  ),
  drill('evo-2-apres-hostilites', [jack, eva], 'Répartissez les groupes revenant du périmètre fermé.', port, '20210'),
  drill('evo-3-patrimoine-palaven', [eva, jack], 'Isolez les archives du réseau qui les perturbe.', hall, '01201'),
  drill('evo-4-role-artefact', [jack, eva], 'Contenez les impulsions de l’artefact pendant la relève.', lab, '20102', [
    'Écho',
    'Impulsion',
    'Repli',
  ]),
  drill('inv-portee-omega', [aria, guard], 'Tenez le couloir le temps de faire sortir les civils.', port, '21020'),
  drill('inv-4-raccord-omega', [aria, guard], 'Ramenez les derniers groupes vers la zone de transit.', hall, '10120'),
  drill(
    'inv-briefing-commun',
    [aria, role('Appui temporaire', 'Relayer les ordres', 2)],
    'Organisez l’évacuation pendant la courte liaison avec Cerberus.',
    relays,
    '10212',
  ),
  drill('hom-vega-depot', [james], 'Repérez le chemin libre entre le dépôt et la sortie.', wing, '02120'),
  drill('hom-vega-guichet', [james], 'Rejoignez le point de regroupement avant la fermeture du hall.', wing, '20121'),
  drill(
    'hom-tali-copie',
    [role('Tali', 'Isoler la copie', 1)],
    'Protégez le transfert d’une copie avant la coupure.',
    lab,
    '02101',
  ),
  drill('hom-garrus-souvenirs', [garrus], 'Tenez le poste de formation pendant la relève.', wing, '10121'),
  drill('hom-garrus-perimetre', [garrus], 'Empêchez le signal du périmètre de tomber.', relays, '12021'),
  drill('hom-liara-inventaire', [liara], 'Dégagez les débris qui menacent la salle des archives.', hall, '20101'),
  drill(
    'hom-liara-archive-access',
    [liara, role('Quoyle', 'Orienter le convoi', 2)],
    'Maintenez une voie praticable entre les archives et le quai.',
    hall,
    '02121',
  ),
  drill('fou-themis-releves', [rasa], 'Identifiez les relevés parasites de la station.', lab, '01210'),
  drill('fou-wrex-contact', [rasa], 'Confirmez l’identité du contact au relais.', relays, '20212'),
  drill(
    'fou-ashley-temoignage',
    [role('Ashley', 'Tenir la voie', 1)],
    'Guidez le personnel vers une zone dégagée.',
    port,
    '10102',
  ),
  drill(
    'fou-kaidan-formation',
    [role('Kaidan', 'Stabiliser le champ', 1)],
    'Gardez le circuit de formation sous contrôle.',
    lab,
    '10201',
  ),
  drill('fou-duo-triage', [miranda, jacob], 'Répartissez les secours entre les trois couloirs.', hall, '20120'),
  drill('fou-releve-repli', [miranda, jacob], 'Préservez une issue le temps de rappeler l’équipe.', port, '02102'),
  drill(
    'fou-jack-consentement',
    [role('Jack', 'Contenir la poussée', 1)],
    'Limitez les contrecoups biotiques dans la salle d’essai.',
    lab,
    '02010',
  ),
  drill('fou-thane-fenetres', [thane], 'Relevez les intervalles sûrs entre deux passages.', wing, '12020'),
  drill(
    'fou-mordin-versions',
    [role('Mordin', 'Vérifier la série', 0)],
    'Gardez les données du contrôle lisibles pendant le transfert.',
    lab,
    '20101',
  ),
  drill(
    'fou-kasumi-provenance',
    [rasa, role('Kasumi', 'Franchir le seuil', 2)],
    'Surveillez les accès pendant une infiltration simulée.',
    hall,
    '01202',
  ),
  drill(
    'fou-zaeed-journal-bord',
    [role('Zaeed', 'Synchroniser le départ', 2)],
    'Coordonnez les passages entre deux rotations du port.',
    port,
    '20201',
  ),
  drill('fou-thane-famille', [thane], 'Mettez la fiche à l’abri pendant le changement de quart.', hall, '10212'),
  drill('fou-rasa-transfert', [rasa], 'Assurez la continuité d’un transfert d’archives.', relays, '12010'),
  drill('inc-journal-des-quais', [aria, guard], 'Couvrez le départ de la garde sur les quais.', port, '20120', [
    'Tireur',
    'Unité Collector',
    'Menace lourde',
  ]),
  drill('inq-recevoir-les-accusations', [bailey], 'Comparez les versions à la borne de service.', hall, '01201', [
    'Déposition',
    'Contestation',
    'Renvoi',
  ]),
  drill('inq-contre-signature', [bailey], 'Protégez la chaîne de transmission du rapport.', relays, '10201'),
  drill(
    'con-registre-affectations',
    [role('Vega', 'Rompre le contact', 2)],
    'Ouvrez une sortie sûre et calmez la foule.',
    wing,
    '12021',
    ['Approche', 'Prise', 'Dégagement'],
  ),
  drill(
    'hwb-telemetrie-de-banc',
    [role('Joker', 'Tenir le cap', 1)],
    'Ajustez le cap entre cinq balises de télémétrie.',
    ['Bâbord', 'Axe', 'Tribord'],
    '21012',
    ['Interception', 'Dérive', 'Trajectoire'],
  ),
  drill('dis-index-notices', [tiran], 'Identifiez le circuit à l’origine de la surcharge.', lab, '01021'),
  drill('dis-repere-avant-voyage', [tiran, luna], 'Gardez la liaison avant l’embarquement.', relays, '20212'),
  drill(
    'dis-verifier-numero',
    [tiran, luna],
    'Protégez le poste de votre partenaire pendant le diagnostic.',
    lab,
    '10202',
  ),
  drill(
    'dis-fiche-de-couverture',
    [tiran, luna],
    'Assurez le passage de Shio jusqu’au sas. Le soutien reste local.',
    port,
    '21020',
  ),
];
export const drillRoster = Object.freeze(Object.fromEntries(stories.map((s) => [s.id, s])));
// BLA is an editorial fiction with no chronicle context, save or campaign link.
export const studioDrill = drill(
  'bla-studio',
  [role('Blasto', 'Figer le plan', 1), role('Cerulean Star', 'Coordonner la reprise', 2)],
  'Accordez les entrées du duo sur les cinq reprises du tournage.',
  ['Ponton', 'Plateau', 'Loge'],
  '20102',
  ['Contrechamp', 'Arrêt du temps', 'Reprise'],
);

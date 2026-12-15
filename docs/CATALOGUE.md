# Catalogue de production — Mass Effect Relay Chronicles

## Bilan consolidé · 15 décembre 2026

Les 28 catalogues comptent **595 critères validés sur 6 711 (8,9 %)**. Les 6 116 fiches ouvertes comprennent **476 P0**, 5 526 P1 et 114 P2. Le catalogue principal réunit 284 fiches validées, 291 prototypes et 810 demandes définies. Ses P0 atteignent **210/231**.

Le [lot 35](lot35/README.md) ajoute quinze validations au catalogue principal. Elles concernent [Shepard](lot35/shepard.md), [Kaidan](lot35/kaidan.md), [Jenkins](lot35/jenkins.md), les [relations](lot35/liens.md) et les [décisions de campagne](lot35/decisions.md). Les choix passent à **26/34**. Les quêtes principales conservent les **63/63** du [lot 34](lot34/README.md).

La [revue des contenus coupés](lot35/coupes.md) ajoute 33 validations documentaires. Les 23 pistes incertaines gardent leur classement. Aucun statut graphique n’a changé. Le [bilan](lot35/avancement.md) et le [classeur](lot35/Progression_Relay_Chronicles.xlsx) détaillent les **66 domaines entièrement validés sur 725**. La [méthode](lot35/perimetre.md) distingue les contrôles de gameplay, de documentation et de fidélité visuelle.

## Historique du catalogue principal

Mise à jour : **2026-11-20** · Version 0.3.0

Ce catalogue contient **1 385 fiches**, organisées en **26 catégories** et **28 onglets Excel**. Il décrit un plan de couverture du premier Mass Effect, puis une extension séparée vers ME2 et ME3. Le nombre de fiches mesure le travail suivi ; il ne mesure pas le nombre de fonctionnalités terminées.

- [Classeur de production](Mass_Effect_Relay_Chronicles_Production.xlsx) : filtres, statuts modifiables, validations de saisie, volets figés et tableaux de comptage recalculés.
- [Données de référence du catalogue](content-catalog.json) : identifiants stables, dépendances, références, chemins et critères d’acceptation.
- [Générateur initial historique](../scripts/build-workbook.mjs) ; Completion utilise une [mise à jour OpenXML ciblée](../scripts/completion-tracking-patch-workbook.py), suivie d’une vérification indépendante et d’un rendu, pour conserver les cellules, critères, formules et styles. Ne pas reconstruire les statuts courants avec le générateur initial.
- [Vérification des 34 panneaux ciblés du lot P0](qa/p0-workbook-verification.json).
- [Revue des 70 panneaux du lot Resolve](qa/resolve-tracking-workbook-visual-final-01-review.json) · [Publication du suivi](qa/resolve-tracking-publication-final-01-report.json) · [Bilan Resolve](RESOLVE.md). Les aperçus et rapports des lots précédents restent historiques.

## État au premier lot P0

La vérification du lot P0 met à jour 10 fiches et 19 cellules, avec 8 critères fonctionnels fermés. Le registre complet conservait alors 6 520 critères ouverts, dont 645 P0, 5 761 P1 et 114 P2. [Suivi et preuves du lot](P0.md)

| Statut du contenu | Fiches | Signification |
| --- | ---: | --- |
| Défini | 848 | Élément décrit, non vérifié dans le jeu. |
| Prototype | 346 | Présent sous une forme simplifiée à reprendre. |
| Intégré | 0 | Présent dans le jeu avec chemin et dépendances vérifiés. |
| Validé | 191 | Intégré et contrôlé avec preuve de test. |

Un statut de contenu et un statut d’asset décrivent deux choses distinctes. Une image peut être au stade **Prototype** alors que le dialogue, la mission ou la conduite correspondante reste **Défini**. Les éventuelles fiches **Validé** attestent leurs critères fonctionnels documentés ; elles ne certifient pas la fidélité 1:1 de l’ensemble du jeu.

Les notes sont conservées dans leur ordre historique. Une ancienne phrase « critères restent à vérifier » peut donc précéder l’ajout « Lot Resolve », « Lot Advance », « Lot Continuation » ou « Lot Completion » : le statut courant et cette nouvelle évaluation se lisent ensemble. Les mentions de production en attente situent la copie locale avant compilation ; le [rapport final de livraison](qa/resolve-report.json) constitue la preuve distincte des parcours compilés. Aucun préfixe historique ni réserve de fidélité n’est effacé pour faciliter une validation.

| Niveau de canon | Fiches | Signification |
| --- | ---: | --- |
| Confirmé | 19 | Existence ou règle vérifiée dans la source indiquée. Cela ne valide pas un asset. |
| Référence à vérifier | 525 | Nom, rôle, apparence ou conditions à recouper avant production finale. |
| Adaptation | 841 | Règle, découpage ou livrable original de ce fan game. |

Le périmètre comprend **1 323 fiches ME1**, **33 fiches ME2**, **24 fiches ME3** et **5 systèmes transversaux**. Les 57 fiches d’extension du classeur principal restent séparées ; les nouveaux essais sont suivis dans les classeurs propres aux œuvres. Un élément canonique confirmé ne signifie pas que sa représentation graphique ou ses mécaniques sont fidèles.

## Couverture du prototype

Les preuves locales se trouvent dans [world-data.js](../src/world-data.js), [world.js](../src/world.js), [game-data.js](../src/game-data.js) et [combat.js](../src/combat.js).

| Domaine | Ce qui est représenté | Limite de couverture |
| --- | --- | --- |
| Exploration | 9 zones jouables : Normandy, Eden Prime, Citadelle, Thérum, Féros, Novéria, Virmire, Ilos et Citadelle assiégée ; six disposent d’un parcours étendu à cinq secteurs | 8 destinations distinctes ; la Citadelle revient sous deux états. Les 100 sous-zones et 91 liaisons du catalogue restent un plan à produire. |
| Personnages | 8 identités dans les données : Shepard, Ashley, Kaidan, Jenkins, Garrus, Tali, Wrex et Liara | Ce nombre inclut Shepard et Jenkins ; il ne désigne pas huit compagnons permanents. Poses et costumes définitifs non validés. |
| Dossier Shepard | Deux apparences, trois origines, trois profils psychologiques et atelier avec préréglages de visage, couleurs et équipement sauvegardés | Portrait de conception et cosmétiques partagés avec les sprites ; morphing facial 3D, réactions narratives complètes et costumes exacts restent à produire. |
| Combat | 21 rencontres de campagne et 5 rencontres annexes possibles, commandes ATB, distances et déplacements tactiques, réservations et ordres coordonnés ME1 | Adaptation de conception ; elle ne reproduit pas les combats originaux à l’identique. Les étapes narratives du catalogue sont distinctes de ces rencontres. |
| Codex | 20 entrées à découverte progressive avec recherche et 8 dossiers de reconnaissance ME1 (quatre coques, quatre faunes) | Les entrées dépendant de Liara, Féros, Virmire et Ilos sont conditionnées aux événements connus. Ne représente pas le codex complet de Mass Effect. |
| Boss | Saren, Bénézia, Thorien et Saren final : quatre familles de quatre poses fixes ; Bénézia reçoit trois vagues protectrices et le Thorien six nœuds avec renforts | Phases ATB partielles avec budget partagé et une victoire unique ; séquences originales, anatomie, directions et cycles complets restent à vérifier ou produire. |
| PNJ | PNJ historiques et Frontier conservés ; Fai Dan, Arcelia, Macha et Davin à Féros ; Pallin, Harkin, Barla Von et Chloé Michel à la Citadelle | Huit nouveaux corps fixes Horizon ; Jenkins et Joker conservent leurs usages antérieurs. Présence conditionnée à ME1 et aux événements. Quêtes et dialogues complets restent à réaliser. |
| Conversations | Vingt-cinq interlocuteurs et cinquante-quatre sujets définis, plus quatre graphes de campagne, deux recrutements à embranchements et des échanges contextuels : treize interlocuteurs au Normandy, quatre à Novéria, quatre à Féros et quatre à la Citadelle | Affichage conditionnel selon le recrutement, la survie et les événements. Textes français réécrits, sans doublage. Jenkins avant Eden Prime ; Novéria après la Citadelle. Dialogues complets et conformité mot à mot restent à produire ou à vérifier. |
| Assignations | 15 quêtes annexes : trois historiques et 12 opérations à la Citadelle et Féros, avec 46 étapes | Trois assignations historiques et douze opérations supplémentaires, dont les varrens de Davin. Quatre scans de veilleurs, dialogues réécrits, cartes adaptées, cinq combats possibles. Les variantes complètes, les intérieurs et les autres missions secondaires/DLC restent à produire. Les récompenses sont des réglages de l’adaptation. Les lignes d’étapes complètent les fiches de quêtes sans représenter des quêtes supplémentaires. |
| Équipement | 52 articles jouables : 20 armes, 16 armures, 12 modules et 4 outils, achat/vente, comparaison et neuf emplacements par personnage | Inventaire de 150 objets et 20 exemplaires par référence. Formations explicites, restrictions de morphologie, poids, niveau et bio/tech. Modules restitués au retrait de leur pièce. Prix, points et ports fixes adaptés ; l’arme et la tenue dessinées ne changent pas. Voir [complément et sources](research/loadout-extension-sources.md). |
| Chroniques | 28 œuvres, 48 segments documentés, 25 essais tactiques, 42 personnages sélectionnables et 107 équipements (79 armes, 25 armures, trois modules) | Sessions et sauvegardes séparées de ME1 ; essais, lectures et préparations limités à leur contexte. Statistiques ATB adaptées ; acquisitions, modèles, phases et campagnes complètes restent à produire. Voir [périmètre et utilisation](CHRONICLES.md). |
| Pouvoirs des Chroniques | 71 fiches reliées à 34 actions, avec désactivation des munitions et détonation du technoblindage ME3 en commandes auxiliaires ; 15 préparations de classe ou de compétences | Arbres et acquisition complets non simulés ; statistiques ATB de base conservées. Les familles canon et chargeur ME3 sont limitées aux fusils d’assaut conventionnels à clips ; les matériaux ultralégers demandent une mitraillette ME3 compatible. |
| Lectures documentaires | 16 parcours et 52 pages sourcées | Paraphrases factuelles avec navigation et découvertes persistantes. Aucun personnage de livre rendu jouable, niveau créé, dialogue intégral ou choix canonique inventé. |
| Véhicules | Mako pilotable à Thérum ; Mako décoratif à Ilos, Sovereign distant historique et quatre projections ME1 de reconnaissance ; quatre autres coques illustrées dans leurs dossiers Chroniques éligibles | Prototype de conduite, accélération, collisions et débarquement. Reprise à pied ; canon, mitrailleuse, physique originale, autres mondes et pilotage spatial restent à réaliser. |
| Animation | 32 images de marche des deux apparences de Shepard et 84 poses clés de combat ; quatre directions Mako et deux dessins assis Joker comptés séparément | Poses fixes Prototype : huit Shepard, vingt-huit compagnons, trente-deux ennemis et seize boss. Les corps fixes des PNJ, ennemis et animaux et les huit coques Horizon ne constituent pas de nouveaux cycles animés. Transitions, huit directions et variantes exactes restent à produire. |

### Atlas repères (sélection)

| Fichier | Contenu observable ou rôle de prototype | Statut |
| --- | --- | --- |
| [crew-atlas.png](../public/assets/crew-atlas.png) | 8 poses alliées ; portraits, combat et repli statique du terrain | Prototype |
| [enemy-atlas.png](../public/assets/enemy-atlas.png) | 8 silhouettes ennemies de prototype | Prototype |
| [boss-atlas.png](../public/assets/boss-atlas.png) | Quatre corps historiques de repli ; quatre familles dédiées fournissent désormais seize poses fixes | Prototype |
| [npc-atlas.png](../public/assets/npc-atlas.png) | 8 poses dont Shepard féminin et 7 PNJ ; 6 PNJ placés, Nihlus seulement avant Eden Prime | Prototype |
| [vehicle-atlas.png](../public/assets/vehicle-atlas.png) | 4 silhouettes de véhicules ou grande machine ; 2 placements décoratifs | Prototype |
| [props-atlas.png](../public/assets/props-atlas.png) | Objets illustrés de décor | Prototype |
| [shepard-walk-atlas.png](../public/assets/shepard-walk-atlas.png) | Shepard : 16 images / 4 directions ; cycle de marche à nettoyer, huit directions non validées | Prototype |
| [shepard-female-walk-atlas.png](../public/assets/shepard-female-walk-atlas.png) | Shepard femme : 16 frames de marche / quatre directions ; cycle à nettoyer | Prototype |
| [shepard-female-combat-atlas.png](../public/assets/shepard-female-combat-atlas.png) | Shepard femme : quatre poses clés aim, power, hit et down ; aucune transition dessinée | Prototype |

Le registre actuel contient **46 PNG**. Horizon ajoute cinq atlas et 29 dessins fixes : huit PNJ, cinq ennemis, huit animaux et huit coques. Les atlas Frontier conservent leurs sept corps PNJ, huit corps ennemis, seize poses de boss et quatre directions du Mako. La [liste complète des images et usages](ASSETS.md) distingue les 84 poses de combat des autres dessins et textures. La sélection ci-dessus présente les atlas historiques ; les familles dédiées actuelles sont détaillées dans cette liste.

Les images générées sont des propositions graphiques. Leur présence sur disque ne prouve ni l’exactitude du costume, ni une animation complète, ni un dialogue achevé. Les fiches de sprites renvoient au même atlas lorsqu’une seule pose sert à plusieurs usages.

## Catégories et comptes

Les compteurs du classeur utilisent les statuts des lignes. Les onglets Dashboard et Guide complètent les 26 catégories ci-dessous.

| Catégorie | Total | Défini | Prototype | Intégré | Validé | Périmètre |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| Personnages | 8 | 0 | 8 | 0 | 0 | Shepard, équipiers et identités jouables |
| PNJ | 66 | 38 | 25 | 0 | 3 | Personnages de rencontre et services |
| Espèces et factions | 36 | 28 | 8 | 0 | 0 | Espèces, organisations et règles culturelles |
| Mondes | 32 | 24 | 8 | 0 | 0 | Destinations et identité environnementale |
| Zones | 100 | 100 | 0 | 0 | 0 | Pièces, espaces extérieurs et points de passage |
| Liaisons | 91 | 91 | 0 | 0 | 0 | Continuité spatiale et conditions de passage |
| Décors | 35 | 31 | 4 | 0 | 0 | Architecture, matières et cadrages |
| Props | 54 | 52 | 2 | 0 | 0 | Objets de décor et interactions |
| Ennemis et boss | 39 | 17 | 22 | 0 | 0 | Bestiaire de ME1 et rencontres nommées |
| Missions | 63 | 14 | 33 | 0 | 16 | Étapes de l’intrigue principale |
| Secondaires et DLC | 108 | 47 | 58 | 0 | 3 | Missions annexes et extensions de ME1 |
| Choix et relations | 34 | 15 | 5 | 0 | 14 | Conséquences persistantes et relations |
| Dialogues | 36 | 8 | 5 | 0 | 23 | Situations de dialogue et conditions |
| Cinématiques | 26 | 26 | 0 | 0 | 0 | Séquences et mise en scène |
| Armes | 48 | 24 | 20 | 0 | 4 | Familles, modèles et comportements |
| Armures et équipement | 64 | 24 | 34 | 0 | 6 | Protections, modules et consommables |
| Pouvoirs | 30 | 13 | 17 | 0 | 0 | Capacités canoniques et traduction ATB |
| Movesets alliés | 50 | 50 | 0 | 0 | 0 | Actions et contraintes par équipier |
| Movesets ennemis | 75 | 72 | 3 | 0 | 0 | Télégraphes, actions et réponses tactiques |
| Animations | 63 | 40 | 23 | 0 | 0 | Bibliothèque d’animation pour sprites |
| Sprites | 85 | 21 | 64 | 0 | 0 | Livrables 2D, portraits et variantes |
| VFX | 26 | 26 | 0 | 0 | 0 | Effets visuels et lisibilité |
| Audio | 30 | 30 | 0 | 0 | 0 | Ambiances, effets et musique originale |
| Systèmes et UI | 65 | 0 | 3 | 0 | 62 | Interface et règles de jeu |
| QA | 64 | 8 | 2 | 0 | 54 | Critères de test et contrôles de fidélité |
| Trilogie | 57 | 49 | 2 | 0 | 6 | Extensions ME2 et ME3 séparées de ME1 |
| **Total** | **1 385** | **848** | **346** | **0** | **191** | |


## Lire une fiche

Chaque fiche possède un identifiant stable, une catégorie, un épisode, un périmètre, un niveau de canon, deux statuts, une priorité, une description et un critère d’acceptation. Les dépendances utilisent les identifiants des autres fiches.

| Champ | Usage |
| --- | --- |
| `status` | Avancement du contenu décrit. |
| `assetStatus` | Avancement de son illustration, son ou fichier de production. |
| `canonLevel` | Niveau de confirmation de l’information ou indication d’une adaptation. |
| `sourceId`, `sourceUrl`, `reference` | Référence et point à contrôler. Une URL seule n’atteste pas le détail d’une fiche. |
| `plannedPath` | Destination envisagée, qui peut ne pas encore exister. |
| `assetPath` | Preuve locale réellement présente ; selon la fiche, image ou fichier source du prototype. |
| `gameKey` | Clé actuelle dans les données ou le renderer, lorsqu’elle existe. |
| `acceptance` | Condition à satisfaire avant de déclarer le travail abouti. |
| `dependencies` | Prérequis par identifiants. |
| `priority` | P0 : fonctionnement/cohérence ; P1 : complétude ME1 ; P2 : extensions. |
| `notes` | Limites observées, placeholders et contrôles encore nécessaires. |

## Sources et limites de fidélité

La colonne de source donne une référence de travail. Les lignes marquées **Référence à vérifier** demandent encore une comparaison avec le jeu, son codex, des captures identifiées et la version exacte choisie. Certaines pages du guide constituent seulement un point de départ pour retrouver le détail. L’index communautaire est une source secondaire, signalée comme telle.

| Identifiant | Source | Usage et périmètre |
| --- | --- | --- |
| ME1-MANUAL | [Manuel officiel Mass Effect PC FR](https://eaassets-a.akamaihd.net/eahelp/manuals/mass-effect-manuals_PC_fr.pdf) | Manuel PC FR réellement consulté : familles, formations d’armures et ports/outils pp.20–24 ; existence et règles seulement, pas les chiffres de chaque modèle. Preuve docs/qa/equipment-primary-reference-report.json. |
| ME2-MANUAL | [Manuel officiel Mass Effect 2 PC FR](https://eaassets-a.akamaihd.net/eahelp/manuals/mass-effect-2-manuals_PC_fr.pdf) | Référence des extensions ME2 uniquement |
| EA-GAMEPLAY | [EA Gameplay Calibrations](https://www.ea.com/ea-play/news/gameplay-calibrations) | Article officiel réellement consulté : différences de visée, chauffe et spécialisations original/Legendary Edition, sans certification des valeurs des objets. |
| EA-VISUAL | [EA Visual Improvements](https://www.ea.com/ea-play/news/visual-improvements) | Atmosphères des lieux remasterisés |
| EA-COSPLAY | [EA guides cosplay](https://www.ea.com/games/mass-effect/community/cosplay-guides) | Silhouettes et costumes à classer par épisode |
| BIOWARE-SR1 | [BioWare Normandy SR-1](https://gear.bioware.com/products/mass-effect-normandy-sr-1-pin-set) | Identification du vaisseau ME1 |
| BIOWARE-SR2 | [BioWare Normandy SR-2 Cerberus](https://gear.bioware.com/en-eu/products/mass-effect-cerberus-normandy-sr-2-ship-replica-remaster) | Référence ME2 uniquement |
| PRIMA-PROLOGUE | [Guide officiel Prima, prologue](https://na.llnet.bioware.cdn.ea.com/u/f/eagames/bioware/masseffect/prima/prima_guide_me_pc.pdf) | Extrait officiel consulté de 23 pages : prologue/Normandy, chauffe p.64 et port/maîtrise p.65. Ne contient pas les tables de tous les objets. |
| PRIMA-FEROS | [Prima guide Feros](https://primagames.com/eguides/mass-effect-pc-eguide/walkthrough/spectre-assignments-noveria-and-feros/feros-assignments) | Missions secondaires de Feros |
| PRIMA-VIRMIRE | [Prima guide Virmire](https://primagames.com/eguides/mass-effect-pc-eguide/walkthrough/spectra-assignments-virmire-and-citadel-lockdown/virmire-assignments) | Choix et objectifs de Virmire |
| PRIMA-NORMANDY | [Prima retours au Normandy](https://primagames.com/eguides/mass-effect-pc-eguide/walkthrough/chapter-4-feros/the-normandy-revisited) | Relations du premier épisode |
| EA-TRILOGY | [EA Legendary Edition](https://www.ea.com/fr/games/mass-effect/mass-effect-legendary-edition) | Périmètre trilogie et continuité des choix |
| SQUAD-INDEX | [Index des équipiers à recouper](https://masseffect.fandom.com/wiki/Squad) | Index secondaire ; capture du jeu requise avant validation |
| PROJECT | Conception Relay Chronicles | Décisions du fan game ; aucune prétention de canon officiel |
| ME1-CITADEL-ASSIGNMENTS | [Assignations de la Citadelle — index secondaire à vérifier](https://masseffect.fandom.com/wiki/Assignments) | Pistes de comparaison pour Homecoming, Family Matter et The Fan. Pages non consultées depuis cet environnement ; contrôle du jeu et de son édition requis. |
| ME1-OP-CITADEL-CONSORT | [Citadelle : La Favorite](https://masseffect.fandom.com/wiki/Citadel%3A_Asari_Consort) | Source communautaire descriptive consultée pour les objectifs. Dialogues, coordonnées et récompenses ATB adaptés. |
| ME1-OP-CITADEL-XELTAN | [Citadelle : La plainte de Xeltan](https://masseffect.fandom.com/wiki/Citadel%3A_Xeltan's_Complaint) | Source communautaire descriptive consultée pour les objectifs. Dialogues, coordonnées et récompenses ATB adaptés. |
| ME1-OP-CITADEL-REPORTERS-REQUEST | [Citadelle : La demande de la journaliste](https://masseffect.fandom.com/wiki/Citadel%3A_Reporter's_Request) | Source communautaire descriptive consultée pour les objectifs. Dialogues, coordonnées et récompenses ATB adaptés. |
| ME1-OP-CITADEL-KEEPERS | [Citadelle : Scanner les veilleurs](https://masseffect.fandom.com/wiki/Citadel%3A_Scan_the_Keepers) | Source communautaire descriptive consultée pour les objectifs. Dialogues, coordonnées et récompenses ATB adaptés. |
| ME1-OP-CITADEL-SIGNAL-TRACKING | [Citadelle : Traque du signal](https://masseffect.fandom.com/wiki/Citadel%3A_Signal_Tracking) | Source communautaire descriptive consultée pour les objectifs. Dialogues, coordonnées et récompenses ATB adaptés. |
| ME1-OP-CITADEL-PRESIDIUM-PROPHET | [Citadelle : Le prédicateur du Présidium](https://masseffect.fandom.com/wiki/Citadel%3A_Presidium_Prophet) | Source communautaire descriptive consultée pour les objectifs. Dialogues, coordonnées et récompenses ATB adaptés. |
| ME1-OP-CITADEL-DOCTOR-MICHEL | [Citadelle : Le docteur Michel](https://masseffect.fandom.com/wiki/Citadel%3A_Doctor_Michel) | Source communautaire descriptive consultée pour les objectifs. Dialogues, coordonnées et récompenses ATB adaptés. |
| ME1-OP-FEROS-WATER | [Féros : Rétablir l’eau](https://masseffect.fandom.com/wiki/Feros%3A_Water_Restoration) | Source communautaire descriptive consultée pour les objectifs. Dialogues, coordonnées et récompenses ATB adaptés. |
| ME1-OP-FEROS-POWER | [Féros : Cellules énergétiques](https://masseffect.fandom.com/wiki/Feros%3A_Power_Cells) | Source communautaire descriptive consultée pour les objectifs. Dialogues, coordonnées et récompenses ATB adaptés. |
| ME1-OP-FEROS-GETH-TUNNELS | [Féros : Les geth dans les tunnels](https://masseffect.fandom.com/wiki/Feros%3A_Geth_in_the_Tunnels) | Source communautaire descriptive consultée pour les objectifs. Dialogues, coordonnées et récompenses ATB adaptés. |
| ME1-OP-FEROS-DATA-RECOVERY | [Féros : Récupération des données](https://masseffect.fandom.com/wiki/Feros%3A_Data_Recovery) | Source communautaire descriptive consultée pour les objectifs. Dialogues, coordonnées et récompenses ATB adaptés. |
| ME1-GEAR-PISTOLS | [ME1 — Pistols](https://masseffect.fandom.com/wiki/Pistols) | Source communautaire sur noms, fabricants et familles. Valeurs de combat et économie du prototype, sans équivalence statistique 1:1. |
| ME1-GEAR-ASSAULT-RIFLES | [ME1 — Assault Rifles](https://masseffect.fandom.com/wiki/Assault_Rifles) | Source communautaire sur noms, fabricants et familles. Valeurs de combat et économie du prototype, sans équivalence statistique 1:1. |
| ME1-GEAR-SHOTGUNS | [ME1 — Shotguns](https://masseffect.fandom.com/wiki/Shotguns) | Source communautaire sur noms, fabricants et familles. Valeurs de combat et économie du prototype, sans équivalence statistique 1:1. |
| ME1-GEAR-SNIPER-RIFLES | [ME1 — Sniper Rifles](https://masseffect.fandom.com/wiki/Sniper_Rifles) | Source communautaire sur noms, fabricants et familles. Valeurs de combat et économie du prototype, sans équivalence statistique 1:1. |
| ME1-GEAR-ONYX-ARMOR | [ME1 — Onyx Armor](https://masseffect.fandom.com/wiki/Onyx_Armor) | Source communautaire sur noms, fabricants et familles. Valeurs de combat et économie du prototype, sans équivalence statistique 1:1. |
| ME1-GEAR-PHOENIX-ARMOR | [ME1 — Phoenix Armor](https://masseffect.fandom.com/wiki/Phoenix_Armor) | Source communautaire sur noms, fabricants et familles. Valeurs de combat et économie du prototype, sans équivalence statistique 1:1. |
| ME1-GEAR-COLOSSUS-ARMOR | [ME1 — Colossus Armor](https://masseffect.fandom.com/wiki/Colossus_Armor) | Source communautaire sur noms, fabricants et familles. Valeurs de combat et économie du prototype, sans équivalence statistique 1:1. |
| ME1-GEAR-H-ARMOR | [ME1 — H Armor](https://masseffect.fandom.com/wiki/Predator_L/M/H_Armor) | Source communautaire sur noms, fabricants et familles. Valeurs de combat et économie du prototype, sans équivalence statistique 1:1. |
| ME1-GEAR-LIBERATOR-ARMOR | [ME1 — Liberator Armor](https://masseffect.fandom.com/wiki/Liberator_Armor) | Source communautaire sur noms, fabricants et familles. Valeurs de combat et économie du prototype, sans équivalence statistique 1:1. |
| ME1-GEAR-WEAPON-UPGRADES | [ME1 — Weapon Upgrades](https://masseffect.fandom.com/wiki/Weapon_Upgrades) | Source communautaire sur noms, fabricants et familles. Valeurs de combat et économie du prototype, sans équivalence statistique 1:1. |
| ME1-GEAR-AMMUNITION-UPGRADES | [ME1 — Ammunition Upgrades](https://masseffect.fandom.com/wiki/Ammunition_Upgrades) | Source communautaire sur noms, fabricants et familles. Valeurs de combat et économie du prototype, sans équivalence statistique 1:1. |
| ME1-GEAR-ARMOR-UPGRADES | [ME1 — Armor Upgrades](https://masseffect.fandom.com/wiki/Armor_Upgrades) | Source communautaire sur noms, fabricants et familles. Valeurs de combat et économie du prototype, sans équivalence statistique 1:1. |
| EA-LE-FEMSHEP | [EA — apparence féminine de Shepard dans Legendary Edition](https://news.ea.com/press-releases/press-releases-details/2021/Relive-the-Award-Winning-Space-Opera-in-Mass-Effect-Legendary-Edition-on-May-14/) | Source primaire du 2 février 2021, consultée le 23 octobre 2026. Confirme la disponibilité du modèle féminin par défaut dans les trois épisodes ; ne valide pas les PNG du projet. |
| ME1-MANUAL-X360-EN | [Mass Effect — manuel Xbox360 anglais officiel](https://eaassets-a.akamaihd.net/eahelp/manuals/mass-effect-manuals_Microsoft%20XBOX360_en_US.pdf) | Manuel réellement téléchargé HTTP 200 le 26/10/2026 : 16 pages, SHA-256 f09cbe3dae03b652299d63f6b4c9340b8d0a9bf4df8b92b83e9bd9545dbceb44. Normandy : page PDF 3, page imprimée 4 ; Mako : page PDF 13, pages imprimées 23–24. Identification et vue seulement ; aucune géométrie, statistique ou fidélité générée certifiée. Preuve : docs/qa/arsenal-visual-reference-report.json. Source distincte du manuel PC français ME1-MANUAL. |
| ME1-CUSTOMIZATION-MANUAL | [Mass Effect — manuel Xbox 360 officiel](https://eaassets-a.akamaihd.net/eahelp/manuals/mass-effect-manuals_Microsoft%20XBOX360_en_US.pdf) | Pages imprimées 5–7 et 18–19. Création de Shepard, armures complètes et améliorations spécialisées. |
| ME3-CUSTOMIZATION-MANUAL | [Mass Effect 3 — manuel PC officiel](https://eaassets-a.akamaihd.net/eahelp/manuals/mass-effect-3-manuals_PC.pdf) | Pages 12–13. Pièces d’armure, deux mods par arme, charge et recharge. Référence des différences entre opus. |
| MEA-CUSTOMIZATION-MANUAL | [Mass Effect Andromeda — manuel PC officiel](https://eaassets-a.akamaihd.net/eahelp/manuals/mass-effect-andromeda-pc-en.pdf) | Pages 6 et 15–18. Créateur, recherche, développement, augmentations et équipement. Référence future. |
| MEA-PATCH108 | [BioWare — Mass Effect Andromeda Patch 1.08](https://blog.bioware.com/2017/06/06/mass-effect-andromeda-patch-1-08-notes/) | Modification d’apparence à bord du Tempest. Ne décrit pas une fonctionnalité native de ME1. |

La production prend ME1 comme base. La continuité doit distinguer le Normandy SR-1 des vaisseaux ultérieurs, les armes à chauffe des systèmes de cartouches thermiques, et les talents de ME1 des pouvoirs introduits plus tard. Les guides cosplay et les visuels de la trilogie exigent un classement par épisode avant réutilisation. Les références original/Legendary Edition doivent également être identifiées avant une comparaison exacte.

Les dialogues, la topologie complète, les missions secondaires, les DLC, les choix persistants, les romances, les modèles d’armes, les movesets et les séquences cinématiques ne sont pas réputés complets par simple présence d’une fiche. La boucle ATB, le découpage condensé, les sprites et les décors interprétés sont des décisions d’adaptation.

## Mettre à jour le suivi

Le générateur initial reconstruit le classeur complet ; il ne doit pas écraser des décisions prises dans Excel. Le pipeline P0/P1 applique un plan explicite à 51 fiches et 124 cellules existantes. Aucun identifiant, critère d’acceptation, priorité, statut d’asset ou source n’est modifié ; 18 statuts passent de Défini à Prototype. Les styles restent identiques, avec 274 formules, 26 tableaux et 130 règles de validation ou de mise en forme conditionnelle conservés.

Les [sources du pipeline](../scripts/priority-update-workbook.mjs), la [vérification indépendante](../scripts/priority-verify-workbook.py) et la [publication conditionnée aux preuves](../scripts/priority-finalize-tracking.mjs) décrivent ce lot précis. Les 73 panneaux ont été réellement ouverts et revus par six agents. Le pipeline Horizon reste historique ; ces plans ciblés ne sont pas des générateurs génériques pour les prochains lots.

Le runtime `@oai/artifact-tool`, indiqué par `CODEX_PRIMARY_RUNTIME_NODE_MODULES`, sert à importer, calculer et rendre les panneaux de revue. La sonde de changement de statut est restaurée en mémoire et n’est jamais exportée. Microsoft Excel n’a pas été lancé.

Les modifications effectuées directement dans Excel recalculent son tableau de bord, mais ne sont pas automatiquement réimportées dans le JSON. Reporter ces décisions dans le catalogue avant une prochaine mise à jour ciblée.

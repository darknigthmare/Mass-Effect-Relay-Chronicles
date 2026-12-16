# Armax — récupération des fiches de conception historiques

Sources figées PR14 7507ab68f00c9dd939f90bc055a54168d7203a18. Les données de conception ne sont pas des capacités moteur. Vérification des chemins par inventaire Git, sans lecture des pixels.

## Lot04 — combattants

| ID | Nom | Rôle | Versus | Boss | Soutien | Normaux | Spéciaux | Chemin attendu | Présence exacte |
|---|---|---|---|---|---|---:|---:|---|---|
| armax-saren-me1 | Saren Arterius | Rival majeur / boss normalisable | true | true | false | 6 | 3 | public/assets/armax/lot04/saren-me1-idle.png | Non retrouvé au chemin attendu |
| armax-benezia-me1 | Matriarche Bénézia | Boss narratif ; option Versus à normaliser | false | true | false | 6 | 3 | public/assets/armax/lot04/benezia-me1-idle.png | Non retrouvé au chemin attendu |
| armax-nihlus-me1 | Nihlus Kryik | Duelliste tactique | true | false | false | 6 | 3 | public/assets/armax/lot04/nihlus-me1-idle.png | Non retrouvé au chemin attendu |
| armax-kirrahe-me1 | Kirrahe | Spécialiste de terrain du GSI | true | false | false | 6 | 3 | public/assets/armax/lot04/kirrahe-me1-idle.png | Non retrouvé au chemin attendu |
| armax-anderson-me1 | David Anderson | Combattant fondamental | true | false | false | 6 | 3 | public/assets/armax/lot04/anderson-me1-idle.png | Présent |
| armax-morinth-me2 | Morinth | Duelliste biotique | true | false | false | 6 | 3 | public/assets/armax/lot04/morinth-me2-idle.png | Présent |
| armax-nyreen-me3 | Nyreen Kandros | Combattante de protection | true | false | false | 6 | 3 | public/assets/armax/lot04/nyreen-me3-idle.png | Non retrouvé au chemin attendu |
| armax-kai-leng-me3 | Kai Leng | Assassin mobile | true | false | false | 6 | 3 | public/assets/armax/lot04/kai-leng-me3-idle.png | Non retrouvé au chemin attendu |
| armax-tela-vasir-me2 | Tela Vasir | Vanguard de simulation | true | false | false | 6 | 3 | public/assets/armax/lot04/tela-vasir-me2-idle.png | Présent |
| armax-balak-me1 | Balak | Adversaire de contrôle | true | false | false | 6 | 3 | public/assets/armax/lot04/balak-me1-idle.png | Non retrouvé au chemin attendu |
| armax-randall-ezno-infiltrator | Randall Ezno | Agent en rupture avec Cerberus | true | false | false | 6 | 3 | public/assets/armax/lot04/randall-ezno-infiltrator-idle.png | Présent |
| armax-eve-me3 | Urdnot Bakara / Eve | Soutien narratif et personnage de débriefing | false | false | true | 0 | 0 | public/assets/armax/lot04/eve-me3-idle.png | Non retrouvé au chemin attendu |
| armax-shadow-broker-me2 | Courtier de l’Ombre — yahg | Boss de grand gabarit | false | true | false | 6 | 3 | public/assets/armax/lot04/shadow-broker-me2-idle.png | Présent |
| armax-archon-andromeda | L’Archonte | Boss de commandement et de réseau | false | true | false | 6 | 3 | public/assets/armax/lot04/archon-andromeda-idle.png | Présent |

## Continuation 19 novembre

| ID | Sujet | État | Sélection historique | Fichier | Présence exacte |
|---|---|---|---|---|---|
| ME2-VS-GRUNT-GUARD-01 | Grunt | Garde | prototype_retenu | public/assets/combat-2d/continuation-20261119/grunt-me2-guard.png | Présent |
| ME2-VS-GRUNT-CHARGE-01 | Grunt | Percée physique — pose de contact | prototype_retenu | public/assets/combat-2d/continuation-20261119/grunt-me2-charge-contact.png | Présent |
| ME2-VS-GRUNT-HIT-01 | Grunt | Réaction à un impact | prototype_retenu | public/assets/combat-2d/continuation-20261119/grunt-me2-hit-recoil.png | Présent |
| ME2-VS-GRUNT-VICTORY-01 | Grunt | Victoire — maintien | prototype_retenu | public/assets/combat-2d/continuation-20261119/grunt-me2-victory.png | Présent |
| ME2-VS-LEGION-DRONE-IDLE-01 | Drone de Legion | Attente — noyau holographique cyan | prototype_retenu | public/assets/combat-2d/continuation-20261119/legion-me2-drone-idle.png | Présent |
| ME2-VS-LEGION-DRONE-FX-01 | Décharge du drone de Legion | Effet de décharge séparé | prototype_retenu | public/assets/combat-2d/continuation-20261119/legion-me2-drone-discharge-fx.png | Présent |
| ME1-VS-PORT-HANSHAN-REF-01 | Port Hanshan | Composition de référence aplatie | prototype_retenu | public/assets/combat-2d/continuation-20261119/port-hanshan-composition.png | Présent |
| ME1-VS-PORT-HANSHAN-FAR-01 | Port Hanshan | Extérieur lointain | prototype_retenu | public/assets/combat-2d/continuation-20261119/port-hanshan-exterior.png | Présent |
| ME1-VS-PORT-HANSHAN-ROOM-01 | Port Hanshan | Architecture intérieure et sol | prototype_retenu | public/assets/combat-2d/continuation-20261119/port-hanshan-interior.png | Présent |
| ME1-VS-PORT-HANSHAN-NEAR-01 | Port Hanshan | Bordure de premier plan | prototype_retenu | public/assets/combat-2d/continuation-20261119/port-hanshan-foreground.png | Présent |
| ME2-VS-GRUNT-GUARD-HISTORY-01 | Grunt — premier essai conservé | Garde v1 — non retenue | historique_non_retenu | docs/combat-2d/history/grunt-me2-guard-v1.png | Non retrouvé |

## Bilan

14 fiches de conception, 78 normaux et 39 spéciaux décrits, 6 chemins attendus retrouvés exactement. 11 fiches historiques de continuation. Les chemins alternatifs et versions de revue ne sont pas promus automatiquement. Les dossiers documentaires lot05 demandés ne sont pas accessibles au chemin docs/armax/lot05 (404). Conserver les règles de sélection, notamment Eve soutien et boss hors tournoi. Aucun statut ni code modifié.

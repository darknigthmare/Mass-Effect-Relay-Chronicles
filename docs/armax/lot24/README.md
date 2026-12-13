# Lot 24 — Duel local, arènes et défis de Nacre

Le 14 décembre 2026, sur la branche `feat/armax-nacre-repertoire` à partir du [lot 23](../lot23/README.md) au commit `51871a85576abdc8ed43b64c6d27a7268c1bf375`. Les fiches de référence sont la [bible des combattants](../../../DLC/LesDettesDeNacre/NACRE_ROSTER_BIBLE.md) et la [bible du monde](../../../DLC/LesDettesDeNacre/NACRE_WORLD_BIBLE.md).

## Jouer à deux

Dans le titre ou la pause, choisir **Armax · duel 2D → Mode → Duel local · J1 contre J2**. Les deux joueurs choisissent librement parmi les dix combattants, y compris le même personnage. Les vingt arènes sont disponibles avec les règles Classique et Répertoire Nacre. Il faut remporter deux manches. Le duel local ne crée aucune sauvegarde.

| Action | J1 | J2 | Manette standard |
|---|---|---|---|
| Se déplacer | ZQSD ou WASD | Flèches | Croix ou stick gauche |
| Sauter | Haut ou Espace | Flèche haut | Haut |
| Garder | Maj gauche ou arrière | Maj droite ou arrière | LB ou arrière |
| Frappes légère, moyenne, lourde | J, K, L | 1, 2, 3 | X, Y, B |
| Spécial commun ou premier spécial | U | 4 | A |
| Spéciaux 2, 3, 4 du Répertoire | P, G, H | 5, 6, 7 | RT + X, Y, B |
| Super, 100 de jauge | I | 8 | LT |
| Prise ou déprojection | O ou J + K | 9 ou 1 + 2 | RB ou X + Y |
| Pause | Échap | Échap | Start |

J2 peut utiliser la rangée du haut, sans Maj, ou le pavé numérique. Un appui bref conserve la direction au moment de la frappe, même si la touche est relâchée entre deux images. Certaines combinaisons simultanées dépendent des limites matérielles du clavier.

Une seule manette commande J2. Avec deux manettes activées avant le duel, la première dans l’ordre du navigateur commande J1 et la seconde J2. Une déconnexion en combat déclenche la pause. La manette restante conserve son côté. La sélection et la pause donnent accès aux guides de J1 et J2.

[Écran de sélection](qa/local-selection.png) · [Pause sur mobile](qa/local-pause-mobile.png) · [Guide de J2](qa/local-guide-mobile.png)

Les enchaînements du guide sont rejoués à l’ouverture sur une copie isolée du duel, à portée de prise. Le calcul additionne les dégâts de protection et de vie et affiche le coût de jauge. Les 59 exemples répartis sur les deux règles et les dix fiches ont été vérifiés des deux côtés contre les dix cibles, soit 1 180 rejeux. Une parade ou une commande tardive peut interrompre un enchaînement.

## Deux défis à trois phases

Choisir **Défi de boss** puis **Halek Orr** ou **Iven Marr**. Les changements de phase suivent les seuils de 66 % et 33 % des points de vie. Chaque annonce est suivie d’une fenêtre de récupération. Les nombres du tableau sont des pas de simulation à 60 Hz.

| Boss et phase | Annonce | Récupération | Réponse possible |
|---|---:|---:|---|
| Halek · Contrôle croisé | 48 | 30 | Quitter le secteur numéroté ou détruire la balise câblée avec Bas + J. La croix signale un leurre. |
| Halek · Nouvelle expertise | 42 | 36 | Suivre le branchement alterné. Toucher la sonde à hauteur de poitrine, au contact ou à distance, puis attaquer Halek. |
| Halek · Facture finale | 54 | 48 | Éviter les secteurs 1, 2 et 3 dans l’ordre, puis profiter de l’éjection de la cartouche. |
| Iven · Circuit fermé | 42 | 36 | Sortir de la zone bleue avant l’impact. Le sol refroidi divise par deux la vitesse de marche pendant 90 pas au maximum. Sauter permet de s’en dégager. |
| Iven · Dérivation | 54 | 42 | Interrompre le prélèvement. Les soupapes 1 et 2 alternent. Une recharge aboutie prépare une nouvelle capsule avec son propre avertissement. |
| Iven · Rupture de charge | 30 | 54 | Garder ou éviter le jet annoncé à courte portée, puis profiter de la surchauffe et du retrait d’Iven. |

Détruire un module de Halek consomme le contact du coup et annule la décharge sans ajouter de dégâts au boss ou de jauge au joueur. Le câble, la sonde, les trois secteurs, les soupapes et les éjections ont des signaux sonores synthétisés sur le canal d’effets du jeu. Les indices essentiels restent visibles avec le son coupé ou les mouvements réduits. La pause et la sortie arrêtent les sons du duel.

![La sonde de Halek devant le secteur actif](qa/halek-probe.png)

![Sol refroidi, jauges de chaleur et de pression](qa/iven-frost.png)

## Suivi des créations

Le [complément du catalogue](production-catalog-delta.json) et le [classeur à cinq feuilles](Armax_Nacre_Lot24.xlsx) détaillent les 31 raccordements. Les 110 fiches originales sont désormais utilisées par le prototype, avec les mêmes PNG que les lots précédents. Il y a 281 fiches illustrées sur 326. Les 45 autres appartiennent au périmètre historique.

- Chaque arène reçoit son accessoire avec une ombre de contact. Le cadrage orthographique conserve les limites de jeu. Le fond, la lumière, l’accessoire, le reflet et les éléments de premier plan suivent le centre du combat avec les cinq coefficients de la bible. La réduction des mouvements immobilise ces plans.
- Les 19 familles visuelles de combat sont chargées selon les profils et les règles. Les projections, les impacts et les zones utilisent les données de la simulation. La vingtième famille illustre la confirmation d’une décision de route, sans nouvelle récompense.
- Les accessoires restent décoratifs. Les 100 couches peintes, les 98 pièces mobiles, les animations corporelles et plusieurs mécaniques de boss restent à produire, dont le répartiteur indépendant d’Iven. Les supers restent condensées. Le jeu en équipe et le réseau restent ouverts. Aucune fiche ne reçoit de certification artistique 1:1.

## Reproduire les contrôles

Avec les dépendances du dépôt, Pillow et openpyxl, depuis la racine du projet, lancer les commandes suivantes. Le contrôle du classeur ne réécrit aucun fichier. Omettre `--check` pour le régénérer.

```sh
python scripts/armax-build-runtime.py
python scripts/build-armax-lot24.py --check
npm test
npm run build
npm run preview -- --host 127.0.0.1 --port 4188
```

Dans un second terminal, définir `PLAYWRIGHT_EXECUTABLE_PATH` si le navigateur est ailleurs que dans `/usr/bin/chromium`.

```sh
export GAME_URL=http://127.0.0.1:4188/ ARMAX_QA_DIR=test-results/lot24-release
node scripts/armax-browser.mjs
node scripts/armax-repertoire-browser.mjs
```

Les [résultats et empreintes](qa/verification.json) concernent Node 24.19.0, Linux, Chrome for Testing 156 avec rendu logiciel et la version web compilée. Le test de conclusion utilise une sauvegarde de test achevée. Les phases avancées ont également été atteintes au clavier avec Tavin Rhex en règles classiques, via des pressions successives sur U, en laissant les boss exécuter leurs annonces à chaque seuil. Le test de manette simule l’API Gamepad. Les dimensions mobiles sont celles de fenêtres du navigateur. Aucun essai sur téléphone, manette physique, Windows ou Excel natif.

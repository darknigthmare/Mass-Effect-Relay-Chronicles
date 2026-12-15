# Lot 33 · Du briefing à la reprise de fin de campagne

Le 15 décembre 2026, une nouvelle partie a franchi les deux trajets en Mako et le siège de la Citadelle. L’équipe a terminé **8 chapitres** et remporté **24 combats ATB** en 395 actions. Le [rapport de campagne](qa/campagne.json) distingue les 21 combats du parcours principal des 3 rencontres de l’enquête à la Citadelle. Aucune exception JavaScript non interceptée ni réponse HTTP de statut supérieur ou égal à 400 n’a été relevée.

## Traversée du col de Novéria

Après avoir obtenu le laissez-passer, le joueur démarre le Mako, maintient ↑ et Maj et garde le guidage actif. Le [départ du port](qa/parcours-noveria.png) montre les obstacles, le Pic 15 comme destination et 96 m de visibilité. Au premier impact, le bouclier tombe de 100 à 35 % et la coque de 100 à 90 %. Sur [la Corniche dans le blizzard](qa/parcours-blizzard.png), la portée affichée se réduit à 22 m et le bouclier commence à se recharger.

À l’abri du col, Échap suspend la conduite. Le test avance l’horloge de 900 ms et vérifie que les valeurs restent stables. Il quitte le véhicule, revient à l’exploration puis relance le trajet. Le Mako repart à **150 m**, avec la Corniche enregistrée, la coque à 90 % et le bouclier à 100 %. Après la Galerie, il atteint le Pic 15 à **312 m**. Le premier combat de Novéria commence alors.

## Poursuite sur Ilos

Le script maintient l’accélération et le guidage, puis utilise → avant la première bifurcation et ← avant la seconde. La [vue des Jardins bas](qa/parcours-ilos.png) montre la voie sélectionnée à droite, sur le panneau et sur le tableau de bord. Le joueur rejoint ensuite le Passage haut à gauche. Le contrôle vérifie la position réelle du véhicule dans chaque embranchement, ainsi que l’ordre des deux choix enregistrés. Le Mako atteint **336 m** avec 60 % de coque. Les étapes de Vigil et du Conduit figurent encore dans la sauvegarde rechargée en fin de partie.

## Siège de la Citadelle

Les trois ordres sont donnés avant le premier combat du chapitre. Le [panorama après le deuxième ordre](qa/parcours-citadelle.png) montre le trajet orbital, les deux choix encore disponibles et leurs effets annoncés. Le scénario relève les compteurs à chaque étape et compare les ordres à la sauvegarde automatique.

| Ordre donné | Évacués sur 190 | Intégrité du quai | Temps de trajet |
| --- | ---: | ---: | ---: |
| Situation initiale | 0 | 74 % | 00:00 |
| Escorter les navettes | 78 | 56 % | 00:50 |
| Longer l’anneau | 120 | 46 % | 01:28 |
| Recueillir les blessés | 186 | 21 % | 02:23 |

Le choix du sort du Conseil intervient après le combat final. La reprise depuis l’écran titre conserve les résultats des trois épreuves, les chapitres terminés, l’état de fin et les quatre décisions de ce parcours. L’équipe a libéré la reine, sauvé Ashley, préservé les colons et sauvé le Conseil.

## Reproduire la vérification

Exécution sur la base Git `b91f4b044ee067667d3505f8e1efba38694a47e0` avec les modifications du lot 33. Node 24.19.0, Chromium 154.0.8037.57, rendu logiciel SwiftShader, classe Soldat, difficulté normale et ATB en mode attente. Les captures des routes mesurent 800 × 600 px et celle du siège 1 280 × 800 px. Aucune des quatre vues ne déborde horizontalement.

Lancer Vite depuis le dépôt, avec les dépendances installées.

```sh
RELAY_QA=1 npm run dev -- --host 127.0.0.1 --port 4333 --strictPort
```

Dans un autre terminal, lancer le [parcours Playwright](../../scripts/campaign-browser.mjs) avec un exécutable Chromium disponible.

```sh
GAME_URL=http://127.0.0.1:4333/ PLAYWRIGHT_EXECUTABLE_PATH=/usr/bin/chromium npm run test:campaign
```

Le rapport provient de `test-results/campaign-report.json`. Son tableau `checks` relie chaque épreuve à son identifiant de quête. Le tableau `captures` donne le nom, les dimensions et l’empreinte SHA-256 de chaque fichier `test-results/parcours-*.png` copié avec le rapport.

Le mode de développement accélère l’horloge, place le groupe aux points d’intérêt et lance les rencontres. Les [contrôles des trois épreuves](../../scripts/lot33-campaign-browser.mjs) utilisent les commandes du jeu. Ils vérifient notamment que le groupe, l’expérience, les crédits, l’inventaire, le médigel et les décisions du chapitre restent inchangés avant le combat. Le [pilote ATB](../../scripts/helpers/campaign-battle.mjs) utilise les actions disponibles et fait avancer la simulation par pas de 0,5 seconde. Les durées de combat sont des temps simulés.

Les quatre images proviennent du même parcours complet. Les vues du Mako précèdent un dernier réglage de transparence du véhicule. Après ce réglage, un contrôle ciblé à partir de sauvegardes de test a rejoué les deux trajets et le siège jusqu’au déclenchement de leurs combats respectifs.

Ce parcours couvre une suite de décisions avec aide à la conduite. Les variantes de trajet et du siège, la conduite entièrement manuelle, la manette, les performances en temps réel et la version distribuée restent hors de cet essai. Les images illustrent les scènes jouées. La comparaison artistique avec les références demande un examen distinct.

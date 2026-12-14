# Lot 31 · Une campagne ATB complète

Le 14 décembre 2026, une nouvelle partie a atteint la fin des **huit chapitres**. L’équipe a remporté **24 combats**, dont les trois de l’enquête à la Citadelle. Le [rapport du parcours](qa/campagne.json) distingue ces trois rencontres des 21 combats du suivi historique. La reprise depuis l’écran titre a conservé les huit chapitres, l’état de fin et les quatre décisions principales. Aucune erreur JavaScript ni réponse HTTP de statut 400 ou supérieur n’a été relevée.

## Trajet vérifié

- Du Normandy à Eden Prime, le script suit le briefing, consulte Nihlus, passe par les quais et vérifie séparément la neutralisation des quatre charges.
- À la Citadelle, il remporte les combats de la clinique, de Fist et de l’embuscade, puis prend le commandement. Il vérifie la dépense de 180 crédits pour le fusil et la sélection de Garrus et Wrex.
- Sur Novéria, il obtient le laissez-passer, rétablit MIRA et enquête au poste des laboratoires. Il affronte Bénézia puis libère la reine. Il termine ensuite Thérum.
- Sur Virmire, il choisit Kaidan pour le détachement, rejoint Ashley et quitte la zone par la côte. Avant la reprise, le script vérifie que Kaidan figure parmi les pertes et ne fait plus partie du groupe.
- Sur Féros, il traite les seize colons au gaz, puis épargne Shiala. Il franchit le blocus, consulte Vigil sur Ilos et emprunte le Conduit. À la Citadelle, il remporte le combat final puis sauve le Conseil.

## Reproduire le contrôle

Base `9654988221ea3ad84741be609d9a521a209fed38` avec les modifications du lot 31. Essai sous Node 24.19.0 et Chromium 154.0.8037.57, en 800 × 600, rendu logiciel SwiftShader, classe Soldat, difficulté normale et ATB en mode attente.

Démarrer Vite dans un premier terminal.

```sh
RELAY_QA=1 npm run dev -- --port 4331
```

Lancer le [scénario Playwright](../../scripts/campaign-browser.mjs) dans un second terminal.

```sh
GAME_URL=http://127.0.0.1:4331/ PLAYWRIGHT_EXECUTABLE_PATH=/usr/bin/chromium node scripts/campaign-browser.mjs
```

Le rapport de cette exécution est copié depuis `test-results/campaign-report.json`. Les champs `seconds` indiquent le temps simulé par le moteur, arrondi par combat. Les 395 actions enregistrées proviennent de rencontres jouées avec le [pilote ATB](../../scripts/helpers/campaign-battle.mjs), qui utilise les actions disponibles et avance la simulation par pas de 0,5 seconde.

Le mode de développement permet d’accélérer l’horloge, de voyager entre les zones, de se placer aux points d’intérêt et d’engager les combats. Le script utilise les commandes des dialogues et des menus. Il ne modifie ni les statistiques ni les décisions enregistrées. Ce parcours unique ne mesure ni les déplacements manuels ni la performance en temps réel. Les autres branches, la nomination politique facultative et la version de production ne sont pas couvertes par cet essai.

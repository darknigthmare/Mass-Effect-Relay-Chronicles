# Périmètre et reproduction du lot 36

Le lot démarre à `a6bcfd6fed58811fb2900d8cdbc4aa92d2f1f2cc` sur `feat/armax-nacre-repertoire`. Les [statistiques du lot 35](../lot35/statistiques.json) et [du lot 36](statistiques.json) portent sur les mêmes 6 711 identifiants. Le [rapport intégré](qa/verification.json) relie les mesures aux révisions et aux empreintes des fichiers.

## Lecture des chiffres

- Huit choix et deux objectifs de X57 remplissent leur critère dans la campagne ME1 condensée. Les [preuves du principal](../qa/lot36-principal.json) associent chaque changement aux sources, tests, observations et réserves.
- Les 27 catalogues complémentaires, les 27 classeurs correspondants et leurs statuts sont inchangés. Le rapport, le manifeste et l’archive ont été actualisés pour les nouvelles empreintes des fichiers communs du jeu.
- Un domaine correspond à une catégorie dans un catalogue. Le registre affiche les 102 domaines ayant au moins un critère validé. Sur les 725 domaines du dépôt, 67 sont entièrement validés. Les onglets de Simulation, des Chroniques, d’Armax et des ressources graphiques conservent leurs unités propres.
- Le taux global compte les critères validés. Il ne chiffre ni le temps de développement restant ni la ressemblance avec le jeu d’origine. Les variations de tenue, d’échelle et de silhouette requièrent une comparaison avec les scènes correspondantes.

## Vérification des sources et des classeurs

Depuis la racine du dépôt avec Node 24, les dépendances du projet, Python et le runtime des classeurs. Le répertoire de vérification du principal doit être neuf. La révision de départ doit être disponible dans l’historique Git.

```sh
npm test
node scripts/lot36-main-workbook.mjs --output /tmp/relay-revue-lot36 --check
python3 scripts/verify-universe-workbooks.py --no-write-report
python3 scripts/package-universe-workbooks.py --check
npm run build:universe -- --check
npm run progress -- --check
npm run progress:workbook -- --check
npm run audit:fidelity -- --include-universe --output test-results/lot36-final/audit.json
npm run build
```

Les 2 185 tests natifs incluent 67 tests des six parcours du lot. Deux générations du principal produisent les mêmes fichiers et les mêmes 25 vues de contrôle. La sonde de compteur modifie en mémoire une fiche des missions secondaires, observe le total passer de 294 à 293, puis vérifie le retour à 294. Les 274 formules restent inchangées. Le contrôle des classeurs a été effectué sans lancer Microsoft Excel.

## Parcours Chromium

Démarrez Vite avec `npm run dev -- --host 127.0.0.1 --port 4337 --strictPort`. Dans un second terminal, exécutez les parcours avec les sorties par défaut sous `test-results`.

```sh
export PLAYWRIGHT_EXECUTABLE_PATH=/usr/bin/chromium
export GAME_URL=http://127.0.0.1:4337/
node scripts/lot36-apparence-browser.mjs
node scripts/lot36-profil-browser.mjs
node scripts/lot36-tali-browser.mjs
node scripts/lot36-wrex-browser.mjs
node scripts/lot36-saren-browser.mjs
node scripts/lot36-asteroide-browser.mjs
node scripts/campaign-browser.mjs
```

Les essais ciblés utilisent des parties préparées pour les embranchements. La comparaison des textures et plusieurs essais de combat activent les commandes internes de développement. Les parcours du profil et de X57 passent par les menus publics. Les 41 captures sont réparties entre [l’apparence](qa/apparence.json), [le profil](qa/profil.json), [Tali](qa/tali.json), [Wrex](qa/wrex.json), [Saren](qa/saren.json) et [X57](qa/asteroide.json).

Le [parcours de campagne](qa/campagne.json) utilise la difficulté normale, la classe Soldat et le mode Attente. Il accélère le temps, positionne le groupe aux repères et utilise le moteur ATB pour résoudre les rencontres. Le premier essai s’est arrêté au camp en cherchant la réplique historique de trêve. Le scénario corrigé suit la restitution de l’armure et vérifie l’accord de Wrex au camp puis à la fin. Seul le script de parcours a changé entre la compilation `feee1e9` et la reprise `acda2be`.

La seconde partie atteint la fin des huit chapitres avec **21 victoires principales et trois victoires d’enquête**. La reprise depuis le titre conserve les huit étapes, la fin et les quatre décisions majeures du parcours. La reine rachni est libre, Ashley est sauvée, la colonie de Féros survit et le Conseil est secouru.

## Version compilée

Après la compilation, démarrez `npm run preview -- --host 127.0.0.1 --port 4236 --strictPort`. Dans le terminal des tests, exécutez les commandes suivantes.

```sh
export GAME_URL=http://127.0.0.1:4236/
LOT36_OUTPUT=test-results/lot36-final node scripts/lot36-apparence-browser.mjs --production
LOT36_ASTEROIDE_DIR=test-results/lot36-final/x57 node scripts/lot36-asteroide-browser.mjs
LOT36_PROFIL_DIR=test-results/lot36-final/profiles node scripts/lot36-profil-browser.mjs
PROGRESS_QA_DIR=test-results/lot36-final node scripts/lot28-progress-browser.mjs
```

Les 461 fichiers du build servis en HTTP ont été comparés par SHA-256. Les 18 scripts JavaScript sont dépourvus de l’interface interne de test. Les deux présentations de Shepard, les trois profils, les quatre dénouements de X57 et les sept vues du registre ont été contrôlés. Les quatorze captures des profils et de X57 sont identiques à celles du serveur de développement. Vite signale des fichiers de plus de 500 ko après minification.

Les essais utilisent Chromium 154 sous Linux avec rendu logiciel. Les petits écrans sont émulés. Windows, le tactile sur appareil physique et la navigation complète à la manette restent à contrôler.

# Mesure et reproduction du lot 35

Base Git `b596a85c75dbb6629991523ddfb743116dac66d5` sur `feat/armax-nacre-repertoire`. Les [données du lot 34](../lot34/statistiques.json) et [celles du lot 35](statistiques.json) ont le même périmètre de 6 711 lignes et 28 catalogues. Chaque ligne compte une fois selon son catalogue d’origine. Le taux rapporte les lignes au statut **Validé** au total des lignes. Les 48 changements figurent dans l’onglet **Évolutions** du [classeur](Progression_Relay_Chronicles.xlsx).

## Comment lire les résultats

- La campagne ME1 est condensée. Les [quinze critères du principal](../qa/lot35-principal.json) portent sur les personnages, les poses de combat et les choix. Les contrôles combinent des sauvegardes préparées par les transactions du jeu, des tests natifs et des parcours Chromium. Le rapport associe chaque critère à son texte, ses sources et ses captures.
- Les [33 critères des contenus coupés](../qa/lot35-coupes.json) concernent la consultation, l’attribution des sources et les limites affichées. Les 31 dossiers et les 31 contrôles associés ont été parcourus en jeu. Les sources inaccessibles, les pistes non confirmées et les propositions de l’équipe restent signalées.
- Les onglets consacrés à la Simulation, aux Chroniques, à Armax, à Nacre et aux ressources graphiques utilisent leurs propres unités. Additionner ces onglets au registre compterait certains éléments plusieurs fois. Le classement des domaines croise catalogue et catégorie.
- L’édition de référence, l’échelle des sprites, les costumes et les détails du visage demandent une revue visuelle séparée. Le [rapport intégré](qa/verification.json) contrôle notamment que les statuts des ressources, les identifiants et les critères d’acceptation sont restés identiques.

## Vérifications natives et exports

Depuis la racine avec Node 24, les dépendances du projet, le runtime des classeurs et les outils Python du dépôt. Le répertoire de contrôle du principal doit être neuf. Les deux options `--check` des revues contrôlent les pièces enregistrées.

```sh
npm test
node scripts/lot35-main-workbook.mjs --output /tmp/relay-revue-lot35 --check
node scripts/lot35-coupes-review.mjs --check
python3 scripts/verify-universe-workbooks.py --no-write-report
python3 scripts/package-universe-workbooks.py --check
npm run build:universe -- --check
npm run progress -- --check
npm run progress:workbook -- --check
npm run audit:fidelity -- --include-universe --output test-results/lot35-final/audit.json
npm run build
```

L’option `--no-write-report` conserve le rapport horodaté des classeurs complémentaires. Les contrôles d’archives comparent aussi les empreintes binaires des 27 fichiers. Le [manuel du dépôt](../GAMEDEV_GUIDANCE.md) indique les prérequis de génération.

## Parcours dans le jeu

Démarrer le serveur de développement dans un terminal.

```sh
npm run dev -- --host 127.0.0.1 --port 4335 --strictPort
```

Dans un autre terminal, utiliser Chromium et des sorties distinctes des captures publiées. Les scénarios de combat utilisent des commandes de test réservées au développement. Le parcours de [Jenkins](jenkins.md) a employé un second serveur isolé pour la prise de vues.

```sh
export PLAYWRIGHT_EXECUTABLE_PATH=/usr/bin/chromium
export GAME_URL=http://127.0.0.1:4335/
node scripts/lot35-shepard-browser.mjs
node scripts/lot35-jenkins-browser.mjs
LOT35_KAIDAN_DIR=test-results/lot35-kaidan node scripts/lot35-kaidan-browser.mjs
LOT35_LIENS_DIR=test-results/lot35-liens node scripts/lot35-liens-browser.mjs
node scripts/lot35-decisions-browser.mjs
node scripts/lot35-coupes-browser.mjs
```

Après la compilation, lancer le serveur local de production.

```sh
npm run preview -- --host 127.0.0.1 --port 4235 --strictPort
```

Dans un autre terminal, contrôler l’import public, le dossier, la relecture, le retour au commando, le bilan des deux survivants et le registre.

```sh
export GAME_URL=http://127.0.0.1:4235/
LOT35_OUTPUT=test-results/lot35-final node scripts/lot35-shepard-browser.mjs --production
PROGRESS_QA_DIR=test-results/lot35-final node scripts/lot28-progress-browser.mjs
```

Les essais utilisent Chromium sous Linux avec rendu logiciel. Les vues étroites et les gestes tactiles sont émulés. Les performances sur appareil physique, les commandes manette et l’exécutable Windows n’ont pas été mesurés dans ce lot.

## Campagne de contrôle

Sur la révision de code `98bfd35`, le [scénario de campagne](../../scripts/campaign-browser.mjs) a parcouru les huit chapitres en difficulté normale, en classe Soldat et en mode Attente. L’interface et les accès de développement servent à rejoindre les étapes, accélérer le temps et donner des ordres ATB. Le script conserve les statistiques de la partie et valide les rencontres avec les transactions du jeu.

```sh
GAME_URL=http://127.0.0.1:4335/ PLAYWRIGHT_EXECUTABLE_PATH=/usr/bin/chromium node scripts/campaign-browser.mjs
```

Le [rapport de campagne](qa/campagne.json) compte 21 victoires principales et trois combats d’enquête. Après la fin et le rechargement, la reine rachni reste libre, Ashley a survécu à Virmire, les colons ont été protégés et le Conseil secouru. Les résultats couvrent ce parcours et les [quatre variantes ciblées](decisions.md).

[Novéria](qa/parcours-noveria.png) · [Tempête](qa/parcours-blizzard.png) · [Ilos](qa/parcours-ilos.png) · [Citadelle](qa/parcours-citadelle.png)

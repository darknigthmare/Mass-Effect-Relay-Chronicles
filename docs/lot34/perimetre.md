# Mesure et reproduction du lot 34

Le [bilan](avancement.md) compte les fiches du catalogue principal et des 27 compléments. La validation d’une fiche dépend de son critère d’acceptation. Une quête, une rencontre, une validation documentaire et une ressource graphique ont le même poids dans cette somme. Le pourcentage ne mesure ni les heures de travail ni l’exactitude visuelle. Les contenus jouables en attente d’une revue complète restent ouverts.

Les chiffres du [lot 33](../lot33/avancement.md) servent de point de comparaison. Les 21 changements de statut apparaissent dans l’onglet **Évolutions** du [classeur](Progression_Relay_Chronicles.xlsx). Le [registre du jeu](qa/registre.png) affiche la même ventilation depuis le titre ou la pause. Les éléments de progression de la partie sont dans **Journal → Progression**.

## Quels essais couvrent les rencontres

- Le [contrôle natif](../../scripts/lot34-encounters.mjs) utilise le moteur de combat et le terrain Three.js sans soumettre d’image au processeur graphique. Il suit les ordres et les dégâts ennemis, les conditions de victoire et de défaite, la restauration de la partie et le refus d’une seconde récompense.
- Le [parcours de développement](rencontres.md) utilise une sauvegarde préparée pour chaque confrontation. Les [données de départ](../../tests/helpers/lot34-encounters.js) passent par le décodeur de sauvegardes. Les chapitres antérieurs utilisent la compatibilité historique. Les trajets, les dialogues et les conditions locales sont préparés avant le contact. Le pilote de développement avance le temps de combat et donne des ordres à travers le moteur.
- Le [contrôle de production](../../scripts/lot34-production-browser.mjs) vérifie le deuxième contact d’Eden Prime en mode Attente. L’import et les commandes passent par l’interface publique. Le script pilote l’horloge de Chromium et vérifie la pause, l’engagement au toucher, les commandes sur quatre formats, la [fin de l’affrontement](qa/fin-contact.png), le versement des gains puis la sauvegarde rechargée. Les premiers essais du script ont permis de corriger le sélecteur du bouton Reprendre et d’attendre une jauge pleine selon la vitesse de l’équipier au lieu d’un délai constant.
- Les contrôles utilisent Linux et Chromium avec rendu logiciel. Les tailles d’écran et le toucher sont émulés. Ces essais ne mesurent pas les performances d’un téléphone et ne couvrent ni une manette physique ni une partie Windows.

Le [rapport des 21 critères](../qa/lot34-principal.json) associe chaque identifiant à sa description, à son critère, à ses observations et aux empreintes des fichiers. Les 21 fiches restent des adaptations de la campagne condensée. Les visuels fournis sont conservés, y compris les dessins communs à plusieurs postures. Les poses, les costumes, le rapport de tailles et les éditions reliées ont des contrôles distincts.

## Reproduire les contrôles

Depuis la racine avec les dépendances du projet, Node 24 et les outils Python du dépôt. Le contrôle du classeur exige un nouveau répertoire temporaire et rejoue les quatre suites ciblées.

```sh
npm test
node scripts/lot34-main-workbook.mjs --output /tmp/relay-controle-lot34 --check
python3 scripts/package-universe-workbooks.py --check
npm run build:universe -- --check
npm run progress -- --check
npm run progress:workbook -- --check
npm run audit:fidelity -- --include-universe --output test-results/lot34-release/audit.json
npm run build
npm run dev -- --host 127.0.0.1 --port 4334 --strictPort
```

Depuis un deuxième terminal, utiliser le serveur de développement pour la matrice de 21 affrontements. L’écriture des captures reste sous `test-results`. Selon l’installation, définir `PLAYWRIGHT_EXECUTABLE_PATH` avec le chemin de Chromium.

```sh
GAME_URL=http://127.0.0.1:4334/ LOT34_QA_DIR=test-results/lot34-browser node scripts/lot34-encounters-browser.mjs
npm run preview -- --host 127.0.0.1 --port 4234 --strictPort
```

Puis, dans un autre terminal, vérifier le jeu compilé et le registre.

```sh
export GAME_URL=http://127.0.0.1:4234/
LOT34_OUTPUT=test-results/lot34-release node scripts/lot34-production-browser.mjs
PROGRESS_QA_DIR=test-results/lot34-release node scripts/lot28-progress-browser.mjs
```

Le [rapport intégré](qa/verification.json) distingue la compilation, les fichiers servis, les deux parcours de production et les contrôles des déclarations.

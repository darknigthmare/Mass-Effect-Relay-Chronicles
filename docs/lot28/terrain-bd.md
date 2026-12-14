# Chroniques BD · Rondes et protection du support

Dans **Chroniques → Lecture → Interventions de terrain**, cinq exercices proposent chacun deux itinéraires avec une ronde. Les quatre autres interventions conservent leurs contrôles et leurs trajets. Les cartes, équipes, lieux de contrôle, accessoires et règles de déplacement sont des adaptations originales de Relay Chronicles.

## Essayer une interruption

1. Choisir **Homeworlds**, période `hom-2-tali`, puis **#2 — protéger la découverte**. Prendre la diversion technique.
2. Vérifier PT-02, rejoindre l’établi, préparer le leurre puis l’employer à l’émetteur. La fiche indique le passage libre pendant un tour et le leurre utilisé.
3. Choisir **Relever le cycle**. Cette observation prend le dernier tour disponible. La ronde occupe maintenant le contrôle du scellé. Le secteur de la ronde est entouré sur la carte. La croix signale les tours occupés dans le relevé. Au clavier, le focus passe alors sur **Attendre** pour éviter un départ involontaire.
4. Essayer de rejoindre le contrôle malgré l’avertissement. Le binôme se replie à l’établi. On peut exporter la chronique, quitter la liste puis rouvrir l’intervention. Le scellé est toujours avec la porteuse et le leurre reste dépensé.
5. Choisir **Revérifier PT-02 et repartir**. Rejoindre l’émetteur, puis le contrôle. Confirmer le scellé, atteindre le transit et classer le bilan.

Pour essayer une autre réponse, arrimer PT-02 avant le franchissement. L’arrimage coûte un tour. En cas d’interruption, la vérification se fait sur place. On peut aussi attendre le passage libre ou demander au partenaire un signal. Ce signal sert au déplacement suivant, même si le joueur revient en arrière.

## Périmètre des fiches

| Œuvre et période | Fiches rattachées | Effet jouable |
| --- | --- | --- |
| Homeworlds · `hom-2-tali` | `HOM-SC-TALI-TRACE-MAIN`, `HOM-SC-TALI-TRACE-CHOICE` | Détour par une travée supplémentaire ou préparation et consommation d’un unique leurre. Protection de PT-02 et second contrôle au transit. |
| Homeworlds · `hom-2-tali` | `HOM-SC-TALI-CITADEL-MAIN`, `HOM-SC-TALI-CITADEL-CHOICE` | Relance du service ou contact indirect. La porteuse conserve PT-02. Le canal R-02 est confirmé avant le départ. |
| Foundation · `fou-1` | `FOU-SC-01-CHOICE` | Observer le passage de la ronde ou suivre les marques M-01. L’observatrice et l’aide de galerie sortent ensemble. Les actions restent limitées à l’observation et au déplacement. |
| Foundation · `fou-10` | `FOU-SC-10-MAIN`, `FOU-SC-10-CHOICE` | Placement au balcon ou préparation de l’outil local. La veille de la seule interface concernée peut être coupée. Le partenaire rejoint l’alcôve. ER-10 reste sur place. |
| Redemption · `red` | `RED-SC-ACCESS-CHOICE` | Après le visa de couverture, trois tours permettent de passer. La panne attire la patrouille et laisse un tour après le contrôle d’identité sur le trajet direct. Les deux contrôles demeurent obligatoires. |

Les deux routes de chaque paire se rejoignent au bilan prévu. Les personnes des œuvres, les faits documentaires, les recrutements, les décès et les raccords aux jeux ne changent pas. La confirmation de la source exacte d’un épisode reste indépendante de ces exercices.

## Reprise et isolation

La ronde avance par actions engagées. L’attente, le relevé et l’arrimage prennent chacun un tour. Les déplacements et contrôles d’approche font progresser la ronde. À la traversée, le secteur occupé et le signal éventuel déterminent si l’équipe passe. La consultation du journal, la lecture facultative, la fermeture de la liste et le temps hors jeu ne consomment aucun tour.

Le moteur conserve l’état temporaire dans `comicFields[id].watch`, version 1, limité à la chronique de l’œuvre et de la période. Les deux exercices de Homeworlds sont indépendants. PT-02 est identifié comme objectif de mission dans chacun. Il ne rejoint aucun inventaire et ne peut pas être vendu. Le repli, le retour à l’établi et le rechargement ne renouvellent aucune ressource utilisée. Rejouer démarre un essai sans récompense transférable.

Une ancienne intervention en cours à cinq champs reçoit sa configuration à la reprise, selon la méthode et les contrôles déjà effectués. Une valeur présente et incohérente est refusée. Classer le bilan retire les effets temporaires et conserve le format historique à cinq champs. Lire ou passer le bilan garde la même conclusion.

## Vérification

Le point de départ est `9d5346303b2ca2e29c4f8e740e6b0ab85a431ad7`. Les 95 tests Node ciblés sont passés, dont 21 contrôles de terrain. Ils couvrent les 18 trajets existants et le graphe des dix trajets à ronde. Le parcours exhaustif de ces dix graphes a atteint 2 877 états et 6 114 transitions. Chaque état offre une commande active pour le focus après affichage. Depuis chaque état, une suite d’actions permet le classement avec ou sans relevé selon ce que le joueur a déjà fait.

```sh
node --test --test-concurrency=1 tests/comic-*.test.js tests/chronicles.test.js tests/continuity*.test.js
node node_modules/vite/bin/vite.js build --outDir /tmp/comic-lot28-ui
python3 -m http.server 4208 --directory /tmp/comic-lot28-ui --bind 127.0.0.1
```

Dans un autre terminal, lancer le contrôle Chromium du build servi.

```sh
GAME_URL=http://127.0.0.1:4208/ COMIC_FIELD_QA_DIR=/tmp/comic-lot28-qa-final \
  PLAYWRIGHT_EXECUTABLE_PATH=/usr/bin/chromium node scripts/comic-field-watch-browser.mjs
```

Pour limiter le test au parcours clavier, ajouter la variable `COMIC_FIELD_FOCUS_ONLY=1`. Le rapport porte alors le nom `comic-field-focus.json`.

Le script complet écrit `comic-field-watch.json` et les captures `comic-field-*.png` dans le répertoire indiqué. Il passe par les contrôles publics. Il compare les exports et les sauvegardes sur trois interruptions. La diversion est suivie d’un rechargement complet de la page. La relance du service et la préparation de l’interface reprennent par la liste. Le script vérifie aussi qu’une sauvegarde ME2 distincte reste inchangée et qu’aucune campagne ME1 n’est créée.

Le [rapport des essais en production](qa/interventions/comic-field-watch.json) couvre le port 4208 (`index-Dvy3nTWq.js`). Chromium 154.0.8037.57 a réussi les 12 contrôles du script. Ils couvrent les dix itinéraires, un parcours complet au clavier et la convergence avec isolation des sauvegardes. Le rapport contient neuf captures, sept à 1 280 × 900 et deux à 390 × 844. Les actions tactiles ont été simulées par Chromium. Les reprises ne modifient ni la composition du groupe ni les contrôles acquis. La vérification ignore les requêtes de l’icône d’onglet manquante sur certains serveurs locaux. Les essais antérieurs limités à 60 secondes avaient dépassé ce délai au chargement du titre en parallèle d’autres tests. Le script final laisse 180 secondes et utilise une seule session navigateur.

## Limites

La fenêtre est mesurée en tours. Il n’y a pas de chronomètre en temps réel. Les rondes suivent les secteurs de la carte, sans combat ni poursuite 3D. Le lot ne réalise aucune nouvelle cinématique, voix, musique, illustration ou animation des personnages. Il ne confirme ni la fidélité artistique 1:1 ni les références éditoriales à vérifier. Les statuts des catalogues ne sont pas modifiés par ces contrôles.

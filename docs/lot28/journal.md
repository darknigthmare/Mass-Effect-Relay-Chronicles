# Lot 28 — Progression de la partie ME1

Depuis le jeu, ouvrir le **Journal** avec **J** et choisir **Progression**. Le bilan montre le temps de jeu, le taux de quêtes terminées, l’objectif suivi et les pistes de la zone actuelle. Déplier **Quêtes terminées** pour retrouver les dossiers déjà conclus et **Zones visitées** pour repérer un ravitaillement oublié.

**Suivre** utilise le suivi existant des opérations ou de la campagne. **Repérer** ferme le journal et indique un point local, par exemple l’infirmerie du Normandy. Ce repère temporaire remplace l’objectif suivi. Le suivi d’une opération ou d’un jalon est enregistré par les commandes habituelles. Un repère local seul ne survit pas au rechargement.

## Calcul

Le pourcentage affiché correspond au nombre de quêtes terminées divisé par le nombre de quêtes du parcours, arrondi à l’entier inférieur. Au départ, les trois origines donnent chacune **24 quêtes possibles**. Le dénominateur reste stable quand un choix ferme une piste.

| Compteur | Source de la partie |
| --- | --- |
| 8 missions | Chapitres validés dans `completed`. Un combat, une réparation, la fin d’un compte à rebours ou un jalon ne termine pas à lui seul un chapitre. |
| 16 assignations | 3 dossiers historiques, 12 opérations et 1 dossier correspondant à l’origine de ce personnage. Une remise de rapport requise doit avoir eu lieu. Les branches exclusives d’une même quête comptent une fois. |
| 46 étapes | Progression interne des opérations. Un combat annexe en attente ne valide pas son étape. |
| 9 zones | Normandy inclus. La Citadelle et sa carte finale sont deux zones distinctes. La zone courante, les visites, les chapitres conclus, les rencontres et les collectes enregistrées attestent le passage du commando. |
| 21 rencontres | Identifiants uniques des rencontres principales sécurisées dans `cleared`. |
| 8 ravitaillements | Sept caches des cartes de combat et l’infirmerie du Normandy. Le marchand de la Citadelle ne distribue aucun ravitaillement unique. |
| Découvertes | Fiches effectivement accessibles via le codex, sujets distincts abordés et échanges de terrain consignés dans `story.heard`. Ces compteurs évoluent avec le parcours, sans total théorique imposé aux origines, classes et choix. |

Une assignation indisponible reste inachevée. La disponibilité des opérations et du dossier d’origine suit les contrôles du jeu, y compris les blocages temporaires. Pour le dossier de Conrad, chaque retour exige qu’une nouvelle enquête ait été terminée. Le bilan repère aussi une ouverture trop tardive, même si une conversation est encore possible. Il ne modifie aucun dialogue. Seuls les lieux visités et les dossiers déjà ouverts, suivis ou conclus sont détaillés. Les nouvelles pistes locales montrent les contacts déjà disponibles sur la carte, sans exposer les dénouements.

## Raccordement et limites

- Base examinée à `9d53463`. Le modèle [mission-progress-journal.js](../../src/mission-progress-journal.js) lit une copie validée par `decodeSave` et refuse les états étrangers ou incohérents. [Le rendu](../../src/mission-progress-journal-ui.js) et [la feuille de style](../../src/mission-progress-journal.css) se limitent au journal. Les données dérivées ne sont ni enregistrées ni mises en cache. Les migrations habituelles des sauvegardes restent en place.
- Ce taux décrit les quêtes de la campagne jouable. Il ne mesure ni le développement du projet ni le pourcentage de terrain parcouru. Aucun historique exhaustif de passage par secteur n’est enregistré. Les aides facultatives au sein d’un chapitre, les variantes de dialogue, les exercices de simulation et les Chroniques restent séparés.
- Identifiants principaux du catalogue **SYS-journal-de-mission**, **QA-quete-et-journal**. Sources liées **SYS-codex**, **SYS-carte-locale**, **SYS-sauvegarde-locale**, **DIA-banter-en-exploration**. Les sous-objectifs **QST-desamorcage-du-spatioport**, **QST-remise-en-marche-mira** et **QST-course-au-conduit** n’ajoutent aucune quête au total.
- Dossiers historiques **SIDE-citadelle-retour-a-la-maison**, **SIDE-citadelle-affaire-familiale**, **SIDE-citadelle-le-fan**. Origines **SIDE-citadelle-ancien-du-service**, **SIDE-citadelle-vieille-connaissance**, **SIDE-citadelle-souvenirs-de-mindoir**. Les douze autres dossiers viennent de [OPERATIONS](../../src/operation-data.js), dont **SIDE-feros-varrens**. Aucun statut de production ou d’asset n’est modifié.

## Vérifications ciblées

```sh
node --test tests/mission-progress-journal.test.js tests/advance-progression.test.js tests/mission-progress.test.js tests/operations.test.js tests/assignments.test.js tests/resolve-origins.test.js
node tests/mission-progress-journal-browser.mjs
```

Les **88 tests ciblés** passent, dont 7 tests du bilan. Le parcours 24/24 utilise les transitions natives, dont les validations de victoire et les remises de rapport. Il emprunte aussi les appels historiques de fin de chapitre lorsque les sous-objectifs sont inactifs. Ce contrôle ne constitue pas un parcours intégral au clavier.

Le [parcours Chromium](../../tests/mission-progress-journal-browser.mjs) utilise deux parties de test créées par les transitions de campagne et lues depuis la sauvegarde automatique dans un profil isolé. Il peut démarrer Vite ou utiliser `GAME_URL`. `JOURNAL_QA_DIR` choisit le répertoire des captures. `PLAYWRIGHT_EXECUTABLE_PATH` permet de choisir Chromium.

Le parcours Vite a vérifié le suivi du briefing, le repère de l’infirmerie, le suivi de La Favorite après rechargement, l’arrêt du suivi, l’ouverture des détails au toucher simulé, l’historique et le codex. Sept captures ont été contrôlées en 1280 × 820, 390 × 844, 320 × 568 et 667 × 320, dont deux avec texte agrandi. Un contrôle complémentaire en 320 × 568 vérifie le maintien du compteur sur une ligne après ajustement de sa césure. La compilation Vite en mémoire inclut le journal et ne contient pas le point d’entrée de test. Ces essais restent limités à Chromium, sans validation sur téléphone physique ou à la manette.

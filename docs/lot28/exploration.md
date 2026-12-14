# Lot 28 — La route minière de Thérum

Sur le plateau de débarquement, rejoindre le panneau **P · Véhicule** et appuyer sur **E**. Les touches de déplacement, le pavé tactile et le stick pilotent le véhicule. **Maj** accélère. Un clic sur un sol accessible trace un trajet et un anneau indique le point d’arrêt. Reprendre les commandes à la main annule le trajet.

La chaussée balisée offre la meilleure adhérence. Le basalte freine les roues, particulièrement hors piste dans le défilé volcanique. Les huit évents bordés de roche bloquent les déplacements à pied et en véhicule. Les panneaux **Lave** et le contour des bassins restent visibles lorsque les mouvements d’ambiance sont désactivés.

## Trois passages

| Poste | Secteur | Rencontre de campagne |
| --- | --- | --- |
| 01 | Raffinerie | `therum:encounter-1` |
| 02 | Ruines | `therum:encounter-2` |
| 03 | Fouille | `therum:boss` |

Chaque poste contrôle la route minière et une voie à l’ouest. Tant que le panneau orange affiche **À pied**, cliquer sur le terrain au-delà du seuil conduit à une aire d’arrêt. Pour choisir l’accès ouest, viser le passage de cette voie. Descendre avec **E**, franchir le portillon entre les faisceaux et rejoindre le repère de rencontre. Une fois le secteur sécurisé, les deux passages du poste affichent **Ouvert** en vert. Le véhicule peut reprendre la route dans les deux sens. Le dernier objectif se rejoint à pied.

Les portes lisent les identifiants des rencontres dans `cleared`. La reprise restaure le commando à pied près de sa dernière position valide et replace le véhicule au parking. Un point ancien tombé dans un obstacle utilise la correction de position du monde. Aucun état de conduite, gain supplémentaire ni nouveau champ de sauvegarde n’a été ajouté.

## Périmètre du catalogue

| Fiche | Travail effectué et limite |
| --- | --- |
| `QST-atterrissage-therum` · P0 | Les seuils existants ont désormais des portes visibles, des portillons et des aires d’arrêt. L’ouverture suit la progression et la reprise du chapitre. La mission conserve sa géographie condensée. |
| `WRL-therum` · P1 | La conduite, les bifurcations, les obstacles et le transfert à pied relient les cinq secteurs existants. L’intérieur de la mine reste à réaliser. |
| `SCN-therum-roche-volcanique`, `PRP-panneau-lave`, `VFX-lave-therum` · P1 | Bassins, roches, panneaux et convection créés en géométrie et matériaux Three.js. La limite infranchissable reste fixe, indépendamment des effets et du HUD. La lave ne retire aucun point de vie. |

`SYS-mako` avait déjà le statut **Validé** pour son critère d’échelle et de caméra. Les quatre vues du véhicule proviennent du dépôt. La conduite reste une adaptation sur un plan, sans simulation des suspensions, des roues ni du saut. Le lot ne change ni les autres planètes, ni les campagnes des Chroniques, ni les statuts du catalogue. Les tracés et les réglages n’ont pas fait l’objet d’une comparaison 1:1.

## Reproduire les contrôles

Base `9d5346303b2ca2e29c4f8e740e6b0ab85a431ad7`, branche `feat/armax-nacre-repertoire`. Les règles se trouvent dans [frontier-vehicles.js](../../src/frontier-vehicles.js) et [therum-route.js](../../src/therum-route.js). Les objets sont construits par [therum-road-scene.js](../../src/therum-road-scene.js), appelé depuis [frontier-scene.js](../../src/frontier-scene.js). [WorldView](../../src/world.js) relie navigation, collisions, carte et progression.

```sh
node --test tests/therum-route.test.js tests/frontier-levels.test.js tests/frontier-vehicles.test.js tests/frontier-ui.test.js tests/vehicle-exercise.test.js
npm run dev -- --host 127.0.0.1 --port 4416 --strictPort
```

Laisser Vite actif et lancer le contrôle du rendu dans un second terminal.

```sh
GAME_URL=http://127.0.0.1:4416/ PLAYWRIGHT_EXECUTABLE_PATH=/usr/bin/chromium node tests/therum-route-browser.mjs
```

Le [test natif](../../tests/therum-route.test.js) utilise les fonctions de campagne pour valider les rencontres, refuser une seconde récompense et relire la sauvegarde. Le [scénario Chromium](../../tests/therum-route-browser.mjs) monte une vue WebGL isolée et produit six captures et un rapport dans `test-results/therum-route/` ou le dossier choisi par `THERUM_OUTPUT`. Les commandes clavier et souris passent par le navigateur. Les longs trajets utilisent le calcul de chemin du jeu. Les rencontres sont signalées à la vue par `setCleared`. Ce scénario ne joue pas les combats ATB, les dialogues, la campagne intégrale ou la version Windows.

## Résultat observé

Les **31 tests ciblés** sont passés sur Node 24.19.0, dont les quatre nouveaux tests de la route. Sur Linux, Chromium 154.0.8037.57 avec Playwright 1.64.1 et SwiftShader a atteint les trois aires d’arrêt à moins de 0,02 unité du point prévu. Le commando a pu descendre, atteindre chaque repère à pied puis remonter dans le véhicule. Au rechargement de la zone, les trois accès étaient ouverts et le commando à pied. Le passage à Eden Prime a retiré les contrôles de Thérum. Le rapport ne relève aucune erreur de console ou de chargement.

Les six captures relues couvrent le parking, les deux premiers postes, la réouverture du premier et le défilé en 1 100 × 720, puis le troisième poste en 390 × 844. La vue portrait utilise une fenêtre étroite sur ordinateur. Les commandes tactiles sur téléphone restent à vérifier.

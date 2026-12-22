# Lot 31 · Échelle des personnages

**Le profil gauche de Shepard retrouve la même hauteur que la marche de face.** Le bas des pieds se trouve maintenant à 0,050 unité au-dessus du repère du personnage dans les 32 images de marche des deux apparences. Le contrôle technique passe. La fiche `QA-rapport-de-tailles` reste au stade **Prototype**.

## Défaut et correction

Le cadrage masculin réservait entre 24 et 27 lignes transparentes sous les pieds en profil gauche, contre deux à quatre en vue de face. Le moteur donnait la même hauteur au rectangle complet dans les deux vues. À la première image du profil gauche, la silhouette tombait à 2,563 unités et les pieds remontaient à 0,292 unité, avant même l’oscillation de la marche.

Le moteur applique maintenant une échelle uniforme par image. Les 304 lignes visibles sur les 313 du premier cadre de face donnent la hauteur de référence, soit 2,768 unités pour une hauteur nominale de 2,85. Le pivot descend jusqu’au dernier pixel visible. Les poses de marche masculines incluent déjà le mouvement du pas, ce qui permet de retirer l’oscillation supplémentaire. Les découpes, la cadence et les textures restent inchangées. Les autres formats d’atlas gardent leur calcul de proportions habituel.

Garrus et Wrex conservent leur oscillation de marche. Au repos, leurs images de 384 × 512 retrouvent leurs proportions et compensent respectivement six et deux lignes transparentes sous les pieds.

## Mesures dans le jeu

[Rapport de mesure](qa/visuels.json) · [Sources et points relevés](qa/references-echelle.json)

Le contrôle Chromium charge le moteur WebGL de développement sur une page privée de Playwright. À Novéria, il parcourt les quatre directions de chaque apparence et les quatre images de chaque direction. Il relève les pixels dont l’alpha atteint 51 sur 255, le découpage actif et les dimensions du rectangle affiché. La mesure s’effectue sur chaque texture avant projection, même quand les équipiers se recouvrent à l’écran. L’oscillation d’attente est désactivée. Le groupe et la rencontre sont imposés pour ce contrôle.

| Personnage | Terrain au repos | Combat en visée | Écart de hauteur |
| --- | ---: | ---: | ---: |
| Shepard, profil gauche masculin | 2,768 | 2,791 | +0,8 % |
| Garrus | 2,805 | 2,765 | −1,5 % |
| Wrex | 3,225 | 3,149 | −2,3 % |
| Destructeur geth | — | 3,153 | — |

Le rapport entre l’échelle horizontale et verticale vaut 1 dans chaque mesure. Les quatre silhouettes et les caisses sont présentes sur la vue de combat. Le [contrôle des caisses et des autres poses](../lot30/visuels.md) appartient au lot précédent. La campagne complète, les déplacements sur console et les performances ne sont pas évalués ici.

## Comparaison aux références

Les deux archives officielles EA ont été accessibles le 14 décembre 2026. La page 2 de chaque guide présente une silhouette de face entre les deux profils. Les planches [Garrus Vakarian](https://media.contentapi.ea.com/content/dam/eacom/mass-effect-legendary-edition/cosplay-guides/mele-cosplayguide-garrusvakarian-final-pdf.zip) et [Urdnot Wrex](https://media.contentapi.ea.com/content/dam/eacom/mass-effect-legendary-edition/cosplay-guides/mele-cosplayguide-urdnotwrex-final-pdf.zip) de Legendary Edition cadrent chaque personnage indépendamment.

Sur chaque planche ramenée à 560 × 315 pixels, les bornes du sujet central sont relevées à la main, à quelques pixels près. Pour l’atlas, on relève le premier et le dernier pixel visible sur les mêmes fractions de la hauteur du corps. Les valeurs ci-dessous divisent la largeur de la silhouette à chaque ligne par sa propre hauteur. Le fichier de sources conserve les coordonnées et empreintes.

| Distance depuis le sommet | Garrus, guide EA | Garrus, terrain | Wrex, guide EA | Wrex, terrain |
| --- | ---: | ---: | ---: | ---: |
| 20 % | ≈ 0,33 | 0,38 | ≈ 0,34 | 0,47 |
| 25 % | ≈ 0,34 | 0,37 | ≈ 0,37 | 0,53 |
| 30 % | ≈ 0,36 | 0,36 | ≈ 0,43 | 0,56 |

La différence de carrure se retrouve dans le jeu. L’écart reste marqué pour Wrex, notamment au quart de la hauteur. L’angle et la position des bras changent le contour. Comprimer horizontalement le personnage pour le faire coïncider avec une seule vue déformerait aussi le reste du corps.

Le [manuel Xbox 360 ME1](https://eaassets-a.akamaihd.net/eahelp/manuals/mass-effect-manuals_Microsoft%20XBOX360_en_US.pdf), page PDF 6, montre un personnage humain de dos en pied sur le terrain. Le contrôle a également porté sur les douze vignettes de [Mass Effect sur Steam](https://store.steampowered.com/app/17460/Mass_Effect/) et les dix de [Legendary Edition](https://store.steampowered.com/app/1328670/). Deux vues du premier jeu précisent les limites de la comparaison.

- La [conversation avec Nihlus](https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/17460/0000006623.600x338.jpg?t=1777395273) montre les deux interlocuteurs à des profondeurs différentes et coupe leurs jambes.
- Le [Destructeur près de la rampe](https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/17460/0000006629.600x338.jpg?t=1777395273) est visible en pied au voisinage de piliers. Le personnage humain au premier plan est partiellement hors cadre. Les piliers ne donnent aucune dimension de référence pour les caisses de Novéria.

Ces images permettent de comparer les silhouettes et leur rapport visuel au sol. Il manque une référence à échelle commune pour confirmer les rapports de taille entre les espèces et le décor. Les mesures du jeu ne sont donc pas converties en mètres. Les comparaisons de costumes restent ouvertes. Aucune image externe n’a été ajoutée au dépôt.

## Reproduction

Base `9654988` avec les changements du lot. Les 44 tests ciblés et le build Vite passent.

```sh
node --test tests/lot31-echelle.test.js tests/shepard-combat-world.test.js tests/commander-world.test.js tests/continuation-world.test.js tests/lot30-visuels.test.js tests/companion-combat-world.test.js tests/world-sprite-alpha.test.js tests/world-camera.test.js
./node_modules/.bin/vite build --outDir /tmp/relay-visuels31/build
RELAY_QA=1 ./node_modules/.bin/vite --host 127.0.0.1 --port 4362 --strictPort
```

Dans un second terminal, lancer le contrôle. Les captures restent locales, leurs empreintes figurent dans le rapport.

```sh
SCALE_OUTPUT=/tmp/relay-visuels31/qa node scripts/lot31-echelle-browser.mjs
```

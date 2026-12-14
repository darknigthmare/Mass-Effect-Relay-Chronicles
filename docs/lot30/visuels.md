# Lot 30 · Échelle et atelier visuel

Dans l’atelier, chaque réglage modifié rappelle désormais sa valeur actuelle et indique où la différence apparaîtra. Passer d’un casque toujours visible à un casque de combat change uniquement le terrain. Passer d’un casque masqué à un casque de combat change uniquement le combat. Le libellé disparaît lorsqu’on revient au choix initial. Ce calcul compare les deux configurations sans modifier la sauvegarde, le stock ou les bonus.

La fiche de l’armure consultée indique son épisode de référence. Elle précise quand le modèle est réservé à un équipier et quand l’aperçu conserve la silhouette N7 de Shepard. La fiche consultée et la configuration préparée peuvent être différentes.

## Échelle dans le moteur

Le rapport [visuels.json](qa/visuels.json) distingue l’exécution du contrôle (`passed`) et la couverture du critère (`complete`). Les trois fiches restent au stade **Prototype**. Le contrôle de l’apparence ne débloque aucune variante artistique.

Pour `QA-rapport-de-tailles`, le contrôle utilise deux compositions imposées dans le moteur WebGL, une à Novéria et l’autre à Féros. Les mesures partent de la texture active, de son découpage et de la géométrie à l’écran. Un pixel dont l’alpha atteint 51 sur 255 compte dans la silhouette. Les hauteurs correspondent à des unités du monde avant projection.

| Silhouette | Visée | Pouvoir | Impact | Hors combat |
| --- | ---: | ---: | ---: | ---: |
| Shepard, apparence masculine | 2,79 | 2,79 | 2,44 | 0,66 |
| Shepard, apparence féminine | 2,82 | 2,79 | 2,25 | 0,64 |
| Garrus | 2,76 | 2,79 | 2,28 | 0,70 |
| Wrex | 3,15 | 3,21 | 2,95 | 1,19 |
| Destructeur geth | 3,15 | 3,15 | 2,70 | 1,07 |

Le cinquième cas, la couverture, applique le facteur 0,88 à la visée. Les trois caisses les plus proches dans chaque arène mesurent 0,96. Le point bas de la silhouette se trouve entre 0,044 et 0,050 au-dessus du repère de l’acteur. Les tolérances dans [le contrôle](../../scripts/lot30-visuels-checks.mjs) servent à détecter les régressions du jeu. Elles ne donnent aucune taille canonique en mètres.

Les premières captures montraient des trous triangulaires dans les ombres au sol, particulièrement visibles sur le chemin de Féros. Les routes et les ombres occupaient le même plan à 0,035. Le matériau des ombres reçoit maintenant un léger décalage de profondeur. La géométrie, l’ancrage, le test de profondeur et le comportement pendant une lévitation restent inchangés.

Le contrôle `contact` utilise le disque de Wrex copié depuis la scène de Féros. Dans une cible WebGL de 192 × 192, il mesure l’empreinte du disque seul, puis avec le plan de route à la même hauteur, avec et sans correction. Un dernier essai place le plan 0,15 unité plus haut. Le disque doit alors disparaître entièrement.

Dans cette scène de contrôle, l’ancien rendu conserve 7 445 pixels sombres sur 8 134. Le test après correction retrouve les 8 134 pixels du disque. Avec le plan surélevé, le décompte descend à zéro.

## Origine des protections

Pour `QA-source-de-costume`, les 16 entrées de campagne renvoient aux mêmes identifiants et URL que les cinq familles du catalogue. Les 25 ensembles des Chroniques conservent leur propre provenance, dont sept pour ME2, sept pour ME3 et onze pour Andromeda. Aucune de ces 25 entrées ne reçoit la mention ME1 de l’atelier.

| Famille de campagne | Humains et Asari | Turiens | Quariens | Krogans | Source du catalogue |
| --- | --- | --- | --- | --- | --- |
| Onyx I | oui | oui | oui | oui | `ME1-GEAR-ONYX-ARMOR` |
| Phoenix III | oui | oui | oui | oui | `ME1-GEAR-PHOENIX-ARMOR` |
| Colossus VII | oui | oui | oui | oui | `ME1-GEAR-COLOSSUS-ARMOR` |
| Predator VII | M | M | — | H | `ME1-GEAR-H-ARMOR` |
| Liberator V | — | — | oui | — | `ME1-GEAR-LIBERATOR-ARMOR` |

Ces liens documentaires renseignent les familles d’équipement. Les cinq pages communautaires ont renvoyé HTTP 402 lors de la consultation. Les images de ces pages n’ont donc pas été vérifiées.

### Documents consultés le 14 décembre 2026

La pagination ci-dessous est celle des PDF. Aucune illustration externe n’est intégrée au jeu.

| Document | Page PDF | Ce que l’on peut établir |
| --- | --- | --- |
| [Guide Prima ME1 hébergé par BioWare](https://na.llnet.bioware.cdn.ea.com/u/f/eagames/bioware/masseffect/prima/prima_guide_me_pc.pdf) | 7 et 15 | Les plans rapprochés et les vues en perspective ne permettent pas de mesurer les cinq silhouettes côte à côte. |
| [Manuel EA ME1, Xbox 360](https://eaassets-a.akamaihd.net/eahelp/manuals/mass-effect-manuals_Microsoft%20XBOX360_en_US.pdf) | 10 | Le premier épisode distingue trois poids d’armure et prévoit des améliorations. |
| [Manuel EA ME2, PC](https://eaassets-a.akamaihd.net/eahelp/manuals/mass-effect-2-manuals_PC_fr.pdf) | 11 | La cabine permet de personnaliser l’armure et la tenue de repos. |
| [Manuel EA ME3, PC](https://eaassets-a.akamaihd.net/eahelp/manuals/mass-effect-3-manuals_PC.pdf) | 13 | Le troisième épisode distingue les ensembles et l’assemblage de cinq pièces au maximum. |

<details>
<summary>Empreintes SHA-256 des PDF consultés</summary>

- Guide Prima ME1 — `dbef65537b3ab6dc7dbcc2d8f4f9ae2f7e4eaa99d47f1d1a2831d7b213e5f8c2`
- Manuel ME1 — `f09cbe3dae03b652299d63f6b4c9340b8d0a9bf4df8b92b83e9bd9545dbceb44`
- Manuel ME2 — `c4d5edbe68f36fc261e6efe9e445711ec6214e38b74b61b3c89edc34ef2965e1`
- Manuel ME3 — `07ee7dc469e5c6beb85d2050b333647aa29ee9900d83695cfbe28be51726da01`

</details>

## Revue des apparences

Pour `CUST-QA-art-review`, l’atelier montre les traits, l’iris et la forme de la coiffure sur le portrait. Il applique les couleurs sur les zones visibles des sprites. Le traitement des couleurs dépend de masques approximatifs. Une modification de couleur ne garantit donc pas une variation visible dans toutes les directions. Les familles d’armure ne possèdent pas encore de silhouettes dédiées. La fiche `CUST-ART-faithful-variants` reste nécessaire.

Sur la capture du manuel ME1, la silhouette est à gauche du panneau d’équipement. Dans l’atelier compilé à 1 280 × 800, elle est au centre, entre la liste et la fiche comparative. En consultant Onyx I, la mention de l’épisode s’affiche sous le fabricant. Sur le portrait, la coiffure et le teint indiquent chacun la valeur d’origine sous le réglage. Ce sont des choix d’interface de cette adaptation.

Sur la pose Pouvoir avec le casque de combat, la visière cyan couvre la zone des yeux. Le menton et le relief du visage d’origine restent reconnaissables. Il s’agit encore d’une recoloration, sans coque indépendante. La consultation de Predator H VII pour Krogan garde Onyx I sur l’aperçu humain et signale que la protection consultée est réservée à un équipier.

Le contrôle du canevas a trouvé 16 images distinctes et non vides. Les pixels dont l’alpha dépasse 80 sur 255 restent à distance des quatre bords. Il couvre les deux apparences de Shepard, chacune dans quatre directions de terrain et quatre poses de combat. La coiffure ne modifie pas les pixels du sprite de terrain. Le changement de teint modifie ces pixels et le casque de combat modifie la pose Pouvoir. Le basculement vers la configuration actuelle et le retour au brouillon restituent les pixels attendus. À 390 × 844, le retour sur la couleur des iris, les contrôles, l’inspecteur, l’aperçu et la fenêtre tiennent dans leur largeur disponible.

Il manque toujours la comparaison à taille réelle de chaque tenue avec une vue de son propre épisode, puis la revue artistique des détails et des transitions animées. Le contrôle des dimensions, des références et des pixels du jeu ne suffit pas à certifier une fidélité 1:1.

## Reproduction

Le commit de départ du lot est `816ce2368c714c0ab3fc8b2091c97c766b5f7628`. Les changements du lot étaient présents dans la copie de travail pendant les vérifications. Depuis la racine, lancer le test natif puis le build.

```sh
node --test --test-concurrency=1 tests/lot30-visuels.test.js tests/customization*.test.js tests/companion-combat-world.test.js tests/world-camera.test.js tests/world-sprite-alpha.test.js tests/commander-world.test.js tests/continuation-world.test.js tests/horizon-enemy-world.test.js
./node_modules/.bin/vite build --outDir /tmp/relay-visuels30/build
```

Le test natif couvre 75 cas. Pour la partie navigateur, lancer les deux serveurs dans des terminaux distincts puis le script dans un troisième terminal.

```sh
./node_modules/.bin/vite --host 127.0.0.1 --port 4360 --strictPort
python3 -m http.server 4361 --bind 127.0.0.1 --directory /tmp/relay-visuels30/build
VISUAL_OUTPUT=/tmp/relay-visuels30/verification node scripts/lot30-visuels-browser.mjs
```

Le premier serveur fournit les modules au banc d’essai WebGL privé de Playwright. Le second sert l’atelier compilé. Playwright ouvre le formulaire de nouvelle partie, active les boutons de l’atelier avec Entrée et met l’horloge en pause pour les comparaisons statiques. Chromium utilise le rendu logiciel des canevas 2D et ANGLE SwiftShader pour WebGL. Le script accepte `DEV_URL`, `GAME_URL`, `PLAYWRIGHT_EXECUTABLE_PATH` et `VISUAL_OUTPUT`. Les captures PNG locales sont référencées par leur empreinte dans le rapport. Les vérifications ne mesurent ni les performances, ni la navigation complète au clavier, ni l’exécution sur téléphone ou sous Windows.

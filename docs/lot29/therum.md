# Thérum · Traversée de la route minière

La fiche `QST-atterrissage-therum` demande que la conduite du Mako, les portes et le passage à pied soient liés pendant la recherche de Liara. Le [lot 28](../lot28/exploration.md) décrit la construction des portes sur la route et leur contrôle dans une vue isolée. Le parcours du lot 29 utilise la campagne compilée et ses commandes publiques.

## Franchir les trois portes

1. Rejoindre le M35 près de la zone d’atterrissage et appuyer sur **E** pour monter à bord.
2. Cliquer sur la route minière pour rejoindre la raffinerie. La porte orange **À PIED** arrête le véhicule sur son aire de stationnement.
3. Descendre avec **E**, passer le portillon, rejoindre le marqueur de rencontre et lancer le combat. Après la victoire, récupérer la récompense pour enregistrer la progression.
4. Revenir au Mako. Le repère turquoise **OUVERT** permet de reprendre la route avec le véhicule. Répéter le passage aux ruines et à la fouille.
5. Descendre près de la fouille, désactiver le confinement de Liara, puis rejoindre le Normandy.

Au dernier combat, **Sabotage** peut neutraliser l’arme du personnage actif. En mode **Attente**, choisir un autre ordre disponible pour relancer le temps de combat. **Contournement** est utile si le personnage ne peut pas se mettre à couvert.

Les [règles du trajet](../../src/therum-route.js) utilisent les trois identifiants de rencontre pour bloquer ou ouvrir le passage. La sauvegarde conserve la progression. Au chargement du chapitre, le commando reprend à pied et le Mako retrouve son stationnement initial.

## Reproduire le contrôle

Point de départ du lot 29 dans Git, `06a3dc20732506213d69cbdc59f27cd68739392b`. Depuis la racine, avec Node 24, Chromium et les dépendances du projet, lancer les tests puis servir une compilation séparée.

```sh
node --test tests/therum-route.test.js tests/frontier-levels.test.js tests/frontier-vehicles.test.js tests/frontier-ui.test.js tests/vehicle-exercise.test.js
./node_modules/.bin/vite build --outDir /tmp/lot29-therum2
./node_modules/.bin/vite preview --outDir /tmp/lot29-therum2 --host 127.0.0.1 --port 4494 --strictPort
```

Dans un second terminal, lancer le [scénario Playwright](../../scripts/lot29-therum-browser.mjs).

```sh
GAME_URL=http://127.0.0.1:4494/ THERUM_BUILD=/tmp/lot29-therum2 THERUM_OUTPUT=test-results/lot29-therum PLAYWRIGHT_EXECUTABLE_PATH=/usr/bin/chromium node scripts/lot29-therum-browser.mjs
```

Le scénario importe une seule sauvegarde au stationnement de Thérum. Les chapitres d’Eden Prime et de la Citadelle sont préparés avec les fonctions de progression. Aucun combat de Thérum n’est gagné à l’import et Liara ne fait pas encore partie du groupe. Le navigateur lit la position du commando sur le radar, puis vise le sol avec la souris. Il utilise les touches et les boutons du jeu pour monter, descendre, combattre, libérer Liara et exporter la partie. Il vérifie l’absence de `__RELAY_TEST__` et compare les empreintes des scripts, styles et du document chargés avec la compilation servie.

## Portée

Les [tests de la route](../../tests/therum-route.test.js) examinent aussi le passage occidental, les obstacles, la réouverture après sauvegarde et le refus d’une seconde récompense. La campagne testée dans le navigateur suit la route principale en difficulté Histoire et en mode Attente. Elle ne mesure ni les performances sur une machine de jeu, ni la fidélité géographique de la mine, ni la reproduction des scènes originales.

## Résultats du lot 29

Les cinq fichiers de tests totalisent **31 succès** sous Node 24.19.0. Ils couvrent aussi les niveaux de Novéria et Virmire ainsi que le terrain d’exercice. Les quatre tests propres à la route sont également inclus dans le [contrôle du catalogue principal](../qa/lot29-principal.json).

Le [rapport de campagne](qa/therum.json) consigne une traversée continue sous Chromium 154.0.8037.57 et Linux. L’affichage utilise SwiftShader, une fenêtre de 1 080 × 620 pixels CSS et un facteur d’échelle de 0,45. Les coordonnées du tableau sont les valeurs de profondeur du radar, arrondies au dixième. Aller vers la fouille fait diminuer les valeurs. À chaque étape, le véhicule s’arrête avant le seuil. Seul le groupe peut d’abord le dépasser.

| Porte | Arrêt du Mako | Seuil | Rencontre à pied | Mako après victoire |
| --- | ---: | ---: | ---: | ---: |
| 01 · Raffinerie | 34,8 | 32 | 23,0 | 23,0 |
| 02 · Ruines | −31,3 | −34 | −42,8 | −43,0 |
| 03 · Fouille | −65,2 | −68 | −77,0 | −77,0 |

Le dernier combat permet d’ouvrir la fouille. Le groupe descend du Mako et rejoint Liara. L’export relu à bord du Normandy contient les trois rencontres, une seule clôture de Thérum et une seule entrée pour Liara parmi les recrues. Aucun échec de requête ni erreur de page n’a été signalé. Le rapport conserve les empreintes des sept captures, de l’import, de l’export et des fichiers servis pendant cet essai. Les autres travaux du lot ont pu faire évoluer la compilation depuis.

La capture conservée correspond à `liberation.png`. Elle montre le commando à pied, le Mako stationné à la fouille et les trois étapes terminées.

![Le groupe rejoint Liara après la troisième porte de Thérum](qa/therum.png)

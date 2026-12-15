# Opérations de terrain

Depuis le titre, ouvrir **Chroniques**. Sélectionner **Galaxy** ou **Infiltrator** puis **Opération de terrain**. Le bouton est indisponible si une escarmouche est déjà en cours.

| Dossier | Terrain | Décision à prendre |
| --- | --- | --- |
| Les balises muettes | Galaxy · quai 07 | Recaler les deux horloges ou isoler la balise en retard. |
| Le dernier quart | Infiltrator · aile 12 | Réchauffer une passerelle ou rappeler le monte-charge. |
| Le signal du détenu | Infiltrator · annexe 02 | Guider le détenu par la lumière ou corriger la répétition du signal. |

Ces trois exercices originaux partagent les commandes et la géométrie. Ils sont indépendants des campagnes originales, des préparations ATB et des récompenses du Normandy.

## Parcours

1. Rejoindre A et B dans l’ordre voulu et lire chaque console. Choisir une case, un repère ou une ligne du journal pour suivre un chemin libre. On peut aussi avancer pas à pas avec les flèches, ZQSD ou WASD.
2. Une première lecture fournit un composant. Installer l’amélioration permet de lire une console depuis une case adjacente. L’accès au sas exige les deux relevés et un déplacement jusqu’à celui-ci.
3. Interagir avec **E** ou le bouton sous le plan. Traverser le sas puis rejoindre C. Le choix effectué donne un résultat différent dans le journal.
4. Rejoindre la sortie pour obtenir le bilan. La longueur des déplacements détermine le rang. Pour obtenir l’or en 32 pas, économiser des déplacements grâce au relais de proximité. Une visite terminée retrouve son bilan. Recommencer demande confirmation.

## Sauvegarde et rendu

Chaque dossier a sa propre clé locale versionnée. La sauvegarde suit les déplacements et les interactions. Elle ne fait pas partie de l’export de la campagne. Un contrôle rejoue les événements, les trajets possibles, leur parité et leur dernière direction. Les récompenses sont recalculées. Une donnée illisible ne remplace aucune partie. Effacer le stockage du navigateur supprime ces parcours.

Le décor en trois dimensions et la combinaison sont générés localement. Les pixels transparents du personnage ne remplissent pas le tampon de profondeur. Le pilier central coupe sa silhouette à l’arrière du plateau. Le contrôle navigateur compare les pixels de la combinaison avant, pendant et après le passage derrière la même colonne, sur les deux palettes de salle.

## Contrôles reproductibles

```sh
node --test tests/field-operations.test.js
npm run build
npm run preview -- --host 127.0.0.1 --port 4231 --strictPort
```

Dans un autre terminal, exécuter `node scripts/lot30-operations-browser.mjs`. La variable `PLAYWRIGHT_EXECUTABLE_PATH` permet d’indiquer un autre exécutable Chromium. Le décodage des captures utilise la commande `convert` d’ImageMagick.

Les tests natifs couvrent 60 parcours, les trajets et les données rejetées. Le [rapport Chromium](qa/operations.json) compare le journal, la position et les octets relus des deux côtés de la décision. Les deux dossiers Infiltrator se chargent séparément. Le retour à zéro du dossier du détenu laisse les deux autres bilans intacts.

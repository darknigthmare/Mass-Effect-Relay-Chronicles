# Lot 29 — Liaisons de la campagne

La fiche P0 `QA-sortie-bidirectionnelle` demande une arrivée au bon endroit sans boucle immédiate. Sur la campagne ME1 jouable, **neuf liaisons sont réversibles et le Conduit fonctionne à sens unique**. Les vingt directions à contrôler correspondent à dix-neuf trajets et à un refus. L’extraction par le Normandy reste possible après le Conduit.

## Voyager

À bord du Normandy, ouvrir la carte de la galaxie avec **G** après le briefing. Sur une planète, rejoindre la sortie indiquée sur la carte locale, appuyer sur **E**, puis choisir **Extraction**. Les restrictions liées au prologue, aux objectifs chronométrés et à Virmire restent en vigueur. La disponibilité d’une destination sur la carte n’autorise pas le franchissement inverse du Conduit.

| Déploiement depuis le Normandy | Arrivée (x, z) | Extraction (x, z) |
| --- | --- | --- |
| Eden Prime | −20, 44 | −24, 47 |
| Citadelle | 0, 17 | −4, 18 |
| Thérum | −25, 61 | −31, 65 |
| Féros | −23, 66 | −29, 74 |
| Novéria | 0, 62 | 7, 68 |
| Virmire | −27, 61 | −34, 65 |
| Ilos | −24, 66 | −4, −96 |
| Citadelle assiégée | 0, 17 | −4, 18 |

Les huit extractions ramènent le groupe au point **(0, 12)** du Normandy. La sortie de déploiement se trouve à trois unités, au-delà de la portée d’interaction de 2,65 unités. Les entrées initiales et de reprise utilisent leur propre position.

| Passage | Départ (x, z) | Arrivée (x, z) | Condition |
| --- | --- | --- | --- |
| Féros, ExoGeni vers la voie aérienne | 25, −54 | −14, −17 | La commande de la baie doit avoir libéré le passage. |
| Féros, voie aérienne vers ExoGeni | −14, −17 | 25, −54 | Il faut demander et confirmer le retour. |
| Conduit, Ilos vers la Citadelle assiégée | −4, −97 | 0, 17 | L’étape et le chapitre sont terminés et la destination n’a pas déjà été visitée. |
| Conduit, retour vers Ilos | — | — | Refus du voyage direct. La revisite passe par le Normandy. |

Les coordonnées sont celles des [scènes](../../src/world-data.js) et des [étapes de mission](../../src/mission-progress.js) de cette adaptation. Sur Ilos, le repère du Conduit peut s’écarter légèrement de son point de départ pour laisser l’extraction voisine accessible. Sur Féros, [les deux repères ouverts](../../src/advance-feros.js) se désignent mutuellement. [WorldView](../../src/world.js) vérifie la proximité, la présence du vis-à-vis et son sol avant de déplacer le groupe. Si un obstacle a déplacé le repère valide, le groupe rejoint sa position visible. Si l’arrivée est bloquée, le groupe reste sur place.

À chaque changement de zone et au passage de service, le jeu efface le chemin, l’interaction et les commandes de déplacement en attente. La reprise sur Féros emploie la sauvegarde automatique existante. Le [contrôle des voyages](../../src/advance-travel-access.js) bloque le retour direct par le Conduit et sa seconde utilisation après une revisite. Un refus conserve la progression, le journal et les ressources.

## Vérification

Base `06a3dc20732506213d69cbdc59f27cd68739392b`, branche `feat/armax-nacre-repertoire`. Le [contrôle historique](../qa/p0-bidirectional-production-report.json) portait sur les dix-sept arrivées interzones. Ce contrôle ajoute le passage interne sur Féros et vérifie séparément le refus du retour narratif.

```sh
node --test tests/campaign-links.test.js
node --test tests/mission-progress-journal.test.js
node --test --test-concurrency=1 tests/advance-world.test.js tests/advance-feros.test.js tests/advance-progression.test.js tests/mission-progress.test.js tests/resolve-virmire.test.js tests/eden-prologue.test.js
RELAY_QA=1 npm run dev -- --host 127.0.0.1 --port 4416 --strictPort
```

Dans un second terminal, sans ajouter de paramètre QA à l’adresse du jeu, lancer la commande suivante. La variable `RELAY_QA` du serveur désactive le rechargement à chaud de Vite.

```sh
GAME_URL=http://127.0.0.1:4416/ PLAYWRIGHT_EXECUTABLE_PATH=/usr/bin/chromium node tests/campaign-links-browser.mjs
```

Les [trois tests de liaison](../../tests/campaign-links.test.js) font progresser le commando sur le sol réel entre chaque arrivée et l’extraction, puis jusqu’au repère de déploiement du Normandy. Ils simulent des entrées en attente, vérifient la stabilité des positions pendant trente pas à 60 Hz et relisent les sauvegardes. Ils distinguent le passage fermé, la destination obstruée et le repère déplacé sur Féros. Le navigateur et Node partagent des [parties préparées](../../tests/helpers/campaign-links.js) par les fonctions de progression du jeu.

Le [scénario Playwright](../../tests/campaign-links-browser.mjs) utilise les commandes publiques sans `__RELAY_TEST__`. Il importe des parties placées aux départs et compare le radar et la sauvegarde automatique à l’arrivée puis après 500 ms. Sur Féros, il vérifie la commande bloquée avant l’ouverture puis recharge la page et reprend à chaque extrémité. À la Citadelle assiégée, il contrôle l’absence de portail inverse et le refus d’ouvrir la carte galactique. Il soumet ensuite la sauvegarde d’arrivée à la fonction de voyage sous Node pour mesurer le refus explicite. Le rapport et les captures sont écrits dans `test-results/campaign-links/` ou dans le répertoire choisi par `LINKS_OUTPUT`.

Ce scénario isole les trajets. Les rencontres, les dialogues d’ouverture et les objectifs antérieurs sont préparés en amont. Les chemins parcourus à pied sont testés sous Node. La couverture se limite aux changements de zone et aux passages de service de la campagne principale. Les chemins continus, reprises de points de contrôle, replis de combat, Chroniques, déplacements futurs et la fidélité géographique 1:1 sortent du périmètre de cette fiche.

## Résultats

**90 tests natifs réussis** sur Node 24.19.0, dont les trois tests de liaison, les sept tests du journal et 80 contrôles de progression, de navigation, du prologue, de Féros et de Virmire. Le [parcours des 24 quêtes](../../tests/mission-progress-journal.test.js) appelait le voyage direct après une clôture de chapitre qui avait omis l’activation du passage. Il emprunte désormais le trajet du jeu avec l’échange de Vigil et l’activation du Conduit. Les 24 quêtes et les 46 étapes annexes restent comptabilisées une seule fois.

Le [rapport Chromium](qa/liaisons.json) recense **19 arrivées stables sur les 19 sens jouables** et le refus du retour direct par le Conduit. Les neuf liaisons réversibles ont été parcourues à l’aller et au retour. Le radar et la sauvegarde automatique concordaient aux deux observations pour chaque arrivée. La reprise a réussi aux deux extrémités du passage de Féros. Aucun échec de requête ni erreur de page n’a été relevé.

Le contrôle a utilisé le serveur de développement Vite 7.3.7, Chromium 154.0.8037.57 sous Linux, Playwright 1.64.1, SwiftShader et le réglage d’affichage économique. Cinq captures en 1 100 × 760 ont servi à relire le verrou et les deux arrivées de Féros, l’arrivée du Conduit et le retour à bord. Le rapport conserve les empreintes des captures locales. Les images sont régénérées par le script. La version compilée, Windows, les commandes tactiles et la manette physique restent hors de cet essai.

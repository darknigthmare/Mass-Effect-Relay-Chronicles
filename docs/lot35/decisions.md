# Décisions de campagne et bilan de fin

Cette passe couvre les embranchements de la campagne ME1 condensée sur la base `b596a85c75dbb6629991523ddfb743116dac66d5`. Les six critères viennent de [la liste de production](../content-catalog.json). Les vérifications portent sur les décisions et leurs effets observables. Elles ne mesurent pas la fidélité audiovisuelle.

## Jouer les deux extractions

Le briefing de Kirrahe envoie un volontaire avec le STG. Après la transmission de Sovereign, le second équipier signale que la bombe est armée. Le joueur peut alors parler au défenseur sur place ou rejoindre le volontaire à la tour, à l’est. Les marqueurs, les personnages et les portraits suivent l’affectation.

Chaque poste propose une seule personne à évacuer. Différer la décision permet de rejoindre l’autre poste sans écrire de choix, de perte ou de rapport. Le canal d’urgence habituel reste disponible. Un ordre validé ferme les trois points. Seule la fin de mission après Saren enregistre la perte définitive.

## Consulter les conséquences

Le Journal, dans l’onglet Rapports, affiche les faits déjà constatés. Le bilan final reprend ces informations. Un nouvel objet facultatif `decisionReport` accompagne la sauvegarde dans le **bilan de fin JSON**. Aucune donnée supplémentaire n’est requise dans la sauvegarde de reprise.

| Critère | Vérification | Limite |
| --- | --- | --- |
| `CHC-affectation-virmire` | Deux postes distants reliés à pied. Inversion des équipiers, refus d’un ordre à distance ou pour l’autre équipier. | Décor condensé et représentations existantes. |
| `CHC-survivant-de-virmire` | Les survivants reviennent dans le groupe. Leur dialogue évoque le disparu. Le bilan distingue le couple réuni du deuil. | Aucun avenir du couple au-delà de cette campagne. |
| `CHC-sort-du-conseil` | Le secours de l’Ascension conserve les trois membres du Conseil. La concentration des forces sur Sovereign laisse les trois sièges à pourvoir. | Composition immédiate, sans désigner les futurs titulaires. |
| `CHC-representation-humaine` | Le choix entre Anderson et Udina reste dans `endgameReport.humanRepresentative`, indépendamment de l’ordre à la flotte et des délégations survivantes. | La recommandation ne vaut pas confirmation. |
| `CHC-affaire-jeong` | Négociation, intimidation et riposte. Le soutien promis par ExoGeni est distinct du nombre de colons épargnés. | Seuils de réputation adaptés. Aucun calcul intégral de viabilité. |
| `CHC-temoignage-de-lorik` | Témoignage obtenu ou décliné. Le rapport conserve le sort de Gianna et d’Anoleis, les preuves et la provenance du laissez-passer. | Seuils de réputation adaptés. |

Sur Féros et Novéria, l’adaptation demande 20 points de Conciliation ou de Pragmatisme. Les scénarios les obtiennent par la mission accomplie en premier. Les arbres originaux de Charme et d’Intimidation restent hors de ce périmètre.

Le décodeur recalcule chaque rapport depuis la sauvegarde validée. Une copie contradictoire ou un champ inattendu invalide le fichier. Un ancien bilan sans ce rapport reste lisible et son champ absent reste absent. Les anciennes missions sans détail ne produisent aucune affectation, promesse ou déposition supposée.

## Rejouer les contrôles

```sh
node --test tests/lot35-decisions.test.js
npm run dev -- --host 127.0.0.1 --port 4335 --strictPort
# Dans un second terminal
node scripts/lot35-decisions-browser.mjs
```

Le script Chromium utilise `GAME_URL` et `PLAYWRIGHT_EXECUTABLE_PATH` si fournis. Par défaut, il écrit dans `test-results/lot35-decisions`. Pour régénérer les [preuves de référence](qa/decisions.json), définir `LOT35_DECISIONS_DIR=docs/lot35/qa`.

Les points de départ sont préparés par les transactions de campagne dans [la fixture](../../tests/helpers/lot35-decisions.js). Les victoires de combat sont préparées dans Node. Le navigateur importe les étapes, joue les réponses, traverse la zone de Virmire avec le moteur de navigation et télécharge les bilans. Les parcours des quatre missions ne constituent pas une partie intégrale continue.

Les points de référence sont les dossiers du projet sur [Virmire](../research/resolve-virmire.md), [Féros](../research/advance-feros.md), [Novéria](../research/resolve-noveria.md) et [la conclusion politique](../research/resolve-endgame.md).

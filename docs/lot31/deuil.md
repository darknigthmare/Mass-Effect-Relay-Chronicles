# De Virmire à Ilos

## Parcours de jeu

Sur Virmire, terminer l’affrontement avec Saren, puis rejoindre le point d’objectif. La confirmation de fin de chapitre applique la perte et la récompense une seule fois. Lorsque le survivant a déjà été désigné, le pilote ne demande que le couloir d’approche. Sur les anciennes parties où le choix restait ouvert, on désigne d’abord le survivant. Le jeu propose ensuite deux itinéraires.

- **Littoral.** Joker identifie le signal depuis la côte.
- **Crête.** Joker approche par le relief et signale la fenêtre d’embarquement.

La carte de vol montre l’itinéraire retenu et le lieu de prise en charge. Si une ancienne partie ne permet pas de déduire le lieu, le pilote indique un rendez-vous sans préciser le secteur. Faire l’appel ou prévenir l’infirmerie déclenche une réponse du survivant. Choisir **Regagner le Normandy**. Le groupe de terrain et la liste des membres d’équipage restent gérés par le chapitre existant.

Après les enquêtes de Thérum, Féros et Novéria et la mission de Virmire, ouvrir la carte galactique du Normandy avec **G**. La première demande de départ vers **Ilos** ouvre une liaison avec Anderson. Il est possible de différer le départ avant de choisir une méthode.

| Intervention | Ce qui change |
| --- | --- |
| Contrôle portuaire | La carte suit la voie de service. Anderson négocie un transfert de quai et Joker en confirme la mise en œuvre. |
| Bureau d’Udina | La carte passe par les bureaux. Udina refuse de signer. Anderson engage sa propre délégation et Joker confirme la dérogation. |

Signer la déclaration ou protéger les civils du quai, puis choisir **Mettre le cap sur Ilos**. Chaque action confirmée donne lieu à une sauvegarde automatique. Recharger pendant le choix d’itinéraire ou avant la réponse reprend la procédure à l’étape en cours. Une fois la réponse enregistrée, le bilan reste accessible dans le journal de mission. La reprise d’une ancienne partie ayant déjà atteint Ilos ne déclenche aucun blocus rétroactif.

## Vérification du lot 31

Base de travail `9654988221ea3ad84741be609d9a521a209fed38`. Le [modèle](../../src/lot31-departures.js) enregistre uniquement les méthodes et réactions. Les noms, le lieu et les présences proviennent de la campagne. La [présentation](../../src/lot31-departures-ui.js) et ses [styles](../../src/lot31-departures.css) utilisent les portraits du dépôt et un schéma de vol animé. Le mode de réduction des mouvements conserve les repères fixes.

| Fiche | Contrôles | Limites |
| --- | --- | --- |
| `QST-extraction-de-virmire` | Le combat ATB dans Chromium se termine par une victoire. Le rechargement en cours d’embarquement et les deux retours au Normandy conservent un seul exemplaire de chaque équipier présent. Les quatre répartitions de rôles et les deux couloirs sont couverts sous Node. | La séquence cinématique est une carte de navigation interactive. Le navigateur a vérifié le littoral avec Ashley et les mouvements réduits. |
| `QST-blocus-de-la-citadelle` | Le report, les deux méthodes, deux réactions et les deux arrivées sur Ilos ont été joués. Les quatre combinaisons sont testées sous Node. | La négociation se déroule en liaison depuis le Normandy. Les anciennes transactions natives de changement de chapitre restent utilisables pour les parties historiques. |
| `CHC-anderson-et-le-depart` | Les tracés, les réponses d’Anderson et les retours de Joker diffèrent. Le test natif garde aussi une même réaction pour isoler l’effet de la méthode. | Les répliques et les tracés sont des adaptations originales. Aucune comparaison plan par plan avec la scène de référence n’a été réalisée. |

Les [tests natifs](../../tests/lot31-departures.test.js) et le [parcours Chromium](../../scripts/lot31-deuil-browser.mjs) utilisent une [partie préparée](../../tests/helpers/lot31-departures.js) par les transitions natives avant le duel. Le serveur de développement donne accès aux points de rencontre et d’objectif. L’horloge Playwright reste suspendue entre les transitions, le combat existant avance par pas et le clavier valide les commandes affichées. Les contrôles de scène mesurent aussi la séparation entre la carte et le dialogue à 800 × 600. Le [rapport](qa/deuil.json) contient les contrôles, les relevés de présence et les empreintes des captures locales.

Depuis la racine, lancer les tests et le serveur dans un terminal.

```sh
node --test tests/lot31-departures.test.js
npm run dev -- --host 127.0.0.1 --port 4331 --strictPort
```

Dans un autre terminal, lancer le parcours. Le rapport et les captures sont générés dans `test-results/lot31-deuil` par défaut.

```sh
GAME_URL=http://127.0.0.1:4331/ PLAYWRIGHT_EXECUTABLE_PATH=/usr/bin/chromium node scripts/lot31-deuil-browser.mjs
```

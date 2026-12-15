# Lot 35 · Dossiers de contenus coupés

Dans **Catalogue de production**, choisir **Mass Effect · contenus coupés et concepts abandonnés**. Une recherche sur `Misery` ou `Chandana` affiche la fiche et son contrôle documentaire. Une recherche sur `Karpyshyn` retrouve le témoignage rapporté. `Concept abandonné` regroupe les quatre dossiers portant ce classement.

Chaque dossier et sa fiche de contrôle affichent la campagne de référence, la limite de la pièce et la proposition du projet. Le lien ouvre la référence d’origine. Un avertissement signale les pages inaccessibles et le renvoi devenu incorrect. Les variantes restent désactivées. La consultation ne modifie aucun choix de campagne.

## Ce qui est validé

Le lot porte sur la consultation de 31 dossiers et de leurs 31 contrôles associés. Six dossiers avaient déjà une validation. Les 25 autres satisfont désormais le critère d’attribution et de séparation des propositions. Les 23 pistes classées « À vérifier » conservent ce classement. Le statut de production « Validé » concerne la fiche.

Avec les contrôles de continuité et de portée et cinq examens documentaires ciblés, CUT passe de **6 à 39 critères sur 124**. Les sept domaines terminés comptent les fiches du registre uniquement.

| Domaine CUT | Avant | Après |
| --- | ---: | ---: |
| Mondes | 1/2 | 2/2 |
| Adversaires | 1/2 | 2/2 |
| Continuité | 2/6 | 6/6 |
| Quêtes principales | 0/4 | 4/4 |
| Quêtes secondaires | 0/7 | 7/7 |
| Choix | 0/2 | 2/2 |
| Pouvoirs | 0/2 | 2/2 |

Aucune reconstruction jouable, scène, image ou capacité n’a été ajoutée à la campagne. Aucun support de production inédit n’a été récupéré. Les statuts historiques et les sources restent inchangés.

## Contrôle des pièces le 15 décembre 2026

Les URL d’origine, destinations finales et empreintes des réponses HTTP sont consignées dans [le rapport](../qa/lot35-coupes.json). Les empreintes identifient les réponses reçues pendant cette session. Les sites peuvent changer. Les articles et les fichiers des jeux ne sont pas redistribués.

| Contrôle | Repère dans la version web consultée | Conclusion et limite |
| --- | --- | --- |
| `CUT-QA-PINNACLE` | [GameSpot, Steve Watts, 3 février 2021](https://www.gamespot.com/articles/why-mass-effects-pinnacle-station-isnt-in-the-legendary-edition/1100-6487087/), propos recueillis auprès de Mac Walters sur les données corrompues | Le DLC publié manque au remaster. La proposition de répertorier ses épreuves reste un travail du projet. Aucun fichier source n’a été examiné. |
| `CUT-QA-TEAM` | [The Final Hours, notice publique de Geoff Keighley](https://www.me3finalhours.com/), présentation de l’application, deuxième élément de la liste des révélations | La notice décrit un prototype en vue subjective inachevé. Une arène par équipes serait une adaptation. Ni prototype ni livre interactif complet examinés. |
| `CUT-QA-TIM` | Même notice, quatrième élément de la liste | La notice mentionne un combat écarté. L’épreuve de simulation relève du projet. Aucun enchaînement de combat n’a été vérifié. |
| `CUT-QA-DARK` | [PC Gamer, Phil Savage, 20 juin 2013](https://www.pcgamer.com/mass-effect-3-series-former-lead-writer-reveals-original-ending-ideas/), passage sur l’entretien de Drew Karpyshyn avec VGS | L’article rapporte une idée peu développée. Aucune fin alternative achevée n’en découle. Le module stellaire est hypothétique. L’entretien intégral reste à examiner. |
| `CUT-QA-JACK` | [GameSpot, Ty Galiz-Rowe, 22 janvier 2021](https://www.gamespot.com/articles/mass-effect-2s-jack-was-supposed-to-be-pansexual-until-fox-news-got-in-the-way/1100-6486662/), passage rapportant le témoignage de Brian Kindregan | L’article évoque une intention de conception et une restriction ultérieure. Une branche originale reste une proposition. Aucune scène jouable complète ni version de travail contrôlée. |

La notice publique ne précise pas la date de révision des deux éléments concernés. Leur repérage se fonde sur la version consultée le 15 décembre et son empreinte. Les deux articles rapportant un témoignage établissent la portée des propos publiés. Les entretiens originaux, les versions internes et la fidélité des adaptations restent hors de cette validation.

Cinq références wiki ont renvoyé HTTP 402. Cela concerne notamment les index de ME1 et ME2. Misery reste une piste sans plan vérifié. Pour Chandana, la nature de la rencontre et son déroulé restent à établir. Le lien de 2017 associé à l’arche quarienne redirige vers un autre communiqué. Le contrôle de cette pièce reste ouvert. La réponse de Chris Hepler rapportée par GamesRadar+ reste présentée comme un rejet d’une théorie de fans. La vérification de toutes les branches de production dépasse cet examen. La mention historique du prochain projet reste accompagnée de la réserve du dossier ME4. Ce lot ne statue pas sur cette annonce.

## Vérification locale

Base de travail `b596a85c75dbb6629991523ddfb743116dac66d5`. Les captures et le [parcours Chromium](qa/coupes-browser.json) ont été réalisés avant la mise à jour des statuts. Ils montrent donc les anciens compteurs. Le parcours démarre une partie avec le module documentaire inaccessible, puis contrôle les fiches à partir du titre. Il vérifie la sauvegarde, les crédits, le verrou des Chroniques, les quatre onglets du journal et un export de cette nouvelle partie. Il ne simule pas toutes les progressions possibles.

```sh
node --test tests/lot35-coupes.test.js tests/continuation-catalogue.test.js tests/continuity-data.test.js
# Dans un autre terminal, démarrer Vite au préalable.
npm run dev -- --host 127.0.0.1 --port 4335 --strictPort
# Avec ce serveur disponible, exécuter les contrôles depuis le dépôt.
GAME_URL=http://127.0.0.1:4335/ node scripts/lot35-coupes-browser.mjs
node scripts/lot35-coupes-review.mjs --check
```

Le script navigateur enregistre ses nouvelles sorties dans `test-results/lot35-coupes`. Le script de revue vérifie les preuves enregistrées avant tout changement. Seul `--apply` peut inscrire les validations du rapport dans le catalogue.

Le générateur vérifie le rapprochement entre chaque dossier, sa tâche de contrôle et la référence précise. Une modification des pièces ou du texte éditorial oblige à revoir le triplet concerné dans `scripts/lot35-coupes-integrity.mjs`. Après examen des sources, `cutFingerprint(dossier, contrôle, référence)` calcule son empreinte de référence. Un changement de statut ou d’ordre ne modifie pas cette empreinte.

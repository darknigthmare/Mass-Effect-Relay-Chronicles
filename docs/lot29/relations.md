# Lot 29 — Liens du commando

La fiche P0 `SYS-relations` demande la concordance des relations avec la disponibilité et la survie des équipiers. Dans la campagne ME1, Shepard peut se lier d’amitié avec les six recrues du commando et, selon le parcours, former un couple. Le dossier garde la dernière réponse, les échanges précédents et le motif d’une éventuelle indisponibilité.

## À bord du Normandy

1. Ouvrir **Votre commando** avec **C** et choisir un nom sous **Liens du commando**. Seuls les équipiers recrutés figurent dans ces raccourcis. Le dossier propose de parler à la personne si aucun sujet n’a encore été abordé.
2. Lire au moins un sujet de conversation, puis revenir au dossier et choisir **Proposer mon amitié**. Chaque proposition permet de lire les mots de Shepard avant de les confirmer. **Pas maintenant** est sélectionné par défaut. **Échap** ou le bouton Retour de la manette annule la proposition.
3. Après une nouvelle mission, retrouver la personne à bord. Le dossier précise si une invitation est possible. Il faut avoir terminé la Citadelle ainsi qu’au moins une enquête sur Thérum, Féros ou Novéria. L’apparence retenue lors de l’invitation détermine les parcours accessibles.
4. Après l’invitation, laisser la réponse en attente, **Accepter de former un couple** ou **Rester amis**. Confirmer le choix de rester amis rend l’amitié définitive. La rupture est elle aussi définitive. Une seule invitation ou relation de couple peut rester active à la fois.
5. Retrouver la dernière réponse dans le dossier, déplier **Échanges précédents** pour relire les réponses antérieures. Dans le **Journal** (**J**), choisir **Rapports** pour le récapitulatif des liens.

| Équipier | Amitié | Invitation |
| --- | --- | --- |
| Kaidan Alenko | Oui | Shepard femme |
| Ashley Williams | Oui | Shepard homme |
| Liara T’Soni | Oui | Les deux apparences |
| Garrus Vakarian, Tali et Wrex | Oui | Aucune |

Une modification ultérieure à l’atelier ne défait ni un engagement ni une invitation en cours. **Note privée de Shepard** sert à consigner ou retirer un intérêt personnel. La note ne déclenche aucune réponse et ne figure pas dans le récapitulatif du journal.

## Disponibilité et persistance

En mission, les dossiers restent lisibles. Sur Virmire, un équipier affecté ailleurs apparaît en mission. Un survivant retrouve ses options à bord. En cas de perte, le dossier conserve les réponses reçues et passe à **En mémoire** ou **En deuil**. Aucune conversation, décision ou modification de note n’est alors possible avec cette personne. Une invitation non résolue reste un souvenir sans bloquer de nouvelle invitation. La campagne terminée conserve les échanges en lecture seule.

Les [choix réciproques](../../src/companion-relations.js) sont ordonnés dans `companionBonds`, indépendamment des notes privées de `companionRelations`. Les anciennes sauvegardes sans ce nouvel historique commencent sans décision partagée. La reprise vérifie les prérequis des événements. Une confirmation lance la sauvegarde automatique. Si le stockage local échoue, l’interface le signale et la décision reste en mémoire pour la session.

Les [répliques courtes](../../src/companion-bond-data.js) sont propres à cette adaptation. Les portraits et le dialogue utilisent les ressources existantes. Ce lot ne reconstitue pas les scènes originales et ne certifie aucune fidélité 1:1. Les choix ne produisent ni récompense de combat ni état de romance jouable dans ME2 ou ME3.

## Vérification

Base `06a3dc20732506213d69cbdc59f27cd68739392b` sur `feat/armax-nacre-repertoire`. Les guides `dialogue-systems`, `rpg` et `game-ui-ux` sont référencés dans la [matrice du projet](../GAMEDEV_GUIDANCE.md).

```sh
node --test tests/companion-relations.test.js tests/companion-bonds.test.js tests/completion-narrative.test.js tests/advance-continuity.test.js tests/lot29-relations-ui.test.js
outDir=$(mktemp -d)
npm run build -- --outDir "$outDir"
python3 -m http.server --bind 127.0.0.1 --directory "$outDir" 4249
```

Puis, dans un second terminal, exécuter le [parcours Playwright](../../scripts/lot29-relations-browser.mjs).

```sh
GAME_URL=http://127.0.0.1:4249/ LOT29_QA_DIR=test-results/lot29-relations PLAYWRIGHT_EXECUTABLE_PATH=/usr/bin/chromium node scripts/lot29-relations-browser.mjs
```

Les tests natifs couvrent les six amitiés, les profils, les choix incompatibles, le refus explicite, les sauvegardes et les indisponibilités. Le navigateur vérifie un parcours de Shepard femme avec Kaidan. Il commence une partie depuis le titre, aborde le sujet des implants et joue les décisions de relation avec les commandes publiques. Les chapitres intermédiaires et les deux situations sur Virmire sont préparés dans Node à partir des exports du jeu, puis importés par le sélecteur de fichiers. Les trajets et rencontres entre ces étapes ne sont pas joués dans le navigateur.

### Résultats

Les cinq fichiers de tests passent sous Node 24.19.0, soit 53 tests. Le [rapport de production](qa/relations.json) enregistre les cinq contrôles réussis sous Chromium 154.0.8037.57, les empreintes du code servi, les deux exports, les trois imports et les quatre captures. Le contrôle utilise la qualité Économie, les mouvements réduits et le son coupé. L’écran de 390 × 844 est une fenêtre Chromium redimensionnée. Ce contrôle ne couvre ni un téléphone réel ni une manette physique.

La [capture conservée](qa/relations-mobile.png) correspond à `mobile.png` dans le rapport. Le nom, la réponse de l’équipier, l’action disponible et la note privée se lisent ensemble. Le parcours régénère les quatre captures dans le répertoire de sortie.

![Dossier de Kaidan après acceptation, sur une fenêtre de 390 × 844](qa/relations-mobile.png)

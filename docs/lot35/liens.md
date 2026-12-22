# Lot 35 · Une invitation en suspens

Les dossiers de **Votre commando** réunissent les amitiés, les invitations et les réponses réciproques du [lot 29](../lot29/relations.md). Ce lot ajoute un choix à trois lorsque Shepard laisse une invitation en attente puis confie ses sentiments à une autre personne.

## Jouer la scène

1. Sur le Normandy, ouvrez **Votre commando** avec **C**. Dans **Liens du commando**, choisissez un équipier recruté. Abordez un sujet à bord, retrouvez son dossier et sélectionnez **Proposer mon amitié**.
2. Faites de même avec Liara après son recrutement sur Thérum. Terminez une nouvelle mission après chaque amitié. Une même mission peut faire progresser les deux liens. Une invitation exige aussi la fin de la Citadelle et d’au moins une enquête sur Thérum, Féros ou Novéria.
3. Avec Shepard homme, le choix peut réunir Ashley et Liara. Avec Shepard femme, il peut réunir Kaidan et Liara. Dans l’un des deux dossiers, choisissez **Proposer un rendez-vous** et laissez la réponse en attente.
4. Dans l’autre dossier, sélectionnez **Avouer mes sentiments**. Après confirmation, **Décision à trois** apparaît dans les deux raccourcis. Une simple amitié ou une note privée laisse la réponse à l’invitation initiale disponible.
5. Choisissez une personne ou **Rester amis tous les trois**. Le dialogue de Shepard précise la conséquence. **Pas maintenant** ou **Échap** laisse la décision en suspens. Après confirmation, écoutez les deux réponses et retrouvez-les dans chaque dossier.
6. Si une invitation reste ouverte, le dossier correspondant permet encore de l’accepter ou de la refuser. Seule l’acceptation établit un couple. Le refus maintient l’amitié jusqu’à la fin de la campagne. Une rupture est définitive.

| Fiche | Point vérifié |
| --- | --- |
| `CHC-romance-ashley` | Profil masculin, invitation, choix d’Ashley, engagement distinct et deuil après Virmire. |
| `CHC-romance-kaidan` | Profil féminin, déclaration de Kaidan, engagement, rupture et interruption si Kaidan ne revient pas. |
| `CHC-romance-liara` | Recrutement sur Thérum, attente d’une nouvelle mission, deux profils et liberté de refuser. |
| `CHC-conflit-amoureux` | Deux ordres de déclaration, décision depuis chaque dossier, trois issues, annulation et relecture. |

## Disponibilité et sauvegardes

Les échanges nécessitent la présence des personnes concernées sur le Normandy hors combat. Sur Virmire, une affectation suspend la conversation. Le retour d’un équipier vivant rétablit ses choix. En cas de décès, les échanges restent consultables et la discussion à trois disparaît. Liara peut toujours recevoir une réponse individuelle. La survie et le fait de former un couple restent des décisions distinctes.

Le [journal des échanges](../../src/companion-relations.js) garde son format `companionBonds.version = 1`. L’événement `confide` enregistre l’autre interlocuteur et l’apparence au moment de la déclaration. Il exige le même profil que l’invitation et la compatibilité des deux parcours. L’atelier peut modifier l’apparence ensuite. Les engagements et les questions déjà posées restent valables.

La résolution crée une seule entrée avec les deux personnes et le nombre de missions terminées. `choose` conserve l’invitation du dossier ouvert, `yield` celle de l’autre dossier et `neither` confirme les deux amitiés. À l’import, la campagne rejoue chaque étape dans son ordre et contrôle les personnes encore en vie à cette date. Le second dossier restitue sa propre réponse à partir du même événement. Les anciennes sauvegardes sans ces quatre nouveaux choix restent lisibles.

## Vérifications

Base `b596a85c75dbb6629991523ddfb743116dac66d5`. Le [guide du dépôt](../GAMEDEV_GUIDANCE.md) renvoie à `dialogue-systems`, `rpg`, `game-ui-ux` et `save-systems`. Le [test du lot](../../tests/lot35-liens.test.js) couvre également les changements d’apparence avant et après les déclarations, les imports incohérents, le double clic et la disparition d’un participant entre deux répliques.

```sh
node --test tests/companion-relations.test.js tests/companion-bonds.test.js tests/completion-narrative.test.js tests/advance-continuity.test.js tests/lot29-relations-ui.test.js tests/lot35-liens.test.js
npm run dev -- --host 127.0.0.1 --port 4335
```

Dans un autre terminal, lancez le [parcours Chromium](../../scripts/lot35-liens-browser.mjs).

```sh
GAME_URL=http://127.0.0.1:4335/ LOT35_LIENS_DIR=test-results/lot35-liens node scripts/lot35-liens-browser.mjs
```

Les 65 tests natifs passent sous Node 24.19.0. Le [relevé navigateur](qa/liens.json) indique les choix relus dans chaque sauvegarde et les empreintes des captures. Le moteur prépare les missions et les amitiés avant import. Chromium utilise les commandes publiques, une horloge pilotée, le clavier et le toucher émulé. La vérification porte sur les interactions et la lisibilité aux dimensions testées. Les [répliques](../../src/companion-bond-data.js) et le rythme des étapes sont propres à cette adaptation. Les scènes réutilisent les portraits existants. La mise en scène, le doublage et le rythme exact du jeu d’origine restent hors de ces quatre critères.

### Lecture à taille réelle

À 1 180 × 820, le [dossier de Liara](qa/liens-declarations.png) affiche sa déclaration, la conséquence des trois options et un cadre de sélection au clavier. Le [dossier d’Ashley](qa/liens-ashley.png) conserve le dernier échange et les trois précédents après Virmire. À 390 × 844, le [dossier de Kaidan](qa/liens-kaidan.png) montre les trois réponses au-dessus du pied de page. La note privée reste distincte et se lit en faisant défiler le dossier. Le parcours tactile s’effectue dans Chromium avec une fenêtre étroite. Il ne mesure pas les performances d’un téléphone.

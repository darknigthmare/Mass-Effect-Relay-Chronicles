# Les échos du Rayya · Le pèlerinage de Tali

Dans la campagne ME1, Tali cherche un présent pour la Flotte nomade. Shepard peut aider à reconnaître les appels échangés entre les unités geth. Cette mission facultative porte sur le choix `CHC-donnees-de-tali`. La preuve contre Saren remise à la Citadelle reste intacte.

## Retrouver les signaux

1. Après l’audience à la Citadelle, ouvrez le commando avec **C** à bord du Normandy. Sélectionnez **Parler à Tali** puis acceptez de repérer les transmissions.
2. Choisissez **deux mondes distincts** dans le tableau. Gagnez le premier combat de chaque secteur pour faire apparaître **Tali · Écho geth** à proximité. Vous pouvez aussi revenir après avoir terminé le secteur.
3. Approchez du repère et appuyez sur **E**. Lisez l’indice puis choisissez la transcription qui lui correspond. En cas d’erreur, vous pouvez réessayer ou repartir sans perdre vos relevés. Tali intervient sur place si elle accompagne Shepard, ou par liaison depuis le Normandy.
4. Suivez la collecte dans **J → Rapports**. Une fois les deux signaux obtenus, revenez à bord avant la fin de la campagne et sélectionnez **C → Rapporter les relevés**.

| Monde | Secteur | Indice |
| --- | --- | --- |
| Thérum | Raffinerie | La réponse inverse la cadence de la pompe. |
| Féros | Voie aérienne | Deux unités reprennent la même paire de notes. |
| Novéria | Garage | Un silence coupe la série de notes du moteur. |

## Décider du destin des relevés

Vous pouvez **reconsidérer** la réponse ou retourner au commando pour décider plus tard. La confirmation est définitive.

| Décision | Conséquence | Trace dans le lien de Tali |
| --- | --- | --- |
| Confier une copie à Tali | Tali pourra présenter les deux signatures à la Flotte. Les originaux restent à bord. | Confiance renforcée |
| Garder les données à bord | L’Alliance conserve seule les relevés. Tali cherchera un autre présent. | Réserve sur le partage |

**Relire la réponse** restitue la réaction de Tali. Celle-ci rejoint l’historique à la date relative du choix et préserve toute amitié existante. Aucune romance, note privée ou récompense n’est accordée automatiquement. Le journal et le bilan de fin rappellent les deux mondes et la conséquence.

## Sauvegarde et bilan

Le champ facultatif `taliData` apparaît dès l’acceptation. `fragments` conserve l’ordre des mondes visités où le premier combat a été gagné. `choice` et `after` restent nuls jusqu’à la confirmation. Le premier reçoit `shared` ou `withheld`, le second le nombre d’échanges déjà enregistrés dans le lien de Tali. Les anciennes parties sans ce champ restent lisibles. Un doublon, une source sans victoire ou une décision sans deux relevés invalide l’import.

L’export de fin inclut `taliDataReport` après confirmation. Le lecteur vérifie `choice`, `sharedWithTali`, `sources` et `relationship` à partir de la sauvegarde. La suite ME2 reste à développer et `continuationImplemented` demeure à `false`.

## Vérification

Les neuf tests de [la suite Tali](../../tests/lot36-tali.test.js) couvrent les six ordres possibles, les refus d’import, les deux décisions et la persistance même après 110 nouvelles entrées au journal.

```sh
node --test tests/lot36-tali.test.js
npm run dev -- --host 127.0.0.1 --port 4337 --strictPort
```

Avec ce serveur actif, exécuter dans un autre terminal la commande suivante. Le [script navigateur](../../scripts/lot36-tali-browser.mjs) utilise Chromium installé dans `/usr/bin/chromium` par défaut. La variable `PLAYWRIGHT_EXECUTABLE_PATH` permet d’indiquer un autre emplacement.

```sh
GAME_URL=http://127.0.0.1:4337/ LOT36_TALI_DIR=test-results/lot36-tali node scripts/lot36-tali-browser.mjs
```

Le [rapport navigateur](qa/tali.json) décrit deux parcours depuis [une partie préparée après Ilos](../../tests/helpers/campaign-links.js). Les déplacements interplanétaires et victoires passent par les fonctions de campagne. À chaque visite, le personnage démarre près du premier combat et rejoint le repère avec la navigation du moteur sous horloge pilotée. Les dialogues, l’erreur suivie d’une correction, l’annulation, la confirmation, la reprise, le journal et les deux téléchargements passent par l’interface. Ces parcours ne rejouent pas les combats ATB.

- Le partage associe Thérum et Féros avec Tali sur place. Voir le [signal](qa/tali-signal.jpg), le [choix](qa/tali-choix.jpg) et le [lien](qa/tali-lien.jpg).
- Le refus associe Novéria et Thérum avec Tali en liaison. Voir le [commando en fenêtre de 390 × 844](qa/tali-mobile.jpg) et le [rapport](qa/tali-rapport.jpg).

Cette adaptation condensée emploie trois énigmes textuelles et des dialogues originaux. Les avant-postes de l’affectation du jeu de référence et les séquences sonores restent hors de ce parcours. Les portraits existants sont réutilisés. La fiche `CHR-tali-zorah-nar-rayya` reste au stade **Prototype**. La comparaison de la tenue avec une capture du jeu de référence manque encore dans le [contrôle visuel](../qa/companion-combat-tali-art-report.json).

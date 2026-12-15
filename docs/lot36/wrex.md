# L’armure familiale et le choix de Wrex

Les fiches de décision `CHC-armure-de-wrex` et `CHC-conflit-de-wrex` suivent le même équipier entre le Normandy et Virmire. Le dénouement tient compte du rang investi dans les talents de dialogue, de la restitution et des autres recrues disponibles.

## Rendre l’armure

1. Recrutez Wrex à la Citadelle. Au retour sur le Normandy, ouvrez **C → Commando**. Pour lancer la recherche dès ce retour, affectez Wrex au groupe. Après Thérum, Féros ou Novéria, vous pourrez aussi commencer avec Wrex en réserve.
2. Choisissez **Wrex · L’armure familiale**. En acceptant, vous dépêchez une équipe au dépôt de Tuntau, sur la piste du collectionneur Tonn Actus.
3. Recoupez les archives ou suivez la balise. Les deux indices permettent d’identifier la caisse parmi trois livraisons. Une erreur donne un renseignement supplémentaire. Vous pouvez [relire le signal](qa/wrex-tuntau.jpg), changer de caisse ou revenir au commando.
4. La caisse à bord, choisissez **Wrex · Rendre l’armure**. Seule [la remise](qa/wrex-restitution.jpg) permet à Wrex d’évoquer ce souvenir pendant le désaccord. Si Wrex a survécu grâce à une autre décision, il est encore possible de rendre l’objet après Virmire et avant Ilos. La décision acquise reste inchangée.

Chaque étape réussie apparaît dans **J → Rapports** et crée une sauvegarde automatique. La pièce reste un héritage du clan. Ni l’équipement du commando ni les points d’expérience ne changent.

## Décider au camp du STG

Approchez de Kirrahe et appuyez sur **E**. Si les conditions de réconciliation manquent, il [prévient du danger](qa/wrex-avertissement.jpg). **Différer le départ** laisse le temps de revenir sur le Normandy. Une fois Ashley ou Kaidan affecté au STG, l’opération interdit ce retour jusqu’à l’extraction.

Wrex parle sur place ou en liaison suivant la composition du groupe. Les réponses affichent les conditions qu’il reste à remplir.

| Choix | Condition | Conséquence |
| --- | --- | --- |
| [Souvenir du clan](qa/wrex-family.jpg) | Armure rendue | Wrex accorde sa confiance à Shepard. |
| [Charme](qa/wrex-charm.jpg) | Rang 8 ou plus | Wrex renonce à défendre les recherches de Saren. |
| [Intimidation](qa/wrex-mobile.jpg) | Rang 8 ou plus | Wrex rejoint l’opération. |
| Besoin de renforts | Ni Garrus ni Liara recrutés | Wrex reste avec le commando. La perte est indisponible. |
| [Refus du compromis](qa/wrex-confirmation.jpg) | Au camp, avec Garrus ou Liara recruté | Vous pouvez encore annuler. La confirmation entraîne la mort de Wrex. |

Une simple amitié ou la réputation ne remplace aucun de ces prérequis. À l’entrée du périmètre, la confrontation peut être résolue pacifiquement. La confirmation de la perte exige de revenir au camp. Si Wrex meurt, le groupe est recomposé et ses échanges passés restent en mémoire. La décision ultérieure entre Ashley et Kaidan reste distincte.

## Persistance

Les nouvelles campagnes lancées depuis l’écran de création contiennent `wrexMission`. Le champ `armor` progresse de `null` à `requested`, `located`, `recovered` et `returned`. La piste `route` est conservée dès la localisation. Le résultat de Virmire occupe `missionDialogues.wrex`. Le lecteur vérifie les prérequis et la concordance avec les pertes. Après extraction, l’ordre des missions distingue un recrutement tardif de Liara. Les anciennes données ne datent pas précisément une arrivée de Garrus.

Les anciennes parties sans `wrexMission` gardent leurs réponses et leurs choix déjà effectués. Avant la confrontation, accepter la recherche active les nouvelles conditions. L’export de fin inclut `wrexMissionReport` quand un fait est connu. La lecture recalcule ce rapport depuis la sauvegarde. Le [journal](qa/wrex-journal.jpg) et la continuité consultable reflètent la perte éventuelle sans choisir de chef de clan pour la suite.

## Vérification

Les [treize tests](../../tests/lot36-wrex.test.js) couvrent entre autres les deux indices, les erreurs, les rangs 7 et 8 des deux talents, le groupe réduit, l’annulation, les sauvegardes historiques, les imports incohérents et le bilan.

```sh
node --test tests/lot36-wrex.test.js
npm run dev -- --host 127.0.0.1 --port 4337 --strictPort
```

Avec ce serveur actif, lancer le [contrôle Chromium](../../scripts/lot36-wrex-browser.mjs) dans un autre terminal.

```sh
GAME_URL=http://127.0.0.1:4337/ LOT36_WREX_DIR=test-results/lot36-wrex node scripts/lot36-wrex-browser.mjs
```

Le [rapport de contrôle](qa/wrex.json) reprend les cinq issues. Les [parties préparées](../../tests/helpers/lot36-wrex.js) avancent avec les transactions de campagne. Le navigateur importe les sauvegardes, joue la quête et les réponses, vérifie la reprise et consulte le journal. Le script contrôle ensuite chaque export final par les fonctions natives. Les combats ATB et les trajets jusqu’au camp ne sont pas rejoués dans cette vérification.

## Références et limites

- Le [guide PC Prima des affectations d’équipiers](https://primagames.com/eguides/mass-effect-pc-eguide/walkthrough/spectre-assignments-miscellaneous-assignments/squad-member-assignments) documente la piste familiale, le collectionneur, Tuntau et la possibilité d’y aller dès la sortie de la Citadelle avec Wrex. Son résumé et son développement indiquent des délais différents pour le dialogue à bord. L’adaptation ouvre la piste au groupe de réserve dès le premier des trois mondes accomplis.
- Le [guide PC Prima de Virmire](https://primagames.com/eguides/mass-effect-pc-eguide/walkthrough/spectra-assignments-virmire-and-citadel-lockdown/virmire-assignments) précise les deux seuils de huit rangs, l’effet de la restitution et l’exception de recrutement.

L’intervention radio, les indices et les répliques sont originaux. Tuntau n’a ici ni terrain explorable, ni affrontement, ni décryptage de la base. Les différentes mises en scène de la mort sont condensées en un choix suivi d’un rapport. Les portraits et modèles existants restent inchangés. La fiche de personnage `CHR-urdnot-wrex` demeure au stade **Prototype**.

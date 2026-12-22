# Lot 29 — De la bibliothèque à l’essai tactique

Dans **Library Edition**, ouvrir l’un des quatre numéros de **Redemption**, puis **Essai tactique**. Choisir **Préparer cette chronique**, garder Liara et Feron ou choisir un seul membre. **Enregistrer la chronique** conserve la préparation dans la période `RED/red`. Le bouton **Reprendre la chronique enregistrée** retrouve cette même préparation depuis les quatre numéros.

Le [sommaire des deux volumes](../../src/comic-library.js) regroupe 34 unités. Un seul essai ATB est disponible parmi leurs périodes, `red-liara-feron`. Il utilise deux mannequins d’exercice. La bibliothèque n’ajoute aucune rencontre aux autres récits. Les périodes ambiguës restent à choisir. Une fiche documentaire, en particulier la référence à Discovery hors des deux volumes, ne donne aucun combattant à Redemption.

| Fiche | Contrôle effectué |
| --- | --- |
| `LIB-SYS-GROUP` | Les deux ordres du duo et les deux préparations en solo retrouvent les mêmes places dans la liste, les fiches et le combat après sauvegarde. Les doublons et les membres étrangers sont refusés. Les places correspondent à l’ordre de formation. Il n’y a pas de coordonnées tactiques dans cet essai. |
| `LIB-DOMAIN-ALLY_MOVES` | Les profils [Liara et Feron](../../src/universe-actors.js) du récit donnent accès à six commandes ATB communes. Les commandes restent identiques après export et reprise. Aucun pouvoir personnel supplémentaire ni recrutement de campagne n’est déduit de la galerie. |
| `LIB-SYS-ATB` | Les noms, jauges, renseignements sur les cibles, état de pause, journal et résultat figurent dans le [rendu des Chroniques](../../src/universe-ui.js). Un tir peut être remplacé avant validation de sa cible sans dépenser la jauge. La pause désactive les cibles. La vitesse de [l’horloge de combat](../../src/chronicle-tempo.js) est indépendante du mode Attente ou Actif et revient à × 1 au prochain essai. |

## Vérification native

Depuis la base `06a3dc20732506213d69cbdc59f27cd68739392b`, les [six essais dédiés](../../tests/library-chronicles.test.js) passent sous Node 24.19.0. Le contrôle élargi passe également, avec 44 tests sur 44.

```sh
node --test tests/library-chronicles.test.js tests/comic-library.test.js tests/comic-library-appearances.test.js tests/comic-library-preferences.test.js tests/chronicle-battle-mode.test.js
```

Les tests jouent douze combats avec les commandes du moteur, sans module audio. Chaque combinaison Attente ou Actif et × 0,5, × 1 ou × 1,5 est rejouée deux fois avec les mêmes décisions. Les douze victoires prennent trente secondes de temps simulé. La seule modification de la chronique est l’enregistrement de l’essai réussi. La page consultée et le passage à la page suivante restent identiques. Le test vérifie le balisage HTML et le moteur. Il ne mesure ni la latence réelle du navigateur ni l’accessibilité avec un lecteur d’écran. Cet essai indépendant ne rejoue aucune mission du récit.

# Périmètre du suivi de production

État du lot 28, le 14 décembre 2026. Le point de départ est `9d5346303b2ca2e29c4f8e740e6b0ab85a431ad7`. Les compteurs d’usage incluent les raccordements du lot 28. Cinq fiches P1 de pouvoirs passent de Défini à Prototype. Le nombre de critères ouverts reste inchangé.

**403 critères validés sur 6 711** donnent 6,0 % après arrondi à une décimale. Ce taux mesure la clôture des fiches enregistrées. Il ne permet d’estimer ni le temps de production restant, ni la part de l’univers entièrement jouable, ni la fidélité visuelle.

Le [tableau d’avancement](avancement.md) ventile les résultats par catalogue et catégorie. Dans le [classeur](Progression_Relay_Chronicles.xlsx), ouvrir **Fiches**, sélectionner **P0** et exclure **Validé** pour obtenir les **537 priorités ouvertes**, dont 472 au statut Défini et 65 au statut Prototype. Les filtres modifient les lignes affichées. Les tableaux de synthèse conservent le périmètre complet.

## Une fiche par identifiant

Le [catalogue principal](../content-catalog.json) contient 1 385 fiches. Son code de rattachement est ME1. Son champ `episode` répartit les lignes entre ME1 (1 323), ME2 (33), ME3 (24) et TRANSVERSE (5). Déplacer les fiches selon cet épisode changerait les résultats par œuvre.

Les 27 [catalogues complémentaires](../universe/catalogs/) apportent 5 326 autres identifiants. Les codes suivent le [manifeste](../universe/manifest.json), par exemple CON pour `CONVICTION.json`. Le classeur compare chaque identifiant, code de rattachement, priorité, statut et catégorie au [registre du jeu](../../src/universe-data.js). Les regroupements utilisent [les règles de l’écran de suivi](../../src/production-progress.js). Les 27 catégories sont celles de l’ensemble des catalogues.

La feuille **Sources** réunit 454 identifiants et 419 URL non vides distinctes, sans normalisation. La référence interne `PROJECT` n’a pas d’URL. Une référence commune à plusieurs fiches peut documenter un fait sans valider son adaptation. Parmi les 1 708 fiches marquées `fact` dans le registre du jeu, 43 sont au statut Validé. Les critères de contrôle et de conception peuvent également être validés.

### Fichiers et visuels

L’état de la ressource est renseigné dans le catalogue principal. Les 5 326 champs vides des compléments restent sans qualification. La feuille **Ressources** croise cet état avec le statut de la fiche. Ainsi, parmi les 220 fiches validées du principal, 87 citent une ressource au statut Prototype et 67 une ressource À produire. Aucune des 1 385 ressources suivies par ce champ ne porte le statut Validé.

La feuille **Chemins** reprend chaque association déclarée et vérifie que le fichier existe dans le dépôt.

| Champ de la fiche | Associations | Chemins distincts dans ce champ |
| --- | ---: | ---: |
| `assetPath` non vide | 486 | 84 |
| `implementationPaths` | 3 650 | 198 |
| `evidence` | 4 533 | 394 |

Un même chemin peut apparaître dans plusieurs champs. Le compteur technique de [l’audit de fidélité](../../scripts/audit-fidelity.mjs) porte sur `assetPath`, qui comprend aussi du code. Les trois fiches historiques `SYS-creation-de-shepard`, `SYS-sauvegarde-manuelle` et `SYS-codex` ont un chemin associé et un statut Validé sans liste `evidence`. La présence du fichier ne prouve ni l’exécution du test, ni une revue artistique.

## Chroniques et Simulation

Ces vues utilisent des identifiants du catalogue. **Aucun des chiffres suivants ne s’ajoute aux 6 711 fiches.**

Le registre fournit 48 couples œuvre et période pour 24 œuvres. BLA, LIB, ME4 et CUT restent sans période. Le champ `availability` est non vide sur 1 622 fiches, y compris des documents. Pour chaque couple, le générateur interroge les quatre listes des [Chroniques](../../src/chronicles.js) et compte les identifiants distincts au sein de chacune. Il obtient 25 scénarios, 16 lectures, 41 briefings de bandes dessinées et 9 missions de terrain en bande dessinée.

- Le [registre des acteurs](../../src/universe-actors.js) marque 42 profils jouables sur 447. Ce nombre décrit les profils proposés dans les scénarios.
- Le [registre des équipements](../../src/universe-equipment.js) indique `runtimeSupported` pour 107 entrées sur 224, dont 79 armes, 25 armures et 3 modifications.
- La feuille **Pouvoirs** part des 198 identifiants du [catalogue des pouvoirs](../../src/universe-powers.js). Les 76 correspondances explicites sont croisées par `catalogId` avec `getUniversePowerUsage()`. Les profils proposent 73 identifiants pour 38 actions distinctes. Les trois associations seules sont `ME3-POW-DOMINATE`, `ME3-POW-AMMO-WARP` et `MEA-POW-SINGULARITY`. Plusieurs œuvres peuvent partager une action adaptée.

Les fiches `ME2-POW-ADRENALINE`, `ME2-POW-NEURAL`, `ME2-POW-GETH-SHIELD`, `ME3-POW-ADRENALINE` et `ME3-POW-DEFENSE-MATRIX` portent à 83 le nombre de pouvoirs au statut Prototype. Les 115 autres sont au statut Défini. Les cinq fiches figurent dans l’onglet Pouvoirs des classeurs [ME2](../universe/outputs/relay-chronicles-20261022/Mass_Effect_2_Production.xlsx) et [ME3](../universe/outputs/relay-chronicles-20261022/Mass_Effect_3_Production.xlsx). Les réserves sur les valeurs d’origine, les animations et la fidélité sont maintenues.

Les 83 prototypes comprennent 17 pouvoirs du catalogue principal et 66 des 73 pouvoirs proposés dans les Chroniques. Les sept autres pouvoirs proposés restent au statut Défini. Dans **Pouvoirs**, filtrer sur **Proposé** et **Défini** pour retrouver `CHARGE`, `TACTICAL` et `TECH-ARMOR` de ME2 et ME3, ainsi que `ME3-POW-NOVA`. Leurs critères et leurs preuves restent à examiner séparément.

La feuille **Simulation** interroge [les trois lots](../../src/expansion.js) avec `canRunExpansionEntry` pour chaque couple œuvre et période. Un exercice compte une fois si au moins un appel renvoie `ok` avec la graine 17, la difficulté `normal` et le profil `constraints.editionProfile` ou `standard` par défaut. Les 302 champs `simulation` renseignés ne suffisent pas à établir cet accès.

| Lot | Dossiers | Exercice partiel accessible | Consultation seule dans ces conditions |
| --- | ---: | ---: | ---: |
| 1 | 200 | 145 | 55 |
| 2 | 176 | 97 | 79 |
| 3 | 122 | 38 | 84 |
| **Ensemble** | **498** | **280** | **218** |

Parmi les 280 exercices accessibles, 248 passent avec le profil standard, 30 avec Legendary et 2 avec Deluxe. Les fiches correspondantes restent réparties entre Défini (175) et Prototype (105). Le contrôle d’accès ne lance aucune partie.

## Armax, Nacre et Combat 2D

Le registre Armax commence par les 326 identifiants du [lot 22](../armax/lot22/production-catalog.json). Le générateur applique par identifiant les champs `changes` des lots [23](../armax/lot23/production-catalog-delta.json), [24](../armax/lot24/production-catalog-delta.json), [25](../armax/lot25/production-catalog-delta.json), [26](../armax/lot26/production-catalog-delta.json) et [27](../armax/lot27/production-catalog-delta.json), dans cet ordre. Une fiche compte une fois si sa liste `assetFiles` contient au moins un fichier. Tous les chemins cités sont vérifiés. Les variantes et essais écartés ne créent aucune fiche.

| Périmètre Armax | Fiches | Image candidate | Sans image | Fidélité 1:1 validée |
| --- | ---: | ---: | ---: | ---: |
| Historique | 216 | 171 | 45 | 0 |
| Nacre | 110 | 110 | 0 | 0 |
| **Ensemble** | **326** | **281** | **45** | **0** |

Les 45 manquants comprennent 24 personnages, 16 costumes, 4 armes et 1 accessoire. Filtrer **Image → Manquante** dans **Armax** donne 5 P0, 37 P1 et 3 P2. Les [204 critères documentaires du guide](../armax/bible/guide-coverage-2026-11-27.json) couvrent 68 sections et incluent les 90 critères historiques. Ils ont une unité distincte des fiches illustrées.

Les [10 combattants](../../DLC/LesDettesDeNacre/nacre_roster_design.json) et les [100 éléments du monde](../../DLC/LesDettesDeNacre/nacre-world.json) correspondent exactement aux 110 identifiants de Nacre dans Armax. Les cinq groupes de vingt sont les arènes, ennemis, boss, accessoires et familles d’effets. Les 110 fiches portent `prototypeImplementedInCode` depuis le lot 24. Cet indicateur décrit un raccordement partiel, sans certification d’animation ni de kit complet. Les indicateurs des documents de conception décrivent leur état initial.

La feuille **Nacre** suit séparément les [80 demandes de ressources des combattants](../../DLC/LesDettesDeNacre/nacre_fighter_asset_requirements.json). Dix chemins explicites ont un fichier sous `public/`. L’absence de chemin pour les 70 autres demandes empêche cette vérification. Les cinq couches par arène donnent 100 couches de parallaxe prévues. Le décompte porte sur les descriptions.

La feuille **Combat 2D** conserve le [registre historique](../combat-2d/production.json) avec 11 ressources au statut Prototype et 36 demandes au statut Défini, dont 21 P0, 11 P1 et 4 P2. Les livraisons de lots successifs peuvent couvrir des sujets communs. Les totaux restent séparés.

## Recalcul et vérification

Depuis la racine, avec Node 24, Python 3.10 ou plus récent et `openpyxl==3.1.5`, les deux commandes suivantes vérifient les rapports et le classeur sans les réécrire.

```sh
npm run progress -- --check
python3 scripts/build-lot28-workbook.py --check
```

Le [générateur du classeur](../../scripts/build-lot28-workbook.py) recalcule aussi les annexes en interrogeant le code local. Il relit les cellules produites et compare les composants XML à ceux du fichier livré. Le classeur contient les valeurs calculées, sans macro ni connexion externe. Pour produire un nouvel export dans ce même périmètre, lancer `npm run build:universe`, puis `npm run progress` et `python3 scripts/build-lot28-workbook.py`. Les feuilles de lots antérieurs restent indépendantes.

### Export des deux catalogues modifiés

Les deux classeurs complémentaires ont été reconstruits depuis un répertoire temporaire avec le moteur d’édition `@oai/artifact-tool`. La [procédure des classeurs de l’univers](../universe/README.md#régénération) précise les prérequis et le chemin absolu à utiliser.

```sh
"$CODEX_PRIMARY_RUNTIME_NODE" /chemin/du/depot/scripts/build-universe-workbooks.mjs --ids ME2,ME3 --no-render
```

Les commandes suivantes s’exécutent à la racine du dépôt, une fois les fichiers de preuve stabilisés.

```sh
python3 scripts/verify-universe-workbooks.py
python3 scripts/package-universe-workbooks.py
python3 scripts/package-universe-workbooks.py --check
```

Le [contrôle des 27 classeurs](../universe/qa/verification.json) couvre 756 feuilles, 101 194 cellules de fiches et les 8 856 valeurs en cache des formules, sans erreur de cellule. Les 25 classeurs hors ME2 et ME3 gardent leurs empreintes antérieures. Le contenu de [l’archive](../universe/outputs/relay-chronicles-20261022/Mass_Effect_Universe_27_Classeurs.zip) a été rapproché du [manifeste](../universe/manifest.json).

Des preuves de code ont changé pendant l’export. Les rapports [ME2](../universe/qa/ME2.json) et [ME3](../universe/qa/ME3.json) conservent la date de génération et indiquent séparément la date de revérification des preuves (`proofsRecheckedAt`). Les listes recalculées par [`checkDeclaredProofs`](../../scripts/universe-workbook-tools.mjs) concordent avec celles de l’audit Python. L’option `--no-render` ne produit aucun aperçu. Ce contrôle ne constitue pas une nouvelle revue visuelle des 27 classeurs.

**Contrôle visuel ciblé du 14 décembre 2026.** Sur des copies temporaires des deux exports vérifiés par empreinte, LibreOffice a rendu en PDF les plages `Dashboard!A1:M42` et les colonnes A à F de `Pouvoirs` pour les lignes 23, 26 et 29 de ME2 et 26 et 44 de ME3. Les quatre pages montrent les cinq identifiants et statuts Prototype sans coupure. Chaque tableau de bord compte 27 pouvoirs au statut Prototype, sur 34 pour ME2 et 48 pour ME3. Le compteur « Intégrés » en haut additionne Intégré et Validé, ce qui explique les trois validations de ME2 incluses dans ce compteur. Cette lecture couvre seulement les plages indiquées. Les exports livrés restent inchangés.

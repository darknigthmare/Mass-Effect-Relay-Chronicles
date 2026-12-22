# Lot 31 · Missions et coordination ATB

Les 28 catalogues passent de [469 critères validés](../lot30/avancement.md) à **512 sur 6 711 (7,6 %)**. Les 43 nouveaux critères se répartissent entre 7 quêtes et 2 choix du principal, 23 systèmes de jeu dans les Chroniques et 11 repères documentaires. **17 catégories supplémentaires atteignent 100 %**, soit 47 sur 725.

[Bilan des 28 catalogues](avancement.md) · [Classeur filtrable](Progression_Relay_Chronicles.xlsx) · [Données JSON](statistiques.json) · [Méthode](perimetre.md)

## Évolution par catégorie sur les 28 catalogues

| Catégorie | Avant | Maintenant | Gain |
| --- | ---: | ---: | ---: |
| Systèmes | 105/275 | 128/275 | +23 |
| Connaissances | 95/236 | 106/236 | +11 |
| Quêtes principales | 40/312 | 47/312 | +7 |
| Choix | 17/257 | 19/257 | +2 |

Le [registre en jeu](qa/registre.png) affiche 47 domaines validés et 45 en cours. Les 633 autres domaines ne comptent encore aucune fiche validée. Certains ont déjà des prototypes.

Le tableau regroupe les résultats des 28 catalogues. Les chiffres par récit et par jeu sont dans le [bilan détaillé](avancement.md). Les priorités P0 passent de 270 à 277 validations sur 787, soit 35,2 %.

## À jouer

- **Campagne** · Recueillir les [témoignages du quai d’Eden Prime](commando.md), enquêter au [poste des laboratoires de Novéria](mission.md), préparer la mission au camp de Virmire puis décider de [l’extraction et du départ vers Ilos](deuil.md). Les décisions s’inscrivent dans les sauvegardes existantes. Un [parcours ATB complet](campagne.md) relie les huit chapitres.
- **Chroniques → Coordination ATB** · Tenir quatre signaux sur cinq avec un groupe adapté au dossier. Les [42 exercices](coordination.md) comprennent un studio fictif isolé avec deux choix de montage. Les onze catégories Systèmes concernées sont entièrement validées sur leurs critères actuels.
- **Chroniques → Library Edition → Lecture** · Consulter [onze repères](reperes.md) dans le répertoire croisé. Les catégories Connaissances de Redemption, Blasto, He Who Laughs Best, Invasion, Incursion et Inquisition sont complètes. Les détails de ces onze notices restent marqués **À vérifier**.

![Coordination et préparation des ordres](qa/coordination-duo.png)

## Ce qui reste ouvert

- Le principal atteint **245 validations sur 1 385**. La catégorie Quêtes principales compte 39 validations sur 63. Parmi les 42 identifiants commençant par QST, 39 sont validés. Il manque la route de Novéria, la poursuite sur Ilos et l’assaut final de la Citadelle. Vingt et une fiches de la même catégorie portent d’autres identifiants et restent ouvertes.
- Les contrôles qualité du principal restent à **61/64**. La [revue de l’échelle](echelle.md) explique la correction de la marche et les réserves sur les références de taille. Les deux vérifications restantes de Library Edition exigent encore une confrontation aux éditions concernées.
- Il reste **6 199 fiches ouvertes**, dont 510 P0, 5 575 P1 et 114 P2. Le principal et les compléments utilisent le même décompte par critère. Aucun pourcentage ne certifie une reproduction visuelle.

## Reproduire les contrôles

Le [rapport de vérification](qa/verification.json) précise la révision, les tests du moteur, le contrôle du registre en production et les exports vérifiés. Les guides individuels indiquent quand les sauvegardes préparées ou le mode de développement ont servi au test.

Les [preuves du principal](../qa/lot31-principal.json), des [exercices](../qa/lot31-coordination.json) et des [repères](../qa/lot31-reperes.json) relient chaque changement de statut à un critère précis. Les empreintes décrivent les fichiers du lot. Depuis cette révision, utiliser un nouveau répertoire temporaire pour le contrôle du classeur principal.

```sh
node scripts/lot31-main-workbook.mjs --output /tmp/relay-31-controle --check
node scripts/lot31-reviews.mjs reperes --check
node scripts/lot31-reviews.mjs coordination --check
npm run build:universe -- --check
npm run progress -- --check
npm run progress:workbook -- --check
```

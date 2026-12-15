# Continuité des onze récits dessinés

Les onze fiches `*-CNT-NO-CUT` demandent de contrôler la provenance de toute future attribution **Coupé attesté** ou **Concept abandonné**. La construction du registre bloque les ajouts non documentés. Aucun retrait ni concept inédit n’a été reconnu dans ce lot.

Chaque récit atteint **2 critères de continuité sur 2**. Cette mesure concerne le classement des informations. Les identifiants, natures, sources, périodes, disponibilités et choix de lecture sont conservés. Par exemple, Conviction conserve ses 68 fiches et aucune ne prend la nature **Établi**.

## Contrôle du registre

Le [constructeur](../../scripts/build-universe-runtime.mjs) identifie les récits par le manifeste et les périodes de référence. Le [contrôle](../../src/comic-integrity.js) s’applique aussi aux deux anthologies et au film fictif Blasto, dont la période reste fermée. Library Edition conserve son [contrôle indépendant](../../scripts/library-integrity.mjs).

Pour accepter une attribution, il faut d’abord examiner une source primaire qui identifie précisément le passage. Le relevé indépendant du catalogue, dans `reviews`, doit préciser l’œuvre, le titre, la fiche, sa formulation, sa nature et le repère exact. Le champ `primary` reprend l’identifiant, l’URL HTTPS, le titre, le type de source et sa portée. Le contrôle vérifie ces champs contre la source citée par la fiche et refuse les identifiants de source ambigus. Un indicateur de validation placé par la fiche elle-même reste sans effet.

Le contrôle repère aussi les catégories contradictoires entre `nature` et `canonLevel` et certaines formulations explicites dissimulées sous un autre statut dans les champs du registre. Ce vocabulaire limité peut signaler une mention ambiguë et laisser passer une paraphrase. Une vérification humaine de l’original reste nécessaire. Même un retrait documenté reste exclu des faits historiques et des événements jouables.

## Relevé du 15 décembre 2026

Les [tests](../../tests/lot33-continuite.test.js) examinent les 1 284 fiches des onze catalogues. Les 63 sources comptées sont des entrées bibliographiques. Les pages externes et les ouvrages physiques n’ont pas été consultés pour ce contrôle.

| Récit | Fiches | Sources | Référence utilisée dans les essais de refus |
| --- | ---: | ---: | --- |
| Redemption | 117 | 9 | RED-S-BOOK |
| Evolution | 122 | 6 | EVO-S-BOOK |
| Invasion | 117 | 6 | INV-S-BOOK |
| Homeworlds | 171 | 6 | HOM-S-BOOK |
| Foundation | 249 | 18 | FOU-S-VOL1 |
| Incursion | 64 | 3 | INC-S-PAIR |
| Inquisition | 63 | 2 | INQ-S-PAIR |
| Conviction | 68 | 2 | CON-S-WIKI |
| Blasto | 82 | 3 | BLA-S-BOOK |
| He Who Laughs Best | 71 | 2 | HWB-S-OMNI2 |
| Discovery | 160 | 6 | DIS-S-BOOK |

Chaque référence du tableau a été associée à une affirmation fictive dans deux champs et pour deux natures. Le contrôle refuse les 44 cas. Une preuve fictive concordante vérifie séparément la comparaison des champs. Le test intégré introduit une contradiction dans une copie temporaire de `CONVICTION.json`, constate l’échec du constructeur puis retrouve le registre d’origine après restauration de la copie.

Le [rapport par critère](../qa/lot33-continuite.json) identifie le commit de départ, les fichiers contrôlés et les 16 tests ciblés. Les 35 tests de la suite élargie incluent ces 16 tests. Pour reproduire le contrôle après régénération des exports du lot, depuis la racine du dépôt, exécuter les commandes suivantes.

```sh
node --test --test-reporter=tap tests/lot33-continuite.test.js
node --test tests/lot33-continuite.test.js tests/continuity-data.test.js tests/library-directory.test.js tests/production-progress.test.js
node scripts/lot33-reviews.mjs continuite --check
npm run build:universe -- --check
```

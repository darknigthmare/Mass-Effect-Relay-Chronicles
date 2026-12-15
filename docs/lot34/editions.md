# Lot 34 · Distinguer les annonces et les exemplaires de Library Edition

Treize fiches du [catalogue Library Edition](../universe/catalogs/LIB.json) portent le statut de production **Validé** et une provenance **À vérifier**. Elles recensent la collection, dix rapprochements de récits, une galerie de couvertures et des croquis. Une correspondance entre deux index permet de retrouver un titre. La page de ce titre dans le relié reste à relever.

Sur la base `e6208ff`, la modification du champ `nature` suffisait à rendre chacun de ces treize repères factuel dans le registre. En l’absence de ce champ, la valeur historique `canonLevel = Confirmé` produisait le même résultat. Le [contrôle de la bibliothèque](../../scripts/library-integrity.mjs) refuse désormais ces deux reclassements lors de la construction du registre. Une mention de preuve dans la fiche elle-même ne suffit pas.

## Les cinq affirmations bibliographiques conservées

| Notice | Portée de l’affirmation | Fiches |
| --- | --- | --- |
| [Random House, printemps 2015, page PDF 103](https://edelweiss-assets.abovethetreeline.com/RH/uploads/RHBlueClientSpring15.pdf#page=103) | Annonce du volume 2, ISBN 9781616556365, de *Foundation* et d’annotations | `LIB-REF-VOL2`, `LIB-BONUS-ANNOTATIONS` |
| [Omnibus 1](https://www.penguinrandomhouse.com/books/552808/mass-effect-omnibus-volume-1-by-various/) | Les quatre premiers arcs de cette édition | `LIB-EDITION-OMNI1` |
| [Omnibus 2](https://www.penguinrandomhouse.com/books/556082/mass-effect-omnibus-volume-2-by-jeremy-barlow/) | *Foundation*, *Blasto* et le récit du Free Comic Book Day dans cette édition | `LIB-EDITION-OMNI2` |
| [The Complete Comics](https://digital.darkhorse.com/books/7bcdbde713b746338287bb0d74350bac/mass-effect-the-complete-comics) | Présence de *Discovery* dans cette autre compilation | `LIB-EDITION-COMPLETE` |

Le contrôle compare les identifiants, les libellés, la description, les conditions, le repère et les renseignements de la source à un relevé conservé séparément. Les cinq énoncés reprennent les notices consignées dans le dépôt. Le numéro 103 désigne la page du catalogue Random House. Les pages et les dates des exemplaires demeurent inconnues. Les [observations du lot 30](../lot30/archives.md) détaillent les divergences des notices.

Pour modifier un énoncé établi, il faut réexaminer sa référence et mettre à jour le relevé correspondant. Un ajout concernant le contenu d’un relié nécessite de relever l’édition autorisée, son ISBN et les pages examinées. Les tests vérifient les champs documentaires utilisés pour le classement. Ils ne lisent ni le contenu des sites ni celui des volumes.

## Vérification

Le 15 décembre 2026, sous Linux avec Node 24.19.0, les 77 tests ciblés ont réussi. Les [quatre nouveaux tests](../../tests/lot34-library.test.js) couvrent notamment les 26 reclassements, les changements de notice et les sources ambiguës. Dans une copie temporaire des 28 catalogues, attribuer le sommaire du volume 2 à une notice de l’Omnibus 2 interrompt la génération. Restaurer le catalogue d’origine reproduit exactement le registre.

```sh
node --test tests/lot34-library.test.js tests/lot30-archives.test.js tests/lot33-continuite.test.js tests/library*.test.js tests/comic-library*.test.js
npm run build:universe -- --check
```

Les deux critères `LIB-DOMAIN-QA` et `LIB-QA-SOURCE` restent ouverts. Aucun exemplaire n’a été examiné durant ce contrôle. Le bilan demeure **15/17** pour les contrôles qualité de cette collection.

# Library Edition · Une entrée par récit

Dans **Chroniques → Library Edition → Lecture**, ouvrir **Apparitions par récit**. Les deux sommaires de travail répertorient **10 récits et 34 unités**. Le relevé donne **31 renvois** vers ces récits, dont **15 documentés et 16 à vérifier**. Chaque couple récit et édition compte une fois. Un recueil de quatre numéros donne donc un renvoi vers quatre unités. Les fascicules de série restent des unités dans ce décompte.

Pour essayer, marquer *Incursion*, puis ouvrir ce récit depuis le duo numérique. Revenir par **Library Edition** et suivre son renvoi dans le recueil *Evolution*. La même fiche garde le marque-page et l’état de consultation. Au retour, le focus retrouve le renvoi. Dans chaque volume, **Unités et repères** détaille les éditions associées à chaque numéro ou récit court.

## Récits et contrôles

| Volume | Récit | Portée | Renvois | Déduplication | Comparaison des catalogues |
| --- | --- | --- | ---: | --- | --- |
| 1 | Redemption | #1–4 | 3 | `LIB-DEDUP-RED` | `LIB-QA-RED` |
| 1 | Evolution | #1–4 | 3 | `LIB-DEDUP-EVO` | `LIB-QA-EVO` |
| 1 | Invasion | #1–4 | 3 | `LIB-DEDUP-INV` | `LIB-QA-INV` |
| 1 | Homeworlds | #1–4 | 3 | `LIB-DEDUP-HOM` | `LIB-QA-HOM` |
| 1 | Incursion | Récit court | 3 | `LIB-DEDUP-INC` | `LIB-QA-INC` |
| 1 | Inquisition | Récit court | 3 | `LIB-DEDUP-INQ` | `LIB-QA-INQ` |
| 1 | Conviction | Récit court | 2 | `LIB-DEDUP-CON` | `LIB-QA-CON` |
| 2 | Foundation | #1–13 | 5 | `LIB-DEDUP-FOU` | `LIB-QA-FOU` |
| 2 | He Who Laughs Best | Récit FCBD 2013 | 3 | `LIB-DEDUP-HWB` | `LIB-QA-HWB` |
| 2 | Blasto: Eternity is Forever | Récit autonome | 3 | `LIB-DEDUP-BLA` | `LIB-QA-BLA` |

Les cinq règles nouvellement couvertes concernent *Evolution*, *Incursion*, *Inquisition*, *Conviction* et *Foundation*. Le duo numérique réunit deux récits indépendants. Les trois recueils de *Foundation* renvoient aux numéros #1–4, #5–8 et #9–13. Ils ouvrent respectivement #1, #5 et #9. Les treize unités sont celles du sommaire et de l’Omnibus 2. *Discovery*, accessible depuis **Éditions liées**, reste hors du décompte. Les quatre notices de bonus restent séparées. *Blasto* conserve son statut de fiction interne.

## Portée des vérifications

Les dix contrôles de sommaire comparent le titre et la portée indiqués dans `LIB` au catalogue de chaque œuvre. La comparaison porte sur le numéro de volume proposé, les numéros dans l’ordre du relevé, la présence des notices de bonus et une seule ligne par unité. L’ordre physique des pages, les titres des récits courts effectivement inclus et le contenu des bonus restent à vérifier sur exemplaire. Les champs de pagination restent vides. Aucune consultation intégrale d’un volume n’a été effectuée pour ce contrôle.

Les 16 réserves visibles se répartissent ainsi.

- Les dix rattachements détaillés aux deux volumes conservent la mention **À vérifier** de `LIB-S-WIKI`. L’annonce officielle du volume 2 cite *Foundation* et les annotations.
- L’identification des deux récits courts du recueil *Evolution* reste à confirmer d’après `INC-S-EVOBOOK`. Le titre du récit court du recueil *Invasion* reste à confirmer d’après `CON-S-INVBOOK`.
- La notice `INV-S-BOOK` ne précise pas la portée exacte en numéros du recueil *Invasion* dans le catalogue. Pour *Foundation*, `FOU-S-VOL1` précise les numéros du premier recueil. La répartition des deux suivants provient de `FOU-S-SERIES` et reste à confirmer.

Les identifiants du type `story:INC` regroupent les renvois. Les préférences personnelles continuent d’enregistrer l’œuvre ou l’unité, par exemple `INC` ou `FOU:5`. Les alias d’édition sont refusés comme identifiants de sauvegarde. Le relevé ne crée ni mission ni récompense.

## Reproduire les essais

Les essais ont pour base `06a3dc20732506213d69cbdc59f27cd68739392b`. Les 32 tests de bibliothèque sont passés. La suite élargie aux Chroniques et à la continuité a réussi ses 109 tests, y compris ceux de la bibliothèque. Les comparaisons utilisent `docs/universe/catalogs/LIB.json` et les dix catalogues propriétaires, dont `CONVICTION.json` pour le code `CON`.

À partir de la racine du projet, exécuter les tests puis servir le build temporaire.

```sh
node --test tests/comic-library*.test.js
node --test --test-concurrency=1 tests/comic-*.test.js tests/chronicles.test.js tests/continuity*.test.js
node node_modules/vite/bin/vite.js build --outDir /tmp/library-lot29-ui
python3 -m http.server 4395 --bind 127.0.0.1 --directory /tmp/library-lot29-ui
```

Dans un autre terminal, exécuter le parcours avec Chromium.

```sh
GAME_URL=http://127.0.0.1:4395/ LOT29_QA_DIR=/tmp/library-lot29-qa \
  PLAYWRIGHT_EXECUTABLE_PATH=/usr/bin/chromium node scripts/lot29-library-browser.mjs
```

Le parcours utilise les commandes publiques et le sélecteur de fichiers du jeu. Il importe une sauvegarde ME1 initiale créée avec `newGame`, compare son empreinte après les visites et contrôle les préférences après rechargement. Le script écrit `library.json` et les captures locales `library-*.png` dans le dossier indiqué.

Le [rapport Chromium](qa/library.json) détaille les 13 contrôles réussis sur le build de production temporaire `index-DLwjL9xZ.js`. Les 31 destinations et les retours au bon renvoi ont été vérifiés. Le relevé associe 101 références d’édition aux 34 unités uniques. Après rechargement, la reprise ouvre *Foundation* #5 et la sauvegarde ME1 conserve la même empreinte.

Les captures locales à 1 280 × 900 et à 390 × 844 ont servi à vérifier le cadre de focus, les mentions de provenance et la lisibilité des renvois. Les gestes tactiles sont simulés dans Chromium 154.0.8037.57. Le contrôle des réponses HTTP ignore l’absence de l’icône d’onglet sur le serveur local. La comparaison des notices reste limitée aux catalogues du projet.

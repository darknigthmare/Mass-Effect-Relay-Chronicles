# Lot 30 · Bibliothèque des chroniques

## Consulter les éditions

Dans **Chroniques → Library Edition → Lecture**, ouvrir **Dates du volume**. Les deux reliés américains conservent leurs propres ISBN. Chaque lien date une notice précise.

| Relié | ISBN | Publication Dark Horse | Mise en vente annoncée | Google Books | Open Library |
| --- | --- | --- | --- | --- | --- |
| Volume 1 | 9781616551117 | 15 mai 2013 | | 14 mai 2013 | 28 mai 2013 |
| Volume 2 | 9781616556365 | 13 mai 2015 | 19 mai 2015 | 26 mai 2015 | 2015 |

Le catalogue Random House du printemps 2015 annonce le 19 mai en page 103. Les notices divergent pour le même ISBN. Le champ « Distribution constatée » et la date de chaque exemplaire restent vides dans les données et portent « À relever » dans le jeu. La mention de Daryl Mandryk concerne la couverture de *Redemption* nº 1. L’index la rattache à la notice éditoriale de ce numéro.

## Comparer les repères

Dans le répertoire, sélectionner le domaine **Repères et commentaires** et la provenance **À vérifier**. Ouvrir une fiche puis **Comparer les repères du dossier**. Les renvois rapprochent les relevés existants d’un même récit. Plusieurs renvois au même wiki dépendent d’une seule source secondaire. Les pages du wiki ont renvoyé HTTP 402 lors du lot 29. Le lot 30 s’appuie sur les extraits déjà consignés dans les catalogues du projet et sur les [notices publiques consultées](qa/sources-archives.json).

| Fiche | Repère identifiable | Limite du rapprochement |
| --- | --- | --- |
| RED-SC-CONTACT-REF | Le scénariste situe le duo sur la couverture du nº 1. La notice du recueil confirme la recherche commune. | Le premier échange reste à localiser. |
| RED-SC-AFTERLIFE-REF | Les relevés sur Oméga et Aria situent l’intervention pendant la recherche. Le scénariste confirme sa présence dans *Redemption*. | Le lieu exact et le numéro restent à contrôler. |
| CON-SC-NEWS-REF | Le relevé du récit court place l’annonce sur Oméga avant l’incident que vient interrompre Anderson. | Le contenu précis de la diffusion reste à vérifier. |
| CON-SC-BAR-REF | Le relevé situe l’incident au bar d’Oméga. | Les identités restent à vérifier. |
| HWB-SC-DECISION-REF | La notice de l’omnibus identifie le récit du Free Comic Book Day. Les relevés de l’essai et du pilote situent la décision. | Seul le résumé secondaire rapporte son issue. |
| INV-SC-BREACH-REF | La notice du nº 2 décrit une attaque déjà engagée sur Oméga. Le répertoire identifie la menace rapportée. | Le transport et le numéro de la libération restent à vérifier. |
| INV-SC-AVERNUS-REF | Les notes du scénariste sur le nº 2 mentionnent Avernus. | L’opération précise relève du relevé secondaire. |
| BLA-SC-TIME-REF | La notice numérique identifie le récit. Le relevé associe le dispositif au segment de Kronus. | L’effet reste à vérifier. Le film appartient à la fiction interne. |

Ces huit contrôles portent sur la possibilité de situer le segment. Toutes ces fiches gardent la provenance **À vérifier**. Cinq repères restent ouverts faute de rapprochement suffisant, à savoir les docks de *Redemption*, l’évasion de *Blasto*, l’arrivée dans *He Who Laughs Best*, l’alliance et le piège d’*Invasion*. Aucun exemplaire relié n’a été examiné. Les contrôles d’édition `LIB-DOMAIN-QA` et `LIB-QA-SOURCE` restent ouverts.

## S’orienter pendant les interventions

Dans **Chroniques → Homeworlds → Tali → Lecture**, choisir le terrain puis la diversion. La légende au-dessus du plan indique le secteur actuel, la sortie et la ronde avec leur nom et leur numéro. Le passage occupé porte un contour discontinu. Depuis l’émetteur, relever le cycle puis attendre deux tours pour voir le passage se libérer. Le premier tour laisse le passage occupé.

## Vérification

- **Contrôle natif.** Les 106 tests ciblés ont réussi. Les 34 unités renvoient à 27 contextes jouables. Les 37 dossiers couvrent deux méthodes, avec et sans option, puis deux fins équivalentes. Les dix interventions couvrent 3 299 états accessibles, y compris les retours et les reprises après interruption. Pour chaque état, une recherche inverse vérifie qu’une conclusion reste accessible. Les comparaisons portent sur les ancrages, la conclusion, la sauvegarde isolée et la mention d’adaptation. Les 194 configurations de position et de ronde sont contrôlées dans le rendu HTML.
- **Contrôle en jeu.** Chromium ouvre les deux volumes, les huit rapprochements et les dix sommaires depuis le titre. L’exercice de *Homeworlds* vérifie la concordance entre la légende et la carte, le changement du signal de danger et l’intégrité de la sauvegarde de campagne. Les autres exercices sont couverts par les tests natifs.
- **Revue visuelle.** Contrôle à 1 180 × 800 et 360 × 800, avec le décor du plan. Les repères numérotés restent lisibles sur le plan et dans sa légende. La liste des dix récits donne le titre, la portée et la provenance sans miniature. Le [rapport](qa/archives.json) recense les cinq captures de contrôle, dont les vues conservées des [dates du relié](qa/archives-volume-2.png) et du [plan sur mobile](qa/archives-passage-mobile.png). Ce contrôle ne mesure ni la fidélité graphique à une œuvre tierce ni la pagination d’un exemplaire.

À la racine du dépôt, lancer les tests puis servir la production locale dans un terminal.

```sh
node --test --test-reporter=tap --test-concurrency=2 tests/comic-*.test.js tests/library*.test.js tests/lot30-archives.test.js
npm run build -- --outDir /tmp/lot30-archives/build3
python3 -m http.server 4399 --bind 127.0.0.1 --directory /tmp/lot30-archives/build3
```

Dans un autre terminal, lancer le parcours public avec Playwright et Chromium.

```sh
GAME_URL=http://127.0.0.1:4399/ ARCHIVES_OUTPUT=/tmp/lot30-archives/run3 node scripts/lot30-archives-browser.mjs
```

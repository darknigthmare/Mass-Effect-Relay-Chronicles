# Le répertoire de lecture

Depuis **Chroniques**, choisir **Library Edition → Lecture → Répertoire croisé**. Les commandes restent accessibles sous forme de texte. La bordure et le soulignement désignent la sélection. Dans les options, on peut couper les sons de navigation et réduire les mouvements.

## Retrouver une information

1. Dans **Sommaire et crédits**, choisir **Date de publication**. La date se rapporte au format indiqué, qui peut être un premier fascicule, un recueil ou une notice commune. Deux récits sans date précise restent à la fin. Consulter la couverture, la tranche et les bonus annoncés pour le volume.
2. Dans **Personnages et rôles**, comparer les trois rôles locaux d’Aria. Chaque fiche conserve son récit, sa période quand elle est connue et sa source. L’identité commune ne partage ni costume ni connaissance d’un récit à l’autre.
3. Choisir **Lieux** puis **Oméga** pour retrouver cinq références. Dans **Repères et commentaires**, filtrer sur **Établi** pour retrouver la notice de l’Arca Monolith et le [commentaire du scénariste](https://farawaypress.com/comics/masseffectevolution/masseffectevolution1/) sur le premier numéro d’Evolution. Une mention **À vérifier** peut porter sur sa période précise.
4. Utiliser **Voir le dossier** pour déplacer le focus sur le bon récit dans le sommaire. **Ordre initial** rétablit le classement des deux volumes. La consultation ne modifie ni l’inventaire ni les relations de la campagne.

## Portée de la vérification

Le filtre distingue les éléments établis dans les données, les références à vérifier et les propositions propres au jeu. Les résultats des escarmouches restent dans leur session. Les rôles locaux suivent des identifiants explicites. Par exemple, les deux noms contenant « Jack » restent indépendants.

Le [relevé de neuf notices](qa/sources.json) conserve la date de consultation, l’adresse, le code HTTP et l’empreinte de chaque réponse. Les fascicules d’ouverture de Redemption, Evolution et Invasion sont identifiés par le scénariste. Les autres notices précisent leur propre édition. Incursion et Inquisition partagent une notice. L’éventuel rattachement de Conviction au recueil indiqué reste à vérifier. Les indications sur la fabrication et la pagination des reliures attendent la consultation des exemplaires.

Les sept fiches wiki de sources secondaires relatives à treize autres repères de BLA, RED, CON, HWB et INV ont renvoyé HTTP 402 le 14 décembre 2026. Ces repères restent ouverts. Le [contrôle à la génération](../../scripts/library-integrity.mjs) refuse les classements « Coupé attesté » et « Concept abandonné » sans examen d’une preuve primaire précise.

[Tests du répertoire](../../tests/library-directory.test.js) · [Contrôle Chromium](qa/directory.json) · [Comparaison des rééditions](bibliotheque.md)

![Trois occurrences d’un même personnage dans le répertoire du jeu](qa/personnages.png)

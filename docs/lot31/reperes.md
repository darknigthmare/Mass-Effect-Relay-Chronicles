# Lot 31 · Repères des récits dessinés

Dans **Chroniques → Library Edition → Lecture → Répertoire croisé**, sélectionner **Repères et commentaires**, filtrer sur **À vérifier**, puis ouvrir **Comparer les repères du dossier** sur la fiche voulue. Le lien vers une notice apparaît au-dessus des rapprochements avec les autres entrées du même récit.

Les onze contrôles portent sur la localisation d’un segment et sur la présentation de sa provenance. Les onze entrées gardent la nature **À vérifier**. Leur présence dans le répertoire ne déverrouille aucun épisode ni événement de campagne. Le classement par volume suit celui du répertoire. Aucune page d’un exemplaire relié n’a été examinée.

## Repères et limites

| Fiche | Repère documentaire | Réserve |
| --- | --- | --- |
| RED-SC-DOCKS-REF | TheGamer, portrait de Tazzik, rubrique 4. Le scénariste mentionne Tazzik au nº 2 et le trajet après Oméga au nº 3. | Le quai et le numéro exact du transfert restent à contrôler. Les notices divergent sur la graphie de la destination. |
| INV-SC-ALLIANCE-REF | Le dossier francophone de Mass Effect Universe situe l’aide de Petrovsky pendant la défense d’Oméga. Les notes du nº 2 confirment un échange avec Aria. | L’accord précis et son numéro restent à contrôler. |
| INV-SC-TRAP-REF | L’extrait indexé de la fiche Raymond Ashe réunit Ashe, Aria, l’Adjutant et le club Afterlife. | Le numéro et le déroulement du piège restent à vérifier. |
| BLA-SC-ESCAPE-REF | L’extrait indexé du résumé de Blasto identifie la sortie de l’installation avec Cerulean Star. | Il s’agit de la conclusion rapportée d’un film fictif. Le détail reste à vérifier. |
| HWB-SC-ARRIVAL-REF | L’extrait indexé de la fiche Invectus situe le trajet en navette avec Joker avant l’essai. | Le détail du trajet reste à vérifier. |
| INC-SC-CHECK-REF | Dark Horse situe l’intervention d’Aria. INC-ACT-GUARDS signale les gardes qui l’accompagnent. | Le motif de la première vérification reste incertain. |
| INC-SC-RAID-REF | Le dossier francophone rapproche les Récolteurs et les captifs humains. INC-EN-SUNS rapporte la transaction. | L’attribution aux Soleils bleus est secondaire. |
| INC-SC-REPORT-REF | INC-REF-INTEL identifie le document sur les populations humaines. La notice éditeur situe l’attaque. | Le moment et les modalités de remise du document restent à contrôler. |
| INQ-SC-BRIEF-REF | CBR identifie le donneur d’ordre, Bailey et la cible de l’enquête signalée par Dark Horse. | La formulation des accusations reste incertaine. |
| INQ-SC-OFFICE-REF | INQ-ACT-PALLIN et INQ-REF-DOUBT situent la confrontation au cours de cette enquête. | Le lieu précis et le sort des autres agents restent à contrôler. |
| INQ-SC-REPORT-REF | CBR situe la promotion après l’enquête. INQ-REF-DOUBT rapporte les doutes de Bailey. | Le contenu du rapport reste à contrôler. |

## Sources et contrôle

Le [relevé du 14 décembre 2026](qa/sources-reperes.json) associe chaque consultation à ses fiches, son adresse, sa portée, ses limites et l’empreinte SHA-256 de la réponse. La notice commune d’Apple Books couvre les deux récits courts. Les renvois de catalogue issus du même wiki restent dépendants d’une seule source.

Les pages Fandom sollicitées ont renvoyé HTTP 402. Pour trois repères, le texte accessible dans les résultats de Yahoo! Japon suffit à identifier le segment. La clé `url` désigne alors la recherche publique effectuée et `indexedPage` la notice citée par le moteur. Le classement, les extraits et leurs empreintes peuvent évoluer. Le code HTTP enregistré concerne la recherche. La consultation directe du wiki et le contrôle des planches restent à faire.

Le contrôle natif sur la base `9654988` et les modifications du lot 31 a réussi pour 70 tests. Il vérifie le filtrage par volume et provenance, les renvois au même récit, le texte des réserves et la correspondance de chaque lien avec les sources consultées. La liste des cinq exclusions du lot 30 a été remplacée par un contrôle des identifiants absents. Les cinq fiches font désormais chacune l’objet d’un contrôle positif dans le lot 31. Le parcours navigateur est suivi séparément.

```sh
node --test --test-concurrency=2 tests/lot31-reperes.test.js tests/lot30-archives.test.js tests/library*.test.js tests/comic-library*.test.js
```

## Parcours public dans Chromium

Le [rapport de navigation](qa/reperes.json) couvre les onze fiches depuis le titre, sur Vite en développement, sans mode de test. Le parcours ouvre les deux volumes et alterne les filtres **Établi** et **À vérifier**. Aucune des onze fiches ne figure parmi les entrées établies. À chaque ouverture, le contrôle compare la réserve, les liens de la notice et les sources des fiches rapprochées avec les références attendues. Il déplie puis referme les onze comparaisons au clavier.

Les 19 renvois aux dix sources et les 26 rapprochements de fiches s’affichent dans les bons dossiers. Les destinations externes restent fermées dans ce parcours. Leur disponibilité et leur contenu relèvent du relevé documentaire ci-dessus. La [capture de la défense d’Oméga](qa/reperes-omega.png) montre les trois rapprochements à 1 180 × 940. Le dernier contrôle passe à 360 × 800, vérifie la mention de fiction interne de Blasto et rejoint son dossier dans le sommaire. La sauvegarde de campagne est restée identique. Aucun échec de chargement ou de script n’a été relevé dans le périmètre du contrôle.

Avec le serveur local actif sur le port 4331, cette commande produit un nouveau rapport dans le dossier de tests.

```sh
GAME_URL=http://127.0.0.1:4331/ node scripts/lot31-reperes-browser.mjs
```

# Lot 30 · Dialogues et opérations de terrain

Les 28 catalogues passent de [441 validations](../lot29/avancement.md) à **469 sur 6 711 (7,0 %)**. Sur les 28 nouveaux critères validés, 13 concernent les dialogues du jeu principal, 4 les systèmes des opérations de terrain et 11 la bibliothèque et les repères documentaires.

[Bilan des 28 catalogues](avancement.md) · [Classeur filtrable](Progression_Relay_Chronicles.xlsx) · [Données JSON](statistiques.json) · [Méthode](perimetre.md)

## Les quatre catégories qui atteignent 100 %

| Catalogue et catégorie | Avant | Maintenant | Portée du contrôle |
| --- | ---: | ---: | --- |
| ME1 · Dialogues | 23/36 | **36/36** | Déclencheurs, questions, choix, conséquences, conditions de lecture et reprise. |
| Galaxy · Systèmes | 3/5 | **5/5** | Sauvegarde avant et après la décision, occultation derrière le décor. |
| Infiltrator · Systèmes | 3/5 | **5/5** | Même vérification dans l’aile 12 et progression indépendante de l’annexe. |
| Conviction · Connaissances | 4/6 | **6/6** | Repères de l’annonce et de l’incident. Les informations incertaines restent signalées. |

Le suivi évalue les critères écrits dans chaque fiche. Ces quatre résultats ne certifient ni une campagne complète ni une fidélité artistique 1:1.

## À jouer

| Où aller | Ce qui change |
| --- | --- |
| Eden Prime, infirmerie et passerelle | [Porter assistance, consulter Chakwas et prendre le commandement](commando.md). La première intervention modifie les échanges d’Ashley. Wrex revient sur le génophage. |
| Normandy → Votre commando | [Suspendre une conversation](reprise.md), sauvegarder, reprendre avant la décision ou relire la réponse choisie. |
| Féros, Novéria, Virmire et Citadelle | [Entendre les survivants de la colonie et mener les négociations de mission](mission.md). Le déroulement dépend des décisions et des personnes présentes. |
| Retour de Virmire et voyage vers la Citadelle | [Rendre hommage à la personne disparue, faire rapport et écouter les réactions](deuil.md). Les interventions de l’ascenseur sont sous-titrées. |
| Chroniques → Galaxy ou Infiltrator | [Entrer dans les trois opérations](operations.md), lire les deux consoles, installer une amélioration, choisir une issue et rejoindre la sortie. |
| Chroniques → Library Edition → Lecture | [Comparer les éditions et retrouver les repères d’un récit](archives.md). Le plan des interventions signale le personnage, le danger et la sortie. |
| Titre ou pause → Catalogue de production | **En route vers 100 %** trie les domaines ouverts et filtre leurs dernières fiches. **Journal → Progression** suit séparément les quêtes de la partie. |

![Opération de terrain sur le quai 07](qa/gal-arrivee.png)

## Où poursuivre

Le classement passe de **26 à 30 catégories entièrement validées**. [Voir le catalogue en jeu](qa/registre.png) ou [la reprise sur écran étroit](qa/reprise-mobile.png).

- Le principal atteint **236 validations sur 1 385**. Les contrôles qualité restent à **61/64 (95,3 %)**. La [revue visuelle](visuels.md) détaille les mesures obtenues, la provenance des tenues et les comparaisons artistiques encore à faire.
- Les connaissances de Redemption atteignent **9/10**, celles de Blasto **6/7**, de He Who Laughs Best **5/6** et d’Invasion **8/10**. Cinq segments manquent encore de sources assez précises. Les contrôles qualité de Library Edition atteignent **15/17**. L’examen des exemplaires physiques reste ouvert.
- Au total, **6 242 fiches restent ouvertes**, dont **517 P0**. Répartition des 6 711 fiches par statut — 5 618 Défini · 624 Prototype · 0 Intégré · 469 Validé.

## Vérifier les résultats

Les parcours de campagne utilisent des sauvegardes construites par les transactions du jeu pour atteindre les moments concernés. Chaque guide précise son point de départ, ses limites et les commandes de contrôle. Le [bilan des tests](qa/verification.json) distingue les contrôles ciblés des vérifications de la production intégrée.

- [Preuves du catalogue principal](../qa/lot30-principal.json)
- [Preuves des archives](../qa/lot30-archives.json)
- [Preuves des opérations](../qa/lot30-operations.json)

Depuis le commit du lot, vérifier les lots complémentaires avec `node scripts/lot30-reviews.mjs archives --check` et `node scripts/lot30-reviews.mjs operations --check`. Les empreintes visent les fichiers de cette révision. Pour le suivi global, lancer `npm run build:universe -- --check`, `npm run progress -- --check` et `npm run progress:workbook -- --check`.

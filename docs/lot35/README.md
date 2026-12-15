# Lot 35 · Ce que le commando garde en mémoire

À Virmire, la personne envoyée avec le STG se trouve à la tour antiaérienne. L’autre reste près de la bombe. Rejoignez l’un des deux postes à pied pour donner l’ordre d’évacuation. Vous pouvez différer la décision et traverser le secteur avant de choisir. Après la mission, **Journal → Rapports** indique qui est revenu et ce que ce retour change pour Shepard.

![Conversation à la tour antiaérienne](qa/decisions-ashley-aa-tower.png)

## Parcours disponibles

| Moment | Où jouer | Ce qui change |
| --- | --- | --- |
| Avant la première patrouille | **C → [Contacter Jenkins](jenkins.md)** | Deux réponses radio. Après sa perte, le dossier permet de conserver un témoignage. |
| À bord du Normandy | **C → [Échanges à bord](kaidan.md)** | Kaidan se souvient de la façon dont vous l’avez aidé pendant son quart. |
| Pendant la campagne | **Échap → [Dossier Shepard](shepard.md)** | Le portrait reprend les réglages de l’atelier. Trois entrées personnelles suivent la prise de commandement et Virmire. |
| Après deux déclarations | **C → [Liens du commando](liens.md)** | Shepard peut maintenir une invitation, rester ami avec les deux personnes ou différer la décision. L’engagement se confirme séparément. |
| Sur Féros, Novéria et Virmire, puis à la Citadelle | **J → [Rapports](decisions.md)** | Le dossier suit Jeong, Lorik, le sauvetage et les décisions politiques. L’export distingue la représentation humaine du sort du Conseil. |
| Dans le catalogue de production | **[Contenus coupés et concepts abandonnés](coupes.md)** | Chaque dossier distingue la provenance, les incertitudes et la proposition du projet. |

![Dossier de Shepard après personnalisation](qa/shepard-female-dossier.jpg)

## Avancement du dépôt

| Périmètre | Lot 34 | Lot 35 | Progression |
| --- | ---: | ---: | ---: |
| Quêtes principales du catalogue principal | 63 / 63 | 63 / 63 | 100 % |
| P0 du catalogue principal | 205 / 231 | 210 / 231 | 90,9 % |
| Choix du catalogue principal | 16 / 34 | 26 / 34 | 76,5 % |
| Catalogue principal | 269 / 1 385 | 284 / 1 385 | 20,5 % |
| Contenus coupés dans les compléments | 6 / 124 | 39 / 124 | 31,5 % |
| Ensemble des 28 catalogues | 547 / 6 711 | 595 / 6 711 | 8,9 % |

Le lot ajoute **15 validations dans le catalogue principal** et **33 validations documentaires**. Sept domaines des contenus coupés terminent leur revue. Le registre compte maintenant **66 domaines entièrement validés sur 725**. Les 23 pistes classées « À vérifier » gardent leur incertitude. Aucune reconstitution jouable de ces pistes n’est comptée.

Il reste 21 P0 dans le principal. Cinq portent sur les autres membres de l’équipe, quatorze sur les sprites et deux sur les costumes et l’échelle. Les contrôles artistiques exigent encore des références et une comparaison visuelle. Les contrôles d’édition de la bibliothèque demandent les exemplaires et les pages correspondantes. Le taux global mesure des critères de production, sans pondération de durée ou de difficulté. La fidélité visuelle à l’œuvre de référence reste à évaluer séparément.

[Tableau par domaine](avancement.md) · [Classeur filtrable](Progression_Relay_Chronicles.xlsx) · [Données JSON](statistiques.json) · [Méthode et commandes](perimetre.md) · [Contrôles intégrés](qa/verification.json)

## Version compilée

Les 2 118 tests natifs ont réussi. Les 461 fichiers servis correspondent à la compilation et les 18 scripts de production ne contiennent pas le point d’accès aux commandes de test. Les parcours publics vérifient l’import, la sauvegarde, la relecture et les deux retours de Virmire. Les huit codes de décision des anciens journaux sont traduits à l’affichage.

[Ashley revient à bord](qa/public-shepard-female-rapports.jpg) · [Kaidan revient à bord](qa/public-shepard-male-rapports.jpg) · [Registre en jeu](qa/registre.png)

La [campagne de contrôle](qa/campagne.json) couvre les huit chapitres, les 21 rencontres principales et les trois combats d’enquête, puis le rechargement de la partie terminée. Cette partie utilise le serveur de développement et une simulation accélérée.

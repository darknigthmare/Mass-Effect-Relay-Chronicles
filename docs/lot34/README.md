# Lot 34 · Les 21 rencontres de la campagne

Les sept chapitres avec des combats principaux ont chacun trois rencontres. Le [tableau de contrôle](rencontres.md) permet d’examiner la composition de départ, les décisions adverses, le retour après une défaite et la reprise de la mission après une victoire.

[Avancement par domaine](avancement.md) · [Classeur de suivi](Progression_Relay_Chronicles.xlsx) · [Données JSON](statistiques.json) · [Périmètre des essais](perimetre.md)

## Jouer un contact

Approchez du premier point hostile d’Eden Prime puis appuyez sur **E**. La vue se rapproche du secteur et l’objectif apparaît pendant 1,2 seconde. **Engager** ou **Espace** ouvre directement le combat. **Échap** suspend la scène, y compris pendant le déploiement.

![Déploiement du commando](qa/approche.png)

Le bandeau supérieur indique le lieu, la rencontre, le temps écoulé en combat et le dernier événement. En mode **Attente**, la première jauge pleine interrompt le temps pour laisser choisir un ordre. En mode **Actif**, les adversaires continuent à agir. Le menu **Pause → Options** permet de changer ce réglage.

![Commandes et cibles pendant la rencontre des quais](qa/atb-1280.png)

1. Sélectionnez un équipier avec **1**, **2** ou **3**. La jauge inférieure de chaque membre indique quand il peut agir.
2. Choisissez une action, puis une cible à portée. **Espace** lance l’action rapide d’un équipier disponible. **Aide tactique** détaille les conditions du repli et des ordres coordonnés.
3. En cas de défaite, **Reprendre le combat** ramène au début du même contact. En cas de victoire, vérifiez le [bilan des équipiers](qa/bilan.png), puis choisissez **Poursuivre**. La confirmation enregistre la récompense unique de 65 points d’expérience et 85 crédits.

Sur les petits écrans, le panneau de commandes et la liste des actions peuvent défiler. [Format 960 × 540](qa/atb-960.png) · [Portrait](qa/atb-390.png) · [Paysage compact](qa/atb-740.png).

## Sept lieux, 21 rencontres

Les indicateurs au sol et les particules suivent le lieu et la phase de la rencontre. Ils n’ajoutent aucun obstacle ou dégât. La scène se termine par un élargissement du périmètre en cas de victoire ou un resserrement en cas de défaite. Le mode de réduction des mouvements conserve le tracé fixe.

Les drones entrent en hauteur et les bipèdes lourds prennent appui au sol. Les impacts et les charges déplacent la silhouette par rapport à sa position tactique. Une fois le mouvement terminé, elle revient sur ce point. Les calculs de distance et de couverture utilisent toujours les positions du moteur.

[Les 21 scènes côte à côte](qa/arenes/planche.jpg) · [Le colosse de Virmire](qa/arenes/ENC-virmire-2.jpg) · [Les vagues de Novéria](qa/arenes/ENC-noveria-3.jpg) · [La dernière confrontation](qa/arenes/ENC-citadel-finale-3.jpg)

## Avancement du catalogue

| Périmètre | Lot 33 | Lot 34 | Part validée |
| --- | ---: | ---: | ---: |
| Quêtes principales, quêtes et rencontres réunies | 42/63 | 63/63 | 100 % |
| Priorité P0 du principal | 184/231 | 205/231 | 88,7 % |
| Catalogue principal | 248/1 385 | 269/1 385 | 19,4 % |
| Compléments | 278/5 326 | 278/5 326 | 5,2 % |
| Ensemble | 526/6 711 | 547/6 711 | 8,2 % |

Les 26 priorités P0 encore ouvertes dans le catalogue principal se répartissent entre huit fiches de personnages, seize fiches de sprites et deux contrôles sur les costumes et les tailles.

Les 21 nouvelles validations portent sur les rencontres jouables de la campagne condensée. Leurs animations combinent les dessins déjà fournis et des mouvements en scène 3D. Treize profils utilisent un seul dessin de corps. Les statuts graphiques restent inchangés.

**59 domaines sur 725** ont atteint 100 % de leurs critères. Les [contrôles qualité du principal](../lot31/echelle.md) restent à 61/64. Les deux contrôles en attente pour [Library Edition](editions.md) demandent l’examen des exemplaires. Le générateur bloque désormais le reclassement en faits de treize hypothèses sur ces éditions.

[Preuves des 21 critères](../qa/lot34-principal.json) · [Rapport du parcours en développement](qa/rencontres.json) · [Contrôles de production](qa/verification.json)

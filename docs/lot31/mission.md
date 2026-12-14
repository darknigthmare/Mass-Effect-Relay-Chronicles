# Lot 31 · Novéria et rencontre finale

Base de travail `9654988221ea3ad84741be609d9a521a209fed38` avec les changements de campagne du lot 31. Les textes sont des dialogues originaux pour la campagne condensée du dépôt.

## Où jouer

### Enquête au Pic 15 · `QST-investigation-des-laboratoires`

Après avoir obtenu un laissez-passer à Port Hanshan, rétablir MIRA et sécuriser le deuxième secteur. Le poste des laboratoires se trouve sur le chemin de liaison vers la chambre de confinement, en **(11, −63)**. L’objectif et le journal indiquent l’étape en cours.

1. Demander une escorte ou présenter le laissez-passer pour ouvrir une liaison avec le personnel. La sécurité confirme la quarantaine.
2. Interroger la relève ou vérifier le relevé des transferts. Les témoignages rapprochent l’intrusion rachni de la séparation de la reine et de ses petits.
3. Choisir le refuge isolé ou le maintien sur place avec une liaison. Le passage vers Bénézia s’ouvre après cette décision.

Chaque réponse validée conserve l’état de sécurité, le témoignage et la quarantaine. Quitter le poste puis revenir reprend l’entretien à l’étape atteinte. Le journal garde le résultat, sans coût ni récompense supplémentaire. Le poste impose la proximité, refuse les réponses périmées et disparaît une fois le dossier clos. Les parties anciennes sans laissez-passer documenté et les entretiens de Bénézia déjà engagés restent jouables. Un historique absent ne donne lieu à aucune déduction sur le sort du personnel.

[Voir le choix de quarantaine dans le jeu](qa/mission-laboratoires.png)

### Bénézia · `QST-confrontation-benezia`

L’entretien précède la rencontre. La victoire exige un choix enregistré, les trois vagues de renforts franchies et la matriarche vaincue dans la phase directe. La validation trop tôt ou répétée échoue. Après la fermeture du combat, le dernier échange évoque les coordonnées du relais Mu, avec une question facultative sur le trajet de Saren. L’information reste dans le journal après chargement. La décision au sujet de la reine demeure indépendante.

[Voir la transmission après le combat](qa/mission-transmission.png)

### Saren · `QST-derniere-confrontation`

Après Ilos et les deux premiers secteurs de la Citadelle assiégée, le choix enregistré au dernier entretien permet d’engager la rencontre. En cas de persuasion, Saren commence avec 90 points de bouclier sur 180. Le refus lui en laisse 180. Les deux voies mènent à un combat complet. Une victoire vérifiée contre l’adversaire attendu ouvre les ordres à la flotte, sans décider à la place du joueur.

## Vérification

Les 67 tests natifs ciblés sont passés sous Node 24.19.0, dont les cinq tests spécifiques au lot. Les huit combinaisons de l’enquête sont rejouées avec sauvegarde et rechargement. Les tests vérifient aussi les imports incohérents, les anciennes parties, les entrées hors zone, la reprise d’entretien, les quatre phases de Bénézia et trois victoires contre Saren avec persuasion conciliante, pression ou refus.

```bash
node --test tests/{lot31-mission,mission-dialogues,mission-progress,resolve-noveria,resolve-endgame,boss-phases,state}.test.js
```

Le [rapport navigateur](qa/mission.json) consigne les trois critères. Chromium 154 à 800 × 600 a validé le parcours avec escorte, relevés puis refuge, une victoire contre Bénézia en 33 actions et deux victoires contre Saren en 22 puis 24 actions. Les captures proviennent de ce parcours. Les états de départ sont préparés avec les transactions du jeu puis importés par son interface. Le mode QA sélectionne les rencontres et les points de la carte. Les contrôles de dialogue, les sauvegardes et les journaux passent par le jeu. L’automate ATB choisit des actions disponibles et fait avancer la simulation.

```bash
RELAY_QA=1 ./node_modules/.bin/vite --host 127.0.0.1 --port 4331 --strictPort
# Dans un second terminal
GAME_URL=http://127.0.0.1:4331/ PLAYWRIGHT_EXECUTABLE_PATH=/usr/bin/chromium node scripts/lot31-mission-browser.mjs
```

Les preuves couvrent les critères du catalogue dans le serveur de développement. Les trajets à pied, les performances et le rendu de production ne sont pas mesurés ici. Les contacts du personnel passent par un poste unique. Leur déplacement reste narratif. Les [choix du lot 30](../lot30/mission.md), les [phases du combat](../research/boss-phases.md) et les [limites de la fin de campagne](../research/resolve-endgame.md) restent ceux de l’adaptation. Les dialogues encadrent le combat sans interruption entre les vagues. Aucune équivalence intégrale avec la mise en scène d’origine, les talents de persuasion ou le rythme des rencontres n’est certifiée.

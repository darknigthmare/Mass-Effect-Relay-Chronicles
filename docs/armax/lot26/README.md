# Lot 26 — Défis, équipes hybrides et relecture

Depuis le titre ou la pause, ouvrez **Armax · duel 2D**. Pour essayer le nouveau jeu en équipe, choisissez **Entraînement → Format → Hybride**. Lancez l’entraînement, ouvrez **Exercices**, choisissez **Super duo** et appuyez sur **Commencer**. Les deux combattants sont au contact et J1 dispose des 200 points nécessaires. Appuyez sur **Y** ou utilisez le bouton **Duo**.

![Mara et Ilyra attaquent ensemble dans le troisième exercice hybride](qa/duo-impact.png)

Le code du 14 décembre 2026 est au commit `885942d` sur `feat/armax-nacre-repertoire`, à partir du [lot 25](../lot25/README.md) au commit `d7cdd43`. Les règles et les objectifs sont adaptés à Nacre à partir des [sections 31 à 42 et 46 de l’extension](../bible/EXTENSION_01_EQUIPES_ET_BONUS.md).

## Un même partenaire pour le soutien et le relais

Le format **Hybride** est disponible en duel contre l’IA, en duel local et à l’entraînement, en Classique et en Répertoire Nacre. Les dix meneurs ont chacun neuf partenaires possibles. Les commandes suivantes utilisent la position physique des touches.

| Action en hybride | J1 | J2 | Manette standard | Coût | Rappel |
|---|---|---|---|---|---|
| Passer le relais | R | 0 | L3 | 25 | 3 s |
| Appeler le soutien | E | Touche à droite du 0 ou pavé − | RT + L3 | 25 | 10 s |
| Lancer la super duo | Y | Touche suivante ou pavé + | RT + R3 | 200 | 10 s |
| Provoquer | T | Retour arrière | R3 | 0 | Sans objet |

Les boutons à l’écran commandent J1. Pendant l’enregistrement à l’entraînement ils commandent J2. Les noms des spéciaux et la disponibilité de **Super** suivent ce changement. Le format **Relais** donne aussi accès à la super duo. Dans **Duel avec assistance**, R, 0 ou L3 suffisent pour appeler l’allié.

Chaque camp partage ses points de coordination et le délai de rappel de son partenaire. Le soutien peut être interrompu. Les blessures et le KO d’un partenaire restent acquis pendant la manche. Une relève après KO ne coûte rien. Les trois niveaux d’IA du duel libre peuvent garder des points pour une offensive commune.

**Super duo.** L’ouverture se prépare pendant 18 pas à 60 Hz. Garder, sauter ou interrompre le meneur empêche la séquence. Si le premier coup touche, l’horloge du combat s’arrête pendant 72 pas. Le soutien et le meneur frappent aux pas 24 et 48. Les trois impacts partagent un budget de base de 360 dégâts et comptent pour une seule action dans l’enchaînement. Le dernier coup peut donner le KO. Les directions saisies pendant la séquence sont écartées à la reprise. [Voir une ouverture bloquée](qa/duo-guard.png).

**Neutralisation.** Après un KO final, le vainqueur peut choisir **F** ou le bouton de présentation. Si le partenaire est encore en état d’intervenir, il rejoint le meneur pour une séquence de protection et d’évacuation de deux secondes. **Passer la présentation** ramène au même résultat. [Voir la présentation coordonnée](qa/team-finish.png).

## Quatre défis bonus

Chaque défi indique la consigne en cours, le temps disponible et les étapes réussies ou ratées. La pause suspend le décompte. Le résultat permet de recommencer, de passer au défi suivant ou de revenir à la sélection. Une tentative ne change aucune sauvegarde et ne donne aucune récompense de campagne.

| Défi | Objectif | Conseil |
|---|---|---|
| [Corridor balisé](qa/challenge-guard.png) | Bloquer à la bonne hauteur au moins 6 attaques sur 8 | Maintenez Maj pour garder debout, ajoutez Bas quand la garde basse est annoncée. Le côté change à chaque essai. |
| Cibles mobiles | Toucher au moins 10 cibles sur 12 | Chaque cible dispose de cinq secondes. Approchez-vous ou utilisez un tir. Les ressources sont renouvelées à chaque tentative. |
| [Évacuation du quai](qa/challenge-mobile.png) | Toucher trois balises et atteindre la sortie en 60 secondes | Suivez les indications de direction. Sautez au-dessus du repère au sol pour les première et troisième balises. |
| Couverture croisée | Réussir un soutien, passer le relais puis toucher avec le nouvel équipier en 60 secondes | Commencez avec 100 points et une protection entamée pour permettre le soutien de Dalo. Suivez les commandes débloquées dans l’ordre. |

Le corridor vérifie la hauteur demandée même si une autre posture aurait absorbé un coup médian. En précision, le corps du second combattant sert de cible aux attaques de mêlée et aux projectiles. Les quatre défis sont des simulations indépendantes des routes.

## Entraînement et drone de Keela

Les **Réglages** permettent de régler les quatre membres, y compris une réserve blessée ou KO. **Réinitialiser** restaure les meneurs et leurs réglages. Les trois exercices d’équipe sont répartis selon les formats. En hybride, on peut enchaîner **Relais**, **Assistance** et **Super duo**. **Démo duo J2** permet de s’entraîner à bloquer l’ouverture.

Pour jouer le treizième exercice solo, choisissez **Répertoire Nacre** et **Keela Vess** en face. Dans **Destruction du drone**, attendez [le signal de déploiement](qa/drone-warning.png), puis frappez au sol avec **Bas + J** avant la décharge. La fenêtre dure 30 pas. Un coup bas au contact consomme la frappe et détruit le drone en un coup, sans gain de jauge. Il faut trois secondes à Keela pour récupérer. Une simple esquive ne valide pas l’exercice. [Consulter l’analyse après destruction](qa/drone-analysis.png).

## Revoir un duel

**Revoir le duel** est proposé à la fin d’un duel libre, local ou contre l’IA. On peut aussi revenir à la sélection et choisir **Revoir le dernier duel**. Le lecteur permet d’avancer d’un pas, de choisir une manche, de déplacer le curseur et de changer la vitesse de ×0,25 à ×4. Avec la manette, Start commande la pause, X avance d’un pas et les boutons supérieurs permettent de changer de manche.

Les commandes réelles des deux camps sont enregistrées, y compris celles de l’IA. La relecture reconstruit le combat et compare le résultat ainsi que l’état complet du moteur. [Voir la vérification finale sur petit écran](qa/replay-local-mobile-end.png). Les menus entre manches et la présentation après victoire sont exclus. Le dernier duel complet reste en mémoire jusqu’à la sortie d’Armax. Si la limite de quinze minutes de simulation est dépassée, le dernier enregistrement complet est conservé. Aucun fichier à importer ni service réseau.

Les [540 duels hybrides simulés](qa/replay-check.json) couvrent toutes les paires ordonnées, les deux règles et les trois niveaux d’IA. Ils totalisent 1 085 manches, 336 supers duo confirmées et 2 008 690 pas enregistrés. La lecture jusqu’au résultat puis le retour avant la dernière manche et la seconde lecture ont donné 1 080 états finaux identiques.

## Séries de boss

Les quinze adversaires mobiles mémorisent jusqu’à dix impacts de la manche. Si une paire de coups revient, ils essaient de prévoir le coup qui la suivait. La garde, la riposte et le retour en garde sont annoncés. Une prise ou un écart de plus de 150 pas entre les contacts efface l’historique. Les cinq adversaires fixes conservent leurs comportements. Les statistiques restent inchangées.

Les [1 200 duels de mesure](qa/rush-balance.json) partent à pleine vie. Chaque ligne couvre dix combattants et vingt boss avec les deux jeux de règles.

| Stratégie automatisée | Classique | Répertoire | Total |
|---|---|---|---|
| Lourd répété | 50/200 | 50/200 | 100/400 |
| Lourd puis coup bas si la garde haute est annoncée | 50/200 | 96/200 | 146/400 |
| Frappes variées et garde face à la riposte | 200/200 | 200/200 | 400/400 |

La deuxième stratégie gagnait 400 duels au lot 25. Le succès systématique de la troisième indique une marge de progression pour la défense. Les [tests de séries complètes](../../../tests/armax-rush.test.js) vérifient aussi le report des PV et la reprise à chaque étape des 40 parcours de 5 ou 20 boss. Ces essais déterministes ne mesurent pas la difficulté pour des joueurs humains.

## Suivi et limites

Le [complément du catalogue](production-catalog-delta.json) et le [classeur à 14 feuilles](Armax_Nacre_Lot26.xlsx) conservent les 326 fiches et les 281 images candidates. Les 110 créations de Nacre sont dans le prototype. Les captures de contrôle et les effets géométriques de la scène ne remplacent aucun des 45 visuels historiques encore absents. Aucune fidélité artistique 1:1 certifiée.

Le format hybride et le drone restent des prototypes. Les partenaires partagent une chorégraphie, avec poses fixes et repères visuels et sonores. Les transitions animées individuelles et le relais en plein enchaînement restent à produire. Six familles de bonus de la section 42 restent hors de ce lot. Le jeu en réseau, l’export des relectures et les tests matériels restent ouverts. Les règles de la campagne, les décisions, les neuf emplacements, le stock et les Chroniques sont préservés.

## Reproduire les contrôles

Le [rapport et ses empreintes](qa/verification.json) détaillent l’environnement, les suites et les parcours. Les 1 644 tests Node incluent 289 tests Armax. Le build a émis un avertissement de taille de module. Les 437 fichiers servis ont été comparés au build et les 12 modules JavaScript contrôlés pour l’absence du point d’accès de développement. Les commandes tactiles, les manettes et les écrans mobiles sont simulés dans Chrome for Testing sous Linux avec WebGL logiciel. La conclusion de route utilise une sauvegarde de test. Le classeur a été rouvert avec LibreOffice. Aucun essai Windows ou Excel natif.

Depuis la racine, avec les dépendances du dépôt, Python et openpyxl, les commandes suivantes vérifient les données. Le générateur du lot 25 sélectionne ses douze leçons et ses huit règles historiques pour conserver son export à l’identique.

```sh
npm test
node --test tests/armax-*.test.js
npm run build
node scripts/armax-rush-check.mjs
node scripts/armax-replay-check.mjs
python scripts/build-armax-lot24.py --check
python scripts/build-armax-lot25.py --check
python scripts/build-armax-lot26.py --check
```

Pour vérifier le build web, lancer `npm run preview -- --host 127.0.0.1 --port 4188 --strictPort`, puis utiliser un second terminal avec `PLAYWRIGHT_EXECUTABLE_PATH` pointant vers Chrome ou Chromium.

```sh
export GAME_URL=http://127.0.0.1:4188/
export ARMAX_QA_DIR=test-results/lot26-release
node scripts/armax-browser.mjs
node scripts/armax-repertoire-browser.mjs
node scripts/armax-modes-browser.mjs
node scripts/armax-access-browser.mjs
node scripts/armax-teams-browser.mjs
node scripts/armax-replay-browser.mjs
node scripts/armax-drone-browser.mjs
node scripts/armax-challenges-browser.mjs
```

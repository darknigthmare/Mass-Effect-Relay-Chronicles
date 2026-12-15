# Lot 27 — Combat en plein écran et guide des coups

Depuis le titre ou la pause du RPG, ouvrez **Armax · duel 2D**. Choisissez vos combattants et lancez le duel. L’arène occupe la fenêtre dès le chargement. Pour masquer aussi les barres du navigateur, ouvrez **Pause → Plein écran**. Ce bouton apparaît quand le navigateur permet de changer de mode.

![Duel local hybride sur le quai de Nacre, jauges intégrées à la scène](qa/hud-hybrid.png)

## Lire le combat

- En haut, les deux portraits encadrent les barres de vie. Les petits segments bleus correspondent à la protection. Après un impact, une trace rouge montre la vie perdue. La vie devient rouge dans le dernier quart.
- Au centre, le chronomètre change de couleur à dix secondes. Les losanges près des noms marquent les manches gagnées. En équipe, la réserve suit le combattant actif et indique son délai de rappel ou le coût encore nécessaire.
- En bas, le nombre dans chaque cadre indique combien de supers la jauge peut financer. Une super coûte 100 points. En relais ou en hybride, **Duo** apparaît à partir de 200 points si le partenaire peut intervenir. Pour toucher, il faut encore être à portée et réussir l’ouverture. [Voir le duo en action](qa/duo-impact.png).
- Dès le deuxième impact lié, le compteur indique le nombre de coups et les dégâts cumulés, protection comprise. Garde, absorption, parade, contre, prise et dégagements dépendent des événements du combat. Dans les défis, la consigne garde la priorité.

La caméra se resserre au contact et s’écarte pour garder les partenaires, les projectiles et les dangers annoncés dans le cadre. Les marqueurs au sol et les zones de collision suivent la même projection. Face à [Iven Marr](qa/iven-frost.png), la chaleur et la pression restent près du portrait du boss, avec la consigne de phase entre les jauges. La réduction des mouvements conserve un plan large. Les combattants peuvent alors paraître plus petits en portrait.

## Consulter une technique sans perdre la manche

**Échap**, **Start** ou le bouton sous le chrono ouvrent la pause. Le duel et le chrono s’arrêtent. Les actions dépendent du mode. En série de boss, **Annuler** pendant le chargement conserve la tentative. Quitter un combat commencé coûte une tentative. En tournoi, le forfait est une action distincte du retour à la sélection.

![Pause du duel local avec état des équipes et guides distincts](qa/hud-pause.png)

Choisissez **Guide des coups**, ou **Guide de J1** et **Guide de J2** en duel local. Après un [relais de Mara à Ghoran](qa/tag-transfer.png), le guide affiche les coups de Ghoran et présente Mara dans l’onglet **Équipe**.

1. Sur les onglets, utilisez **gauche / droite** ou **LB / RB**. Ouvrez **Spéciaux**, **Frappes** ou **Combos**. En équipe, le premier onglet présente votre partenaire.
2. Choisissez une technique et validez avec **Entrée**, **A** ou un appui tactile. Le détail montre la préparation, la période active et la récupération en pas de simulation à 60 Hz. Les touches clavier apparaissent en ambre, les boutons de manette juste dessous.
3. **Échap**, **B** ou **Retour** ramènent à la pause. Choisissez **Reprendre** pour retrouver le duel.

![Guide des spéciaux de Mara avec le détail des trois phases du premier coup](qa/hud-guide.png)

Les 59 exemples de combos sont calculés dans le moteur sur une cible identique immobile, au contact, avec la jauge requise. Le guide retient les séquences dont tous les impacts s’enchaînent dans ces conditions. Il propose 29 exemples en Classique et 30 en Répertoire Nacre. La portée, la garde et les interruptions changent les résultats en duel.

## Tactile, entraînement et relecture

Sur écran tactile, J1 dispose d’une croix et de touches adaptées au format. La pause permet aussi de les afficher ou de les masquer manuellement. Sur un écran étroit, les raccourcis **S2**, **S3** et **S4** apparaissent en Répertoire. Sur petit écran, les informations détaillées de la réserve restent accessibles en pause.

[Voir le duel en portrait](qa/hud-mobile.png) · [Voir le duel en paysage](qa/hud-landscape.png) · [Voir le petit format 568 × 320](qa/hud-compact.png)

En **Entraînement**, ouvrez le panneau avec **Labo**, **F2**, **View + LB** ou **Pause → Laboratoire**. Ouvrir le laboratoire depuis la pause relance la simulation. **Échap** referme d’abord le panneau. Appuyez de nouveau pour suspendre le duel.

| Panneau | Usage |
|---|---|
| Exercices | Choisir un objectif et le lancer. La consigne et le résultat restent visibles une fois le panneau fermé. |
| Réglages | Choisir la position, la vie, la protection et les ressources avant d’appliquer. |
| Analyse | Lire l’historique et activer les zones de collision dans l’arène. |

En mode libre, **Enregistrer** permet de contrôler la cible pendant cinq secondes au maximum. **Arrêter** interrompt la prise. **Boucle** rejoue la séquence. [Voir le laboratoire en situation](qa/practice-hud-analysis.png).

Après un duel libre contre l’IA ou un autre joueur, choisissez **Revoir le duel**. La touche **H** ou le chevron replie et redéploie la barre de lecture. La manette permet de suspendre la lecture avec **Start**, d’avancer d’un pas avec **X** et de changer de manche avec **LB / RB**. Sur les écrans très bas, repliez le lecteur pour retrouver les jauges. [Voir le lecteur en paysage](qa/replay-local-landscape.png).

## Suivi et limites

Le [complément du catalogue](production-catalog-delta.json) alimente le [classeur à 19 feuilles](Armax_Nacre_Lot27.xlsx). Les cinq nouvelles feuilles décrivent le lot, l’interface, huit signaux de combat, les commandes et les enchaînements. Le [lot 26](../lot26/README.md) conserve les règles des quatre défis, des équipes hybrides, des séries et de la relecture.

Les portraits du HUD proviennent des planches existantes. Le catalogue garde 326 fiches, dont 281 avec une image candidate et 45 sans illustration. Les 110 illustrations de Nacre restent au stade prototype. Les poses sont fixes et les mécaniques de plusieurs boss et supers restent condensées. Aucune fiche n’est certifiée fidèle à 1:1.

La police Oxanium 700 est servie localement. Le fichier latin WOFF2 provient de [@fontsource/oxanium 5.3.1](https://www.npmjs.com/package/@fontsource/oxanium/v/5.3.1). © 2019 The Oxanium Project Authors. La [licence SIL OFL 1.1](../../../public/licenses/Oxanium-OFL.txt) accompagne la distribution web.

## Reproduire les vérifications

Le [rapport](qa/verification.json) précise les commits, les résultats, les empreintes et les limites. Les dix parcours totalisent **67 contrôles**. Deux essais complémentaires vérifient la différence entre annulation et abandon en série et la réaction à une interruption de 2,25 secondes au démarrage puis pendant le duel. Les captures proviennent du jeu lancé dans Chromium avec rendu WebGL logiciel sous Linux. Les entrées tactiles et les manettes sont simulées. Les appareils physiques, Windows et Excel natif restent à vérifier.

Avec les dépendances du dépôt, Node 24, Python et openpyxl, exécutez à la racine du projet les commandes suivantes.

```sh
npm test
node --test tests/armax-*.test.js
python scripts/build-armax-lot26.py --check
python scripts/build-armax-lot27.py --check
npm run build
npm run preview -- --host 127.0.0.1 --port 4198 --strictPort
```

Dans un second terminal, indiquez le chemin de Chromium avec `PLAYWRIGHT_EXECUTABLE_PATH`. Exécutez les parcours l’un après l’autre, en gardant la fenêtre active. Une suspension prolongée interrompt la simulation.

```sh
export GAME_URL=http://127.0.0.1:4198/
export ARMAX_QA_DIR=test-results/lot27-release
node scripts/armax-hud-browser.mjs
node scripts/armax-browser.mjs
node scripts/armax-access-browser.mjs
node scripts/armax-repertoire-browser.mjs
node scripts/armax-challenges-browser.mjs
node scripts/armax-modes-browser.mjs
node scripts/armax-teams-browser.mjs
node scripts/armax-replay-browser.mjs
node scripts/armax-drone-browser.mjs
node scripts/armax-practice-browser.mjs
```

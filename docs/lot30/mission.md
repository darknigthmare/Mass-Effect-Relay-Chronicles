# Lot 30 · Dialogues de mission ME1

Cette passe porte sur les quatre descriptions fonctionnelles du catalogue. Les textes français sont originaux. Les routes reprennent les personnages, positions et transactions de la campagne du dépôt. Le socle de travail est `816ce2368c714c0ab3fc8b2091c97c766b5f7628` avec les changements du lot 30.

## Parcours

| Fiche | Où jouer | Effet vérifié et limites |
| --- | --- | --- |
| `DIA-colons-de-zhu-s-hope` | À Féros, revenir à la colonie après la victoire sur le Thorien. | Macha parle du dispensaire, Arcelia du recensement et Davin des rations. Chacun a un souvenir individuel. Seules les personnes identifiées et épargnées répondent. Une ancienne sauvegarde sans bilan individuel ne crée aucun rescapé. Les treize autres habitants gardent leur rôle de terrain. |
| `DIA-benezia-revelations` | Sur Novéria, ouvrir la confrontation après les deux premiers secteurs. Après la victoire, valider le résultat pour entendre la suite. | Le joueur peut questionner Bénézia sur ses souvenirs puis choisir le signal ou les relevés. Une troisième réponse apparaît avec Liara dans le groupe. La dernière confidence dépend de la réponse enregistrée. Les deux moments de lucidité encadrent le combat existant qui conserve ses vagues et ses règles. |
| `DIA-wrex-virmire` | À Virmire, après le briefing, approcher la première rencontre avec Wrex recruté et vivant. | Wrex conteste la destruction des recherches. Il intervient sur place ou par liaison. Une conversation préalable sur le génophage à bord ouvre la réponse de confiance. La persuasion exige 20 points dans la jauge correspondante. Une trêve reste toujours possible. Le dialogue conserve le groupe et le sauvetage existants. |
| `DIA-saren-final` | Après Ilos, ouvrir la dernière rencontre de la Citadelle une fois les deux secteurs sécurisés. | Une réponse conciliante ou pragmatique à 40 points perturbe le lien de Saren. Son enveloppe commence le combat avec 90 points de bouclier sur 180. En cas de refus, elle commence à 180. Les points de vie, la recharge normale, le plafond et la décision politique après la victoire restent inchangés. |

Avant chaque combat, poser une question ou revenir sur le terrain laisse la décision ouverte. Une réponse engagée est consignée dans le journal et la sauvegarde automatique avant le lancement de la rencontre. Le rechargement conserve ce choix. Le dialogue ne donne ni crédits, ni points de talent, ni objets. L’issue du combat reste à jouer.

Les seuils s’appuient sur les jauges du projet, dans la continuité des choix de Novéria et de Féros. Ils ne reproduisent pas les rangs originaux de Charme et d’Intimidation. La quête de l’armure de Wrex, ses autres issues, le doute de Saren à Virmire et une phase supplémentaire du combat final restent hors périmètre. Les limites historiques sont détaillées dans les notes de [Virmire](../research/resolve-virmire.md) et de [fin de campagne](../research/resolve-endgame.md). Les essais n’établissent ni une identité visuelle ou sonore avec le jeu de référence, ni la complétion intégrale des missions.

## Reproduire les contrôles

Le jeu utilise Node 24.19.0 et Vite 7.3.7 pour ces essais. La suite ciblée a réussi ses 115 tests, dont les sept nouveaux tests de dialogues. Elle couvre la migration, les données incohérentes, les réponses indisponibles, les doublons, les conditions d’équipage et les variations d’issue. Les fixtures utilisent les transactions du jeu et simulent les rencontres antérieures avec `winEncounter`.

```bash
node --test tests/mission-dialogues.test.js tests/boss-phases.test.js tests/{advance-feros*,advance-dialogues,horizon-characters,story,state,resolve-virmire}.test.js
node --input-type=module -e "import {build} from 'vite';await build({build:{outDir:'/tmp/lot30-mission-build',copyPublicDir:false}})"
! grep -q -R '__RELAY_TEST__' /tmp/lot30-mission-build/assets/*.js
```

Le build de production dédié compile le code sans recopier les ressources publiques. Les fichiers JavaScript produits ne contiennent aucune occurrence de `__RELAY_TEST__`. Vite signale la taille de certains fichiers au-delà de 500 ko.

Le contrôle navigateur charge les sauvegardes de test par l’import du jeu. Le serveur Vite de développement expose le mode QA pour déclencher les points interactifs, lire la simulation et automatiser les actions ATB. Les choix passent par les boutons du dialogue. Le contrôle porte sur les conditions et transitions de ces échanges. Les trajets à pied, le doublage, la manette et la fidélité des plans ne sont pas évalués.

```bash
RELAY_QA=1 ./node_modules/.bin/vite --host 127.0.0.1 --port 4354 --strictPort
# Dans un second terminal
GAME_URL=http://127.0.0.1:4354/ PLAYWRIGHT_EXECUTABLE_PATH=/usr/bin/chromium node scripts/lot30-mission-browser.mjs
LOT30_MISSION_PORTRAIT=1 GAME_URL=http://127.0.0.1:4354/ PLAYWRIGHT_EXECUTABLE_PATH=/usr/bin/chromium node scripts/lot30-mission-browser.mjs
```

Le [rapport par critère](qa/mission.json) décrit les contrôles de dialogue et de combat. Le script écrit ses relevés et captures dans `test-results/lot30-mission/`. La [capture après la victoire sur Novéria](qa/mission-benezia.png) montre la dernière réponse sur le terrain, sans panneau de combat. Les portraits de Bénézia et de Saren utilisent le losange générique déjà présent dans le jeu.

La première capture de Virmire a montré que le portrait s’étirait en hauteur avec la liste des choix. Le [contrôle de cadrage](qa/mission-wrex.json) après correction retrouve les proportions 3/4 de la cellule de l’atlas existant dans Chromium 154. Le portrait occupe 98,39 × 131,19 pixels CSS à 820 × 610 et 64 × 85,33 à 390 × 844. Sur la [capture étroite](qa/mission-wrex.png), les explications sous les deux réponses indisponibles restent visibles. Il s’agit d’une fenêtre redimensionnée sur ordinateur.

Le navigateur a signalé une ressource absente au démarrage. Le contrôle séparé de `/favicon.ico` renvoie HTTP 404. Le rapport comptabilise les erreurs JavaScript et les réponses HTTP en erreur exposées par les événements Playwright de la page.

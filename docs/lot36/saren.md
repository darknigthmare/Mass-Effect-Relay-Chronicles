# Persuasion de Saren

La décision `CHC-persuasion-de-saren` se joue à deux moments de la campagne ME1. Sur Virmire, Shepard peut semer le doute. Dans la tour de la Citadelle, il faut convaincre Saren trois fois pour affaiblir le lien de son enveloppe synthétique.

## Jouer les deux rencontres

Ouvrir **Pause → Talents** sur le terrain et sélectionner Shepard. La section **Persuasion** affiche le Charme en bleu et l’Intimidation en rouge. Chacun des douze segments représente un rang. Les deux talents partagent les mêmes points, utilisables aussi dans la confrontation avec Wrex. Le commando garde tous ses points de combat.

Shepard reçoit quatre points de dialogue au départ puis un par niveau de 300 EXP. Chaque achat est définitif. Pour atteindre le rang 9 dès 1 500 EXP, investir dans un seul talent. Le jeu montre le seuil dans les choix grisés. On peut revenir sur le terrain pour dépenser les points restants puis reprendre la conversation.

| Moment | Condition | Effet |
| --- | --- | --- |
| Virmire, après l’ordre d’extraction | Charme 7 ou Intimidation 7 | Saren hésite. Gain de 2 points de Conciliation ou de Pragmatisme. Le duel reste obligatoire. |
| Citadelle, après les deux vagues de la tour | Charme 9 ou Intimidation 9 à chacune des trois réponses | Une réponse finale de Charme rapporte 24 points de Conciliation, une réponse finale d’Intimidation rapporte 25 points de Pragmatisme. Le bouclier initial passe de 180 à 90. |
| Interruption explicite de la négociation | Disponible à chaque tour | Aucun gain pour cette rencontre. À la tour, Saren conserve ses 180 points de bouclier. |
| Question ou retour au terrain | Disponible avant la décision | Le tour reste ouvert et les réponses validées restent acquises. |

La réplique d’ouverture de la tour rappelle la tentative de Virmire. Après chaque réponse, la campagne sauvegarde la progression. On peut donc repartir du deuxième ou du troisième tour après une importation. La victoire sur l’enveloppe reste nécessaire avant de décider du sort du Conseil. Une nouvelle tentative de combat conserve le même avantage sans le cumuler.

Le **Journal → Rapports** et le bilan de fin reprennent les décisions exprimées. Le bilan exporté associe `persuasionReport` à la progression validée. L’import contrôle la concordance entre les réponses et le bilan. Une ancienne partie guidée sans choix final reçoit une réserve vierge. Un choix final historique déjà enregistré conserve son effet sans que le jeu lui ajoute trois réponses a posteriori. Les anciennes parties non guidées conservent leurs seuils de réputation tant que le joueur n’investit pas dans les nouveaux talents.

## Références et adaptations

Le [manuel PC français d’EA](https://eaassets-a.akamaihd.net/eahelp/manuals/mass-effect-manuals_PC_fr.pdf) décrit l’investissement en talents et les couleurs. Les guides de [Virmire](https://www.gamerguides.com/mass-effect-1-legendary-edition/guide/walkthrough/missions-virmire/virmire-base-main-level) et de [la bataille finale](https://www.gamerguides.com/mass-effect-1-legendary-edition/guide/walkthrough/race-against-time/race-against-time-final-battle) donnent les rangs et les gains du tableau. Deux guides Xbox 360 de [etjester](https://gamefaqs.gamespot.com/xbox360/930279-mass-effect/faqs/51033) et de [Haeravon](https://gamefaqs.gamespot.com/xbox360/930279-mass-effect/faqs/58939) corroborent les seuils.

Le [guide PC Prima, chapitre 8](https://primagames.com/eguides/mass-effect-pc-eguide/walkthrough/chapter-8-endgame/objective-3-break-the-cycle) signale une persuasion plus facile si Saren a douté sur Virmire. Il ne chiffre pas la différence. La campagne utilise les trois contrôles au rang 9 documentés par les guides ci-dessus, quel que soit le choix sur Virmire. Le doute influe sur le dialogue de la tour. Le [relevé des sources](qa/saren-sources.json) distingue les indications de chaque édition.

La réserve de points par niveau est propre à la campagne condensée. Les bonus de progression et les effets commerciaux de la version PC restent hors de cette décision. Les répliques françaises sont originales. La confrontation finale conserve le combat ATB synthétique et la réduction de bouclier du lot 31. Le projet adapte donc les conséquences de la persuasion et la mise en scène.

## Reproduire les contrôles

Lancer les tests natifs, puis Vite dans le dépôt.

```sh
node --test tests/lot36-saren.test.js tests/lot31-mission.test.js tests/mission-dialogues.test.js tests/dialogue-resume.test.js
npm run dev -- --host 127.0.0.1 --port 4337 --strictPort
```

Dans un autre terminal, lancer le parcours Chromium. La variable `PLAYWRIGHT_EXECUTABLE_PATH` permet d’indiquer un autre emplacement du navigateur.

```sh
GAME_URL=http://127.0.0.1:4337/ node scripts/lot36-saren-browser.mjs
```

Le parcours ciblé prépare deux points de départ par les transactions de campagne. Il achète les rangs à l’écran, vérifie les choix grisés, gagne les deux combats avec l’ATB accéléré, réimporte une sauvegarde et lit le rapport. Il répète ce parcours pour le Charme, l’Intimidation et l’interruption. Le scénario de campagne générale dans `scripts/campaign-browser.mjs` choisit `refused` aux deux rencontres, puis `start`.

Le [rapport Chromium](qa/saren.json) contient les seuils, gains, reprises, résultats des combats et empreintes des captures. Les résultats d’une nouvelle exécution restent dans `test-results/lot36-saren/`.

| [Talents](qa/saren-talents.jpg) | [Virmire](qa/saren-virmire.jpg) | [Rang insuffisant](qa/saren-seuil.jpg) |
| --- | --- | --- |
| [Dernière réponse](qa/saren-decision.jpg) | [Lien perturbé](qa/saren-rupture.jpg) | [Journal](qa/saren-rapport.jpg) |

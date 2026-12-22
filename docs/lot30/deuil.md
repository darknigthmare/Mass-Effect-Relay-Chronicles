# À bord après Virmire

## Deux échanges facultatifs

Terminer Virmire puis rejoindre le Normandy. Avant de terminer Ilos, ouvrir **Votre commando** avec **C** et choisir **Après Virmire**. Les deux conversations peuvent se jouer dans l’ordre voulu.

- **Rejoindre le membre du commando de retour à bord.** Selon l’extraction, Ashley parle de la relève ou Kaidan du premier café du quart. Quand le dossier indique où la navette est intervenue, son récit précise le lieu. Les anciennes parties où le lieu reste inconnu conservent une version courte. Proposer une lettre aux proches ou un moment ensemble au mess. Les réactions du survivant et de la docteure Chakwas reprennent ce choix dans les sujets de conversation habituels.
- **Faire rapport au Conseil.** Demander une escorte ou contester la façon dont le Conseil traite le témoignage sur Sovereign. Le rapport distingue les dossiers de Thérum, de Féros et de Novéria. Lorsqu’il manque une enquête, la réponse désigne précisément celle qu’il reste à terminer. Effectuer cette mission ouvre un complément de rapport. Couper la liaison pour lire la réaction de Shepard.

On peut revenir au menu sans choisir de réponse. Le jeu enregistre chaque réponse confirmée. On peut relire l’hommage et la réponse du Conseil au dossier en cours. Le complément remplace la première transmission à l’écran. Ces échanges n’accordent ni crédit, ni point de réputation, ni objet et ne changent pas la composition du groupe. Un équipier disparu peut être évoqué sans redevenir présent. Les notes privées et le parcours des relations restent indépendants.

## Pendant le transfert vers la Citadelle

Sur la carte galactique du Normandy, choisir la **Citadelle**. Une actualité d’ascenseur et la réaction d’une personne présente apparaissent dans le même bandeau que les conversations d’exploration. Le premier instant de jeu actif déclenche l’affichage. Un menu ou un combat suspend la lecture. Le bandeau reste affiché douze secondes en exploration et la prochaine conversation attend vingt-quatre secondes de jeu actif. Aucune piste sonore supplémentaire ne démarre.

Le bulletin dépend de la dernière mission principale terminée, de la fin d’Eden Prime jusqu’à Virmire ou à la troisième enquête. Un transfert peut donc passer directement à l’actualité la plus récente. Le trajet de retour, une reprise et une nouvelle arrivée sans autre mission ne rejouent pas le même bulletin. Les six titres et les répliques sont des textes originaux pour cette adaptation. Le bandeau accompagne l’arrivée sur la station. Il n’ajoute pas une cabine 3D ni un trajet obligatoire.

## Portée et vérification

Le [modèle de campagne](../../src/ship-dispatch.js) enregistre les décisions et l’historique des annonces séparément des sujets de conversation. Les parties antérieures ouvrent ces échanges sans réponse présumée. Une décision trop précoce, une attribution au disparu ou une annonce en double interdit le chargement des données incohérentes. Les [tests dédiés](../../tests/ship-dispatch.test.js) couvrent les deux pertes, les quatre résultats croisés de Féros et Novéria, les six variantes du rapport incomplet et les six annonces.

| Fiche du catalogue | Contrôle effectué | Limite |
| --- | --- | --- |
| `DIA-apres-virmire` | Les deux issues de l’extraction désignent le bon interlocuteur. Une lettre et une soirée au mess déclenchent des réactions distinctes. | Le souvenir du disparu reste présent dans le texte. Aucun portrait ni prise de parole ne lui sont attribués. |
| `DIA-conseil-apres-virmire` | Les deux requêtes sont croisées avec les trois dossiers manquants possibles puis avec les trois dossiers terminés. Le récit reprend les choix de Féros et de Novéria. | Le Conseil n’accorde pas d’escorte et les objectifs de campagne restent inchangés. |
| `DIA-annonce-d-ascenseur` | Six titres distincts, chacun mémorisé une fois. Le contrôleur d’exploration attend un intervalle complet avant la prochaine réplique. | L’annonce est sous-titrée. Aucun doublage à mixer et aucune mesure du volume des ambiances. |

Base de travail `816ce2368c714c0ab3fc8b2091c97c766b5f7628`. Depuis la racine, avec Node 24, Playwright et Chromium, utiliser deux terminaux.

```sh
node --test tests/ship-dispatch.test.js tests/completion-narrative.test.js tests/continuation-banter.test.js
npm run build
npm run preview -- --host 127.0.0.1 --port 4460 --strictPort
```

```sh
GAME_URL=http://127.0.0.1:4460/ PLAYWRIGHT_EXECUTABLE_PATH=/usr/bin/chromium node scripts/lot30-deuil-browser.mjs
```

Le [scénario Playwright](../../scripts/lot30-deuil-browser.mjs) importe des parties préparées avec les transactions de chapitre historiques du jeu. Les commandes visibles servent à choisir les deux hommages sur des parties distinctes, interrompre un dialogue, transmettre les deux rapports et rejoindre deux fois la Citadelle. La mission de Novéria intermédiaire et le retour au Normandy entre les deux arrivées sont préparés sous Node en repartant de la sauvegarde automatique. Les [contrôles par fiche](qa/deuil.json) portent sur ces adaptations fonctionnelles. L’écran étroit est simulé sous Chromium. Aucune comparaison intégrale aux images ou dialogues du jeu d’origine n’est revendiquée.

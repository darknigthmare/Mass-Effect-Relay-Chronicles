# Lot 28 — Pouvoirs des Chroniques

Dans **Chroniques → Essai tactique**, sélectionner la période principale de ME2 ou ME3, puis **Atelier d’équipement**. Dans cet atelier, chaque ordre ci-dessous dépense **100 ATB**. Les boutons indiquent son coût dès que l’ordre est disponible. La fiche du combattant affiche le temps d’effet restant. La pause et l’attente d’un ordre figent la simulation.

## Cinq fiches du catalogue

| Identifiant | Profil autorisé | Ordre et effet ATB | Recharge de base |
| --- | --- | --- | --- |
| `ME2-POW-ADRENALINE` | Shepard, Soldat ME2 | `adrenalineRush` double la vitesse de sa prochaine jauge pendant 6 s au plus. Le prochain ordre accepté consomme le bonus. Un tir, une rafale ou une technique d’élite gagne 50 % de dégâts au départ de l’action. | 16 s |
| `ME3-POW-ADRENALINE` | Shepard, Soldat ME3 | Même ordre dans la préparation ME3. Un tir chargé conserve le multiplicateur jusqu’à son impact, une seule fois. | 16 s |
| `ME2-POW-NEURAL` | Mordin, atelier post-loyauté | `neuralShock` désoriente un organique exposé, interrompt une canalisation et suspend la progression de sa jauge sans dommage direct. Les 4 s de base sont modulées par l’outil et la résistance de la cible. | 12 s |
| `ME2-POW-GETH-SHIELD` | Légion, atelier post-loyauté | `gethShieldBoost` restaure jusqu’à la moitié du bouclier maximal. Pendant 8 s, sa régénération reprend 1 s après un impact et gagne 6 points par seconde. La capacité maximale reste fixe. | 16 s |
| `ME3-POW-DEFENSE-MATRIX` | EDI, profil ME3 | `defenseMatrix` réduit les dégâts reçus de 30 % et ralentit sa jauge de 20 % pendant 15 s. `purgeDefenseMatrix` sacrifie ce temps restant pour restaurer jusqu’à la moitié du bouclier maximal. | 20 s pour la matrice, 3 s pour la purge |

La purge est une seconde commande de la même fiche. Elle conserve le délai de réactivation de la matrice. Les recharges suivent le multiplicateur de l’équipement. La vitesse des autres combattants et celle des recharges restent indépendantes des variations de jauge du Soldat et d’EDI.

## Parcours de contrôle

1. Pour chaque Soldat, activer **Poussée d’adrénaline** avec un chargeur suffisamment rempli. À vitesse de base, la jauge suivante est prête en 2,5 s. Un ordre de couverture renonce au bonus de tir. Un ordre refusé le conserve.
2. Avec Mordin, vérifier que **Choc neural** est indisponible devant les deux boucliers. Exposer la cible organique avec une rafale. Vérifier le refus sur la cible mécanique puis confirmer sur l’organique. Le compte à rebours se lit sur la cible. La stase, la barrière, un bouclier temporaire actif ou une résistance totale empêchent aussi l’ordre.
3. Avec Légion, attendre que les mannequins réduisent le bouclier. **Renfort de bouclier geth** s’applique à Légion seul. Un bouclier plein empêche de dépenser la jauge. Les effets ne se cumulent pas.
4. Avec EDI, activer **Matrice défensive**, subir une attaque puis **Purger la matrice**. Vérifier la remontée du bouclier, la disparition de la protection et le retour de la jauge à sa vitesse initiale. Une purge sans matrice ou à bouclier plein est refusée.
5. Revenir à la préparation et relancer l’essai. Les états, les jauges et les recharges sont réinitialisés. L’export de la préparation conserve les profils et équipements sans mémoriser de bonus de combat.

## Sources et limites

La sélection part des fiches des catalogues [ME2](../universe/catalogs/ME2.json) et [ME3](../universe/catalogs/ME3.json), de leurs références `ME2-SRC-POWERS`, `ME3-SRC-POWERS`, `ME2-SRC-SQUAD` et `ME3-SRC-SQUAD`, et des [préparations](../../src/universe-powers.js) existantes. L’attribution au Soldat ME2 reprend la référence du manuel PC déjà enregistrée. Les durées, dégâts, résistances et coûts sont des choix ATB du projet. Le travail couvre les règles jouables et leurs retours textuels. Il ne reproduit ni progression de loyauté, ni arbres de rangs, ni animation ou audio dédiés. La campagne ME1 et les prologues conservent leurs restrictions.

## Vérifications sur la base `9d53463`

Les 12 [nouveaux tests natifs](../../tests/chronicle-powers-lot28.test.js) exercent les cinq fiches, les refus sans consommation de ressources ou de hasard, les changements de période, le KO, les canalisations, la pause, l’export et la reprise. Avec Node 24.19.0, les 364 tests de la sélection suivante ont réussi.

```sh
node --test --test-concurrency=2 tests/chronicle*.test.js tests/combat*.test.js tests/campaign-talents.test.js tests/completion-chronicles-powers.test.js tests/continuation-chronicles.test.js tests/universe-*.test.js
```

Le [parcours Chromium](../../scripts/chronicle-powers-lot28-browser.mjs) s’exécute contre le serveur Vite de développement avec `?qa`. Il utilise les commandes de l’interface et avance uniquement le temps de simulation par le mécanisme de test existant.

```sh
GAME_URL=http://127.0.0.1:4828 CHRONICLE_POWER_STEP=1 PLAYWRIGHT_EXECUTABLE_PATH=/usr/bin/chromium node scripts/chronicle-powers-lot28-browser.mjs
```

`PLAYWRIGHT_EXECUTABLE_PATH` permet de choisir Chromium. `CHRONICLE_POWER_SCREENSHOTS` active les captures dans le répertoire indiqué. Avec `CHRONICLE_POWER_STEP=1`, Playwright suspend l’horloge du navigateur entre les pas de simulation afin que les effets brefs restent observables sur les machines sans accélération graphique.

Le parcours des cinq fiches a réussi sous Chromium 154, avec six captures examinées en 1440 × 1000. Ce contrôle porte sur les commandes, le ciblage, les coûts et les indicateurs d’état. Après ajustement du dernier pas de régénération, un contrôle complémentaire sous Chromium a chargé les modules à neuf et mesuré le renfort geth après un impact unique. Hors couverture et avec assez de bouclier manquant, le gain atteint 2,1 points après 1,3 s et 49 points après 8 s. L’indicateur disparaît alors. La fluidité en temps réel et les autres résolutions restent à évaluer.

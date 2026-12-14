# Lot 28 · Avancement du jeu et de votre partie

**14 décembre 2026** · Base [9d53463](https://github.com/darknigthmare/Mass-Effect-Relay-Chronicles/commit/9d5346303b2ca2e29c4f8e740e6b0ab85a431ad7) · Code [1d2e9a3](https://github.com/darknigthmare/Mass-Effect-Relay-Chronicles/commit/1d2e9a33c54d0b8c913d79d56d0f39bf606df038)

[Classeur filtrable](Progression_Relay_Chronicles.xlsx) · [28 catalogues et 27 catégories](avancement.md) · [Données JSON](statistiques.json) · [Méthode et annexes](perimetre.md) · [Vérifications](qa/verification.json)

## Suivre votre partie

Dans **Journal → Progression**, retrouvez la prochaine mission, les assignations et les ravitaillements déjà repérés. Le pourcentage compte les **8 missions et 16 assignations** du personnage. L’une des assignations dépend de son origine. Les décisions qui ferment une piste laissent cette piste dans le total. Les zones, rencontres, étapes intermédiaires et découvertes ont des compteurs distincts.

![Journal de la Citadelle avec deux missions terminées et une opération suivie](qa/citadelle.png)

[Calcul et suivi des objectifs](journal.md) · [Journal sur mobile](qa/journal-mobile.png)

À bord, **Commando → Échanges à bord** permet de reprendre en priorité une réponse interrompue ou d’ouvrir le prochain sujet inédit. Les dialogues entendus restent accessibles dans la mesure où le récit les autorise. Le bouton **Retour au commando** ramène au répertoire après ce raccourci. Le journal des conversations, les conditions d’accès et les choix existants déterminent la liste. Elle n’ajoute ni réponse automatique ni bonus. Les notes de relation restent des notes privées.

[Répertoire à bord](qa/echanges.png) · [Tests de reprise et d’indisponibilité](../../tests/ship-exchanges.test.js)

## Avancement de la production

Depuis le **titre** ou la **pause**, ouvrez **Catalogue de production**. Sélectionnez une priorité pour voir ses fiches ouvertes, ou dépliez une ventilation pour choisir une œuvre ou une catégorie. Combinez ensuite le catalogue, la catégorie, la priorité, le statut et la recherche. Le taux du périmètre reste calculé avant le statut et la recherche. **Réinitialiser** efface les filtres.

![Catalogue de production et raccourcis de priorité](qa/registre.png)

| Périmètre | Validé | Taux | À terminer |
| --- | ---: | ---: | ---: |
| Total | 403 / 6 711 | 6,0 % | 6 308 |
| Principal | 220 / 1 385 | 15,9 % | 1 165 |
| Compléments | 183 / 5 326 | 3,4 % | 5 143 |
| P0, tous catalogues | 250 / 787 | 31,8 % | 537 |

Les cinq nouvelles fiches de pouvoirs passent de **Défini à Prototype**. Les 28 catalogues comptent désormais **5 687 Défini, 621 Prototype, 0 Intégré et 403 Validé**. Une validation peut porter sur une référence ou un test technique. Les fiches ne mesurent ni le temps de travail restant ni la fidélité artistique. Les scénarios d’essai et les images candidates font l’objet d’un [comptage distinct](perimetre.md).

## Jouer aux nouveautés

| Entrée | Changements et périmètre | Illustration |
| --- | --- | --- |
| [Thérum](exploration.md) | Conduire sur la route ou par l’ouest. Les trois postes indiquent quand descendre et où franchir le passage à pied. Les trajets et les arrêts tiennent compte du terrain et de la progression enregistrée. | [Premier arrêt](qa/therum.png) |
| [Chroniques · interventions BD](terrain-bd.md) | Cinq interventions à deux itinéraires ajoutent des rondes. Observer le cycle, solliciter un signal, temporiser ou arrimer le support avant de risquer une interruption. | [Ronde et fenêtre de passage](qa/interventions/comic-field-keyboard.png) |
| [Chroniques · essais ATB](pouvoirs.md) | Dans les préparations compatibles, essayer la poussée d’adrénaline, le choc neural, le renfort de bouclier et la matrice défensive avec purge. Les 73 fiches accessibles se répartissent entre les ateliers et les périodes. | [Matrice active](qa/matrice.png) |
| [Options · configurer la manette](commandes.md) | Réaffecter neuf actions, permuter les sticks, régler la zone morte et le mode de course. Tester avant d’appliquer. Le HUD suit les réglages. Armax conserve ses commandes de duel. | [Essai du profil](qa/manette.png) |

## Résultats des contrôles

La suite native passe les **1 718 tests**. La compilation Vite transforme 238 modules et signale des fichiers de plus de 500 ko après minification. Les 439 fichiers servis en HTTP ont la même empreinte que le build final et ses douze fichiers JavaScript sont dépourvus du crochet de test privé. Le rappel sur les limites du taux apparaît dès l’ouverture. Un [parcours des archives](../../scripts/continuation-catalogue-public.mjs) vérifie les filtres, toutes les œuvres, leurs sources et le retour à la partie. Les sept [captures du parcours public](qa/progression.json) ont été relues. Les [douze contrôles des interventions](qa/interventions/comic-field-watch.json) ont été exécutés sur un build intermédiaire avant les derniers ajustements des profils et de la régénération du bouclier.

Le [rapport technique](qa/verification.json) conserve les versions, limites et empreintes du code. Le bilan ne cumule pas les suites ciblées avec les 1 718 tests dont elles font partie.

## Vérifier les données

Les [cinq changements de statut](plan-pouvoirs.json) ont été appliqués avec le [pipeline du dépôt](../../scripts/catalog-progress.mjs), à partir des [tests des premiers prototypes](qa/pouvoirs-atb.json). Ce plan est historique. Les correctifs de régénération du bouclier, de refus d’une commande invalide et d’isolation de la priorité ont ensuite été revérifiés sur le code final. Seuls les classeurs ME2 et ME3 changent parmi les 27 compléments.

Depuis la racine, utiliser Node 24 et Python avec openpyxl 3.1.5. Les contrôles du registre sont indépendants du navigateur.

```sh
npm run build:universe -- --check
npm run progress -- --check
npm run audit:fidelity -- --include-universe --output test-results/fidelity-lot28.json
python3 scripts/build-lot28-workbook.py --check
python3 scripts/package-universe-workbooks.py --check
npm test
npm run build
```

Pour le parcours public du catalogue, du journal et des conversations, servir le build avec `npm run preview -- --host 127.0.0.1 --port 4208 --strictPort`, puis, dans un deuxième terminal, lancer la commande suivante avec Playwright et Chromium installés.

```sh
GAME_URL=http://127.0.0.1:4208/ PLAYWRIGHT_EXECUTABLE_PATH=/usr/bin/chromium node scripts/lot28-progress-browser.mjs
```

Les [contrôles navigateur](qa/progression.json) comparent les exports avant et après consultation en excluant le temps joué, puis vérifient séparément l’enregistrement d’un nouveau sujet. Les captures utilisent Chromium sous Linux. Les tests de Thérum [acquittent les rencontres](qa/therum.json) à la frontière du moteur de carte. Les ateliers de pouvoirs avancent l’horloge de test en développement. Le parcours des 24 quêtes repose sur les transitions natives. Aucun de ces essais ne constitue une campagne jouée de bout en bout, un test Windows ou un contrôle sur téléphone et manette physiques.

## Travail restant

Les plus gros groupes P0 sont les quêtes principales (239), les vérifications qualité (165), la continuité (67) et les systèmes (38). Dans le principal, 60 P0 restent ouverts, dont les trois rencontres de chacune des sept zones de combat. Les classeurs complémentaires décrivent encore de nombreuses adaptations partielles. Les contrôles croisés des ressources, les scènes et les comparaisons de fidélité restent à effectuer fiche par fiche. Pour Armax, 281 identités sur 326 disposent d’une image candidate, 45 restent sans image et aucune n’est certifiée.

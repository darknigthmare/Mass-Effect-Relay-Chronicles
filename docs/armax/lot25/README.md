# Lot 25 — Relais, assistances et séries de boss

Le 14 décembre 2026, sur la branche `feat/armax-nacre-repertoire`, à partir du [lot 24](../lot24/README.md) au commit `f910359`. Le code de ce lot est au commit `a5c2e9f`. Le point d’entrée reste **Armax · duel 2D** depuis le titre ou la pause.

## Composer une équipe

En **Duel contre l’IA** ou **Duel local**, ouvrir **Format**. Chaque équipe peut choisir deux des dix combattants de Nacre. Un même combattant peut être présent des deux côtés. Les guides de la pause suivent le combattant en jeu et son partenaire, y compris après le relais.

| Commande | J1 | J2 | Manette standard |
|---|---|---|---|
| Relais ou soutien | R | 0 | L3 |
| Provocation | T | Retour arrière | R3 |
| Pause et guides | Échap | Échap | Start |

Les boutons à l’écran commandent J1. Les autres raccourcis du [duel local](../lot24/README.md) restent disponibles. Pour essayer un relais, avancez et touchez quatre fois avec Léger en laissant l’adversaire récupérer entre les coups. Les 32 points gagnés permettent de dépenser 25 points pour la relève.

![Le combattant actif de J1 vient de changer. Mara conserve sa vie en réserve.](qa/tag-transfer.png)

**Relais.** Le retrait commence au sol. Le remplacement se fait au pas 18 et l’entrée se termine au pas 42, à 60 pas par seconde. L’adversaire peut interrompre le retrait. Après le transfert, ses coups touchent le nouvel arrivant. Les deux membres partagent les points de coordination, mais conservent individuellement PV, protection et ressources. La réserve ne régénère ni PV ni protection. Le délai de rappel est de trois secondes de jeu. Au KO, le survivant entre gratuitement. À la limite de temps, le jeu compare la part de vie restante de chaque équipe puis sa protection.

**Assistance.** Le joueur garde son combattant et appelle un partenaire vulnérable pendant une seconde. Son KO le rend indisponible pour le reste de la manche. Celui du combattant principal décide du résultat. Le délai de rappel est de dix secondes de jeu. Tavin intercepte un projectile léger, Dalo rend jusqu’à 60 de protection et Ilyra écarte l’adversaire. Les dix soutiens suivent les [fiches individuelles](../../../DLC/LesDettesDeNacre/NACRE_ROSTER_BIBLE.md) pour le prix de 25 points. Ce choix diffère de l’hypothèse générique à 50 points du [guide des équipes](../bible/EXTENSION_01_EQUIPES_ET_BONUS.md).

[Appel d’Ilyra](qa/assist-call.png) · [Guide de J2 sur mobile](qa/assist-guide-mobile.png) · [Commandes tactiles et provocation](qa/assistance-mobile.png)

**Provocations.** Les dix répliques ne donnent aucun bonus. Le personnage reste exposé pendant la réplique. Les signaux du relais et de l’assistance passent par le volume des effets du jeu. Les messages écrits restent présents quand le son est coupé.

## Apprendre et choisir son adversaire

Le duel libre contre l’IA propose **Découverte**, **Standard** et **Vétéran**. Les deux nouveaux niveaux ajustent la fréquence des décisions et les choix de déplacement, de défense, de ressources et d’enchaînement. Les statistiques des combattants restent identiques. Le comportement Standard du duel individuel est conservé. Les niveaux du duel libre ne modifient pas la campagne, les tournois ou les boss.

Dans **Entraînement → Exercices**, huit leçons sont communes à tous les duels. Elles abordent l’approche, les deux gardes, la prise, la punition, l’enchaînement après une touche, la récupération de protection et la super. Les quatre autres dépendent du duel choisi.

| Exercice | Exemple de sélection |
|---|---|
| Approche sous tir | Tavin comme cible, règles classiques |
| Rechargement | Mara en J1, Répertoire Nacre |
| Défense biotique | Ilyra comme cible, Répertoire Nacre |
| Interruption du déploiement | Tavin ou Keela comme cible, Répertoire Nacre |

**Réglages** change le côté, la distance, la vie, la protection, la jauge et les ressources applicables. Huit comportements de cible sont disponibles en mode libre. **Analyse** indique les dernières commandes, la distance et les dégâts observés. Les zones représentent les tests de portée du moteur, avec les pieds et les centres des projectiles comme points de référence. L’enregistrement de la cible et la progression des exercices restent en mémoire pendant la séance.

![Analyse des contacts pendant l’entraînement](qa/practice-analysis.png)

## Tournoi et série de boss

- **Tournoi** propose 4, 8 ou 16 places. Le format à 16 ajoute six miroirs IA, identifiés dans le tableau. Un nouveau tirage est possible avant le premier combat. Les autres duels sont simulés par le moteur. Le forfait qualifie l’adversaire et termine le tableau. Pour reprendre plus tard, choisir **Enregistrer le tableau** entre deux tours. Il existe un seul emplacement manuel.
- **Série de boss** propose les dossiers 01, 03, 11, 17 et 20 ou l’intégrale des vingt dans l’ordre. Les trois tentatives sont communes à la série. Chaque victoire rend 25 % des PV maximum sans les dépasser. La protection est restaurée et la jauge remise à zéro. Un échec fait reprendre le même boss avec les PV du début du combat. Un abandon après chargement décompte une seule tentative, même après plusieurs rechargements. Une erreur de chargement n’en consomme aucune.
- **Score de série** donne 1 000 points par victoire, plus un point par pourcentage entier de vie restant et par seconde entière gagnée sur 99. Le temps total cumule les duels terminés. Les abandons, les pauses et les arrêts sur impact en sont exclus.

[Tableau à 16 places](qa/tournament-16.png) · [Série de cinq boss](qa/rush-5.png) · [Reprise après abandon](qa/rush-resume-mobile.png)

En série, les quinze boss mobiles repèrent deux impacts identiques rapprochés, de même hauteur, à 150 pas d’intervalle au maximum. Ils préparent une garde haute ou basse pendant 72 pas après l’étourdissement. Une frappe bloquée déclenche une riposte à courte portée. Une attaque basse passe sous la garde haute. Une frappe aérienne passe la garde basse. Il est aussi possible de patienter ou d’utiliser une prise. Les cinq structures fixes conservent leurs phases habituelles.

Les [800 essais simulés](qa/rush-balance.json) croisent les dix profils, les deux règles et vingt boss avec deux stratégies. Chaque duel démarre à pleine vie. Avancer et répéter Lourd donne 178 victoires sur 200 en Classique et 92 sur 200 en Répertoire. Répondre à la garde haute par un léger bas donne 200 sur 200 dans chaque règle. **Cette seconde routine reste trop fiable.** Les tests de parcours avec report des PV, reprise après chaque victoire et les deux tailles de série sont séparés de cette mesure.

## Suivi, sauvegardes et limites

Les **Archives de Nacre** donnent accès aux [six collections](qa/archives-mobile.png) déjà illustrées, sans condition de progression. Le [complément du catalogue](production-catalog-delta.json) et le [classeur à neuf feuilles](Armax_Nacre_Lot25.xlsx) reprennent les 326 identifiants et les 281 images candidates. Le prototype utilise les 110 visuels de Nacre. Aucun nouveau PNG de production. Les 45 visuels historiques manquants restent ouverts. Aucune validation artistique 1:1.

Le tournoi utilise `relay.armax.nacre.tournament.v1` et la série `relay.armax.nacre.rush.v1`. Les deux contrôlent leur version, leurs paramètres et la cohérence des résultats à la reprise. Si le stockage local est inaccessible, la série reste disponible dans la session Armax. Le duel libre, le jeu local, les Archives et les exercices ne modifient ni le RPG, ni les Chroniques, ni la route personnelle de Nacre.

Le format hybride, les relais au milieu d’un enchaînement, les supers en duo, le jeu en réseau et la destruction du drone autonome restent à développer. Les poses restent fixes et certaines attaques ou mécaniques de boss sont condensées. Les valeurs de portée, de dégâts et de difficulté restent à équilibrer avec des joueurs.

## Reproduire les vérifications

Les [résultats et empreintes](qa/verification.json) couvrent Node 24, Linux et Chrome for Testing avec WebGL logiciel. Les fenêtres mobiles, gestes tactiles et manettes sont simulés. Le contrôle de conclusion de route utilise une sauvegarde de test. Aucun essai de manette ou de téléphone physique, de Windows ou d’Excel natif.

Depuis la racine avec les dépendances du projet et openpyxl, exécuter les commandes suivantes. Omettre `--check` sur le script du lot 25 pour régénérer le complément et le classeur.

```sh
python scripts/build-armax-lot24.py --check
python scripts/build-armax-lot25.py --check
node scripts/armax-rush-check.mjs
node --test tests/armax-*.test.js
npm test
npm run build
npm run preview -- --host 127.0.0.1 --port 4193
```

Dans un deuxième terminal, définir `PLAYWRIGHT_EXECUTABLE_PATH` si Chromium est ailleurs que dans `/usr/bin/chromium`.

```sh
export GAME_URL=http://127.0.0.1:4193/ ARMAX_QA_DIR=test-results/lot25-final
node scripts/armax-browser.mjs
node scripts/armax-repertoire-browser.mjs
node scripts/armax-modes-browser.mjs
node scripts/armax-access-browser.mjs
```

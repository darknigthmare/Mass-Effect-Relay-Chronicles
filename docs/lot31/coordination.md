# Coordination ATB

Depuis le titre, ouvrir **Chroniques**, sélectionner un récit et sa période puis choisir **Coordination ATB**. Le sélecteur au-dessus du terrain permet de passer d’un dossier à l’autre dans la même période. Lorsqu’un dossier de lecture est déjà ouvert, il est proposé en premier.

Pour découvrir le système, choisir **Redemption → Dossier du duo**. Le premier signal apparaît sur la passerelle. Feron peut y préparer l’accès en 1,3 seconde. Une action personnelle réussie avec au moins 0,3 seconde d’avance ajoute un point en réserve. Le prochain signal indique où positionner le partenaire.

![Postes et ordres du duo](qa/coordination-duo.png)

## Cinq signaux, trois postes

- La décision peut prendre tout le temps voulu. La jauge démarre quand on donne un ordre. Les durées et l’issue attendue sont lisibles sans son.
- Un déplacement long, une spécialité inadaptée ou deux actions successives du même équipier retardent la préparation. Si le poste est occupé, les deux équipiers échangent leurs places.
- La couverture dépense un point de réserve et garantit le passage. **Anticiper la relève** sacrifie le signal actuel pour gagner deux points et partir au poste suivant. La réserve est plafonnée à trois.
- **Espace** interrompt ou reprend la préparation. Perdre le focus met la jauge en pause. Les vitesses ×0,5, ×1 et ×1,5 ajustent la durée d’attente. Les limites et le score sont exprimés en temps de simulation.
- Quatre réussites suffisent. Deux signaux perdus terminent immédiatement l’exercice. Le journal récapitule chaque action. **Recommencer** demande confirmation et efface uniquement cet essai.

## Répartition

| Récit | Périodes | Exercices | Particularité |
| --- | ---: | ---: | --- |
| Redemption | 1 | 5 | Infiltration en solo ou en duo selon le segment |
| Evolution | 2 | 4 | Couverture et perturbations de l’artefact |
| Invasion | 1 | 3 | Garde locale ou appui temporaire |
| Homeworlds | 6 | 7 | Protagoniste propre à chaque numéro, soutien local dans les archives |
| Foundation | 13 | 13 | Équipes des différents souvenirs, dont le tandem des numéros 5 et 6 |
| Incursion | 1 | 1 | Défense des quais face à trois types de menaces |
| Inquisition | 1 | 2 | Témoignages et circulation d’un rapport |
| Conviction | 1 | 1 | Dégagement sans butin |
| He Who Laughs Best | 1 | 1 | Navigation en solo sur trois axes |
| Discovery | 1 | 4 | Surcharge, liaison, protection et passage |
| Blasto | Hors chronologie | 1 | Tournage et choix du raccord final au studio |

## Sauvegarde et limites

Les 41 dossiers de lecture conservent leurs ordres dans les chroniques de leurs 28 périodes. La reprise recalcule les positions, les délais, la réserve et le bilan à partir des ordres et de la charge en cours. Les champs inconnus, un ordre inaccessible ou un état impossible invalident la reprise. La lecture, les décisions de campagne et leurs récompenses suivent leur propre progression.

Dans **Blasto → Studio ATB · fiction**, après une prise réussie, les deux indices de montage proviennent de la première et de la dernière intervention réussies. Le joueur choisit un raccord de mouvement ou un arrêt sur image. Le studio présente une conclusion écrite et la conserve localement. Un second montage exige une nouvelle prise. La période reste fermée et aucun personnage, objet ou crédit ne quitte ce studio.

Ce sont des exercices originaux sur un terrain schématique commun. Les épreuves utilisent des distributions, des incidents et des positions propres aux dossiers. Leur réussite ne prétend pas valider une scène, une illustration, une adaptation intégrale ni les autres systèmes de combat.

## Vérification

Sur la base `9654988` et les modifications du lot 31, les [52 tests ciblés](../../tests/lot31-coordination.test.js) couvrent entre autres le parcours sans faute des 42 exercices, les échanges, la fatigue, la réserve, les défaites, l’export et la reprise. Le [parcours Chromium](qa/coordination.json) joue un dossier de chacun des onze récits avec son coupé sur la compilation web. L’horloge du navigateur est pilotée par Playwright. Le jeu reste en mode public.

Le contrôle relit le même ordre en pause, les positions après le premier signal, les commandes disponibles et le journal complet. Il vérifie une défaite, un changement de dossier et l’import de la chronique. Le jeu est ensuite rechargé avant et après le montage du studio. Le contrôle simule un refus d’écriture dans le stockage local. Il vérifie que la fenêtre reste ouverte, que l’abandon explicite conserve la dernière sauvegarde et qu’un nouvel essai peut réussir après rétablissement du stockage. Le format [390 × 844](qa/coordination-cap.png) est émulé. Les interactions de cette vérification se font au clavier.

```sh
node --test --test-reporter=tap tests/lot31-coordination.test.js
npm run build
npm run preview -- --host 127.0.0.1 --port 4332 --strictPort
# Dans un second terminal
GAME_URL=http://127.0.0.1:4332/ node scripts/lot31-coordination-browser.mjs
```

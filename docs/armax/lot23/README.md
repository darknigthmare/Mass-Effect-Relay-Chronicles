# Lot 23 — Répertoire Nacre

Le 14 décembre 2026, depuis `main` au commit `1e06e94394e5ca1c191c68031638bf42d89746d6`. La [bible des combattants](../../../DLC/LesDettesDeNacre/NACRE_ROSTER_BIBLE.md) et la [bible du monde](../../../DLC/LesDettesDeNacre/NACRE_WORLD_BIBLE.md) décrivent les créations originales. Le [lot 22](../lot22/README.md) reste le bilan historique du premier prototype.

## Jouer

Dans le titre ou la pause, ouvrir **Armax · duel 2D**. La sélection affiche les deux adversaires, leurs protections et le décor du prochain combat. **Classique** conserve les valeurs communes du lot 22. Pour utiliser le répertoire propre à chaque combattant, sélectionner **Règles → Répertoire Nacre**. Le **Guide des coups** reste accessible depuis la pause du duel.

| Action | Clavier | Manette standard, notation Xbox |
|---|---|---|
| Marcher, sauter, s’accroupir | Flèches ou ZQSD | Croix ou stick gauche |
| Garde haute ou basse | Arrière ou Maj, ajouter Bas | Arrière ou LB, ajouter Bas |
| Léger, moyen, lourd | J, K, L | X, Y, B |
| Spéciaux 1 à 4 | U, P, G, H | A, RT + X, RT + Y, RT + B |
| Super, coût 100 | I | LT |
| Prise et déprojection | O ou J + K | RB ou X + Y |
| Pause et reprise | Échap | Start |

Chaque profil dispose de neuf coups normaux (debout, accroupi, en saut), d’un coup directionnel, d’une prise, de quatre spéciaux et d’une super. Les séquences de la bible sont aussi acceptées avec les directions relatives suivies de U. Par exemple, 236S se joue bas, bas-avant, avant, U. Les raccourcis et les boutons tactiles donnent accès aux quatre emplacements sans exiger la séquence. Les timings de départ, les dégâts de base, les coûts et les hauteurs viennent des fiches. Les portées, déplacements, durées d’étourdissement et réactions restent des adaptations à la simulation à 60 Hz. Les supers condensent leurs dégâts en une action. Le drone est une zone, le camouflage atténue la silhouette et les neutralisations restent textuelles.

**Entraînement** permet de recommencer à portée de prise, remplir la jauge et lire les temps et dégâts. Enregistrer donne la main sur la cible pendant cinq secondes au maximum. Boucle rejoue ses entrées pendant que vous reprenez votre combattant. La mémoire de l’exercice reste locale au duel.

**Tournoi** tire un tableau déterministe de huit participants selon le combattant choisi. Trois victoires donnent le titre. Après une défaite, la simulation termine le tableau. Les rencontres entre IA utilisent le moteur du duel. Si une simulation dépasse huit manches ou 120 000 pas, le score puis l’ordre du tableau départagent les IA. Cette limite ne s’applique jamais au joueur. Quitter efface le tableau.

## Routes et reprise

Dans les nouvelles routes de Selek, Ilyra et Dalo, l’annexe de quarantaine accueille Halek Orr. Les parties du lot 22 gardent le Sapeur de facturation et son identifiant. L’absence des nouveaux champs conserve les règles classiques et l’ancien parcours. Les entrées invalides sont refusées. Seule la clé locale `relay.armax.nacre.campaign.v1` est utilisée. Remplacer une route existante demande confirmation.

Les dix routes proposent chacune une décision après la huitième victoire. Les vingt conséquences écrites pour cette adaptation suivent les dilemmes de la bible. Le choix est enregistré une fois et la conclusion peut être relue. Une ancienne partie achevée sans décision peut aussi en choisir une. Les dossiers de la campagne principale et des Chroniques restent séparés.

![Annonce de la première phase de Halek dans le build web](qa/halek-warning.png)

Les balises sont verrouillées à l’annonce. En phase 1, le câble désigne le secteur actif et la croix le leurre. En phase 2, le branchement alterne entre les deux modules. En phase 3, trois secteurs se déclenchent dans l’ordre affiché, espacés de douze pas, avec un impact maximum par séquence. Annonces de 48, 42 et 54 pas, puis récupérations de 30, 36 et 48 pas. La sonde, les balises destructibles et les sons dédiés restent à produire.

## Production et réserves

Le [complément du catalogue](production-catalog-delta.json) précise les changements par ID sur le [catalogue du lot 22](../lot22/production-catalog.json). Le [classeur](Armax_Nacre_Lot23.xlsx) réunit le bilan, les 326 fiches, les 160 coups et les 20 conséquences. Les 110 originaux disposent maintenant d’une image candidate. Parmi eux, 79 sont raccordés au prototype, dont 9 effets. Les 216 fiches héritées conservent leurs 45 visuels manquants. Aucune fiche ne reçoit de certification 1:1.

Le [PNG de Halek](../../../public/assets/armax/lot22/originals/bosses/nacre_boss_03.png) est une nouvelle création ImageGen fondée sur le brief de l’auditeur galarien. Le refus consigné au lot 22 reste historique. La création montre une blouse ivoire courte, une armure fine graphite, deux boîtiers à la ceinture et des pupilles sombres. Le PNG RGBA natif de 1 024 × 1 536 est conservé sans transformation. La pose fixe est tournée à droite, en miroir pour l’autre côté. Le rectangle alpha supérieur à 128 est [73, 11, 916, 1519], avec appui au bord inférieur et filtrage linéaire. La silhouette entière et les deux boîtiers sont visibles à taille native. La capture en jeu montre le cadrage dans l’annexe. La morphologie, la marche et les autres directions restent à revoir.

Les FX 04, 06, 07, 09, 14 et 19 rejoignent les bases 01, 05 et 15 selon les profils. Les formes géométriques assurent un repli. Les flèches au sol repèrent les positions physiques même quand les silhouettes sont visuellement écartées au contact. Les poses fixes, les bases d’effets et les décors plats restent à compléter par des animations, des phases et des couches de parallaxe. Les autres chantiers ouverts comprennent le jeu en équipe, le réseau, les accessoires, les autres mécaniques de boss et l’équilibrage.

## Vérifications

[Résultats et empreintes](qa/verification.json) · [Entraînement mobile](qa/training-mobile.png) · [Tableau mobile](qa/tournament-mobile.png) · [Décision de Selek](qa/decision.png)

- Node 24.19.0 sous Linux, 1 450 tests réussis dont 95 tests Armax. Les tests comparent les 160 démarrages d’action des deux côtés aux fiches, simulent 180 duels entre IA et vérifient les trois phases du triage, les routes, les choix et les refus de reprise.
- Build Vite de 183 modules. Les 437 fichiers servis en HTTP ont été comparés octet par octet au dossier dist. Aucun module JS de production ne contient le harnais de développement.
- Chromium 154 sous Linux, rendu WebGL logiciel. Six contrôles classiques à 1 440 × 1 000 et 390 × 844, puis cinq groupes Répertoire à 1 280 × 850 et 390 × 844. Le contrôle de conclusion utilise une sauvegarde de test achevée. Le tableau, sa première rencontre et la pause ont été vérifiés dans le navigateur. Les dix routes complètes et les 180 duels IA ont été testés en logique. Les manettes et entrées tactiles sont simulées. Aucun essai matériel ou Windows.
- Le générateur Python utilise Pillow pour mesurer les pixels. Le classeur séparé utilise openpyxl et se relit cellule par cellule. Les classeurs historiques sont conservés. Aucune exécution Excel native.

Depuis la racine, avec les dépendances du projet, Pillow et openpyxl installés, exécuter les commandes suivantes. Pour les deux dernières, servir le build dans un autre terminal avec `npm run preview -- --host 127.0.0.1 --port 4188`. Utiliser `PLAYWRIGHT_EXECUTABLE_PATH` si Chromium est ailleurs que dans `/usr/bin/chromium`.

```sh
python scripts/armax-build-runtime.py
python scripts/build-armax-lot23.py
npm test
npm run build
GAME_URL=http://127.0.0.1:4188 ARMAX_QA_DIR=test-results/armax-prod node scripts/armax-browser.mjs
GAME_URL=http://127.0.0.1:4188 ARMAX_QA_DIR=test-results/armax-prod node scripts/armax-repertoire-browser.mjs
```

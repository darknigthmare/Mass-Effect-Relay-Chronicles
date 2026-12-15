# Les 21 rencontres ATB de campagne

Les **21 rencontres** des sept chapitres concernés ont chacune été disputées deux fois en mode Actif et en difficulté normale. Le premier essai se termine par une défaite. Le second, lancé depuis **Reprendre le combat**, mène à la victoire et au retour sur le terrain. Le moteur a compté **1 414 actions** au cours des 42 combats.

[Planche des 21 rencontres](qa/arenes/planche.jpg) · [Rapport du navigateur](qa/rencontres.json) · [Script Playwright](../../scripts/lot34-encounters-browser.mjs)

## Du contact au retour sur le terrain

À Eden Prime, le [déploiement](qa/arenes/ENC-eden-prime-1-entry.jpg) montre la répartition des deux groupes et l’objectif du secteur. Au [premier ordre ennemi](qa/arenes/ENC-eden-prime-1.jpg), les barres d’action du commando et les cibles entourent le terrain. Le résultat se lit à la fois dans les postures, l’anneau lumineux et le texte à l’écran. Le [signal interrompu](qa/arenes/ENC-eden-prime-1-defeat.jpg) correspond à la défaite. La [voie libre](qa/arenes/ENC-eden-prime-1-victory.jpg) annonce la victoire.

Les noms des rencontres ouvrent les captures en **1 280 × 720**. La colonne « Départ » indique le nombre d’ennemis visibles au début du combat. Les deux dernières colonnes mesurent les secondes de simulation ATB. La durée réelle dépend du rythme des ordres et des pauses du joueur.

| Chapitre | Rencontre | Départ | Premier ordre adverse | Défaite (s) | Victoire (s) |
| --- | --- | ---: | --- | ---: | ---: |
| Eden Prime | [Patrouille geth](qa/arenes/ENC-eden-prime-1.jpg) | 2 | Tir contrôlé | 129,97 | 15 |
| Eden Prime | [Les quais de la colonie](qa/arenes/ENC-eden-prime-2.jpg) | 3 | Avancer | 118,92 | 20 |
| Eden Prime | [Défense de la balise](qa/arenes/ENC-eden-prime-3.jpg) | 2 | Tir contrôlé | 132,27 | 15 |
| Thérum | [Avant-poste minier](qa/arenes/ENC-therum-1.jpg) | 2 | Tir contrôlé | 120,72 | 10 |
| Thérum | [Accès aux ruines](qa/arenes/ENC-therum-2.jpg) | 2 | Tir contrôlé | 119,97 | 15 |
| Thérum | [Protection du site](qa/arenes/ENC-therum-3.jpg) | 3 | Rafale | 82,52 | 28,5 |
| Féros | [La route d’ExoGeni](qa/arenes/ENC-feros-1.jpg) | 3 | Tir contrôlé | 114,02 | 20 |
| Féros | [Les profondeurs](qa/arenes/ENC-feros-2.jpg) | 3 | Avancer | 116,17 | 25 |
| Féros | [Le Thorien](qa/arenes/ENC-feros-3.jpg) | 2 | Avancer | 287,87 | 79,5 |
| Novéria | [Accès de sécurité](qa/arenes/ENC-noveria-1.jpg) | 2 | Rafale | 129,62 | 15 |
| Novéria | [Laboratoires contaminés](qa/arenes/ENC-noveria-2.jpg) | 3 | Avancer | 76,52 | 15 |
| Novéria | [Matriarche Bénézia](qa/arenes/ENC-noveria-3.jpg) | 2 | Projection | 94,47 | 56 |
| Virmire | [La plage](qa/arenes/ENC-virmire-1.jpg) | 3 | Rafale | 107,92 | 25 |
| Virmire | [Installation de recherche](qa/arenes/ENC-virmire-2.jpg) | 2 | Tir contrôlé | 139,67 | 30 |
| Virmire | [Saren Arterius](qa/arenes/ENC-virmire-3.jpg) | 2 | Projection | 94,02 | 42,5 |
| Ilos | [Les jardins oubliés](qa/arenes/ENC-ilos-1.jpg) | 2 | Tir contrôlé | 127,12 | 15 |
| Ilos | [Les galeries](qa/arenes/ENC-ilos-2.jpg) | 2 | Sabotage | 286,62 | 15 |
| Ilos | [Défense du Conduit](qa/arenes/ENC-ilos-3.jpg) | 3 | Tir contrôlé | 122,42 | 25 |
| Citadelle assiégée | [Quais en flammes](qa/arenes/ENC-citadel-finale-1.jpg) | 3 | Tir contrôlé | 128,77 | 25 |
| Citadelle assiégée | [Défense de la tour](qa/arenes/ENC-citadel-finale-2.jpg) | 2 | Rafale | 112,22 | 28 |
| Citadelle assiégée | [Saren — confrontation finale](qa/arenes/ENC-citadel-finale-3.jpg) | 1 | Surcharge | 230,02 | 35 |

Les 49 adversaires des groupes de départ suivent les compositions déclarées dans le jeu. Les renforts sont comptés à part. Sur Féros, les six nœuds du Thorien se succèdent. Sur Novéria, le commando doit passer trois vagues avant de pouvoir cibler Bénézia. Le champ `waves` du rapport donne les identifiants des adversaires visibles au début de chaque phase.

## Conditions de vérification

- **Démarrage** · Le [générateur de parties](../../tests/helpers/lot34-encounters.js) prépare une sauvegarde devant chaque point de mission. Les prérequis du chapitre courant passent par les transactions du moteur. Certains chapitres antérieurs utilisent la compatibilité des anciennes sauvegardes. Le scénario importe le fichier puis déclenche le contact avec E.
- **Première tentative** · Le commando ne reçoit aucun ordre. Le scénario vérifie le premier ordre ennemi dans le moteur et sur le personnage animé, puis avance le combat jusqu’à la défaite. Il relit la sauvegarde et compare les crédits, l’expérience et les rencontres déjà gagnées avec les valeurs de départ.
- **Reprise** · Le bouton de reprise recrée le groupe de départ avec les mêmes points de vie et les mêmes boucliers. Le [pilote de campagne](../../scripts/helpers/campaign-battle.mjs) donne des ordres autorisés. Les deux combats à phases disposent d’un pilotage distinct qui laisse les renforts agir et produit un rendu à chaque nouvelle vague.
- **Sortie** · Le scénario valide la victoire, passe les dialogues de fin éventuels et vérifie la reprise de l’exploration. Les acteurs du combat, l’anneau de scène et les effets doivent disparaître. La sauvegarde doit contenir une victoire de plus et les gains affichés dans l’état courant.
- **Portée** · Les 21 parties ont été importées successivement sous Chromium 154.0.8037.57 et Linux, sur une seule page Vite de développement. Les mesures couvrent les rencontres condensées du dépôt. Les captures et le relevé des poses échantillonnent les animations. Le temps du moteur et les transitions sont accélérés. Cette vérification ne mesure ni la fluidité en temps réel ni la fidélité artistique aux œuvres d’origine.

## Reproduire le parcours

Démarrer le serveur depuis la racine du dépôt.

```sh
npm run dev -- --host 127.0.0.1 --port 4334 --strictPort
```

Dans un deuxième terminal, exécuter le parcours avec Chromium. La sortie par défaut est `test-results/lot34-browser`. Chaque fichier de capture peut être retrouvé dans le sous-dossier `arenes` par son nom dans le rapport.

```sh
PLAYWRIGHT_EXECUTABLE_PATH=/usr/bin/chromium node scripts/lot34-encounters-browser.mjs
```

Ajouter un ou plusieurs identifiants de terrain à la commande pour cibler uniquement ces rencontres, par exemple `feros:boss noveria:boss`. Le rapport partiel ne permet pas la validation des 21 rencontres.

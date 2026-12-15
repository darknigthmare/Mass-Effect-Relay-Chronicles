# Shepard · Dossier et relève

Depuis **Échap → Dossier Shepard** ou **C → Dossier Shepard**, la tenue s’affiche à côté du journal. Personnaliser le visage ou l’armure dans l’atelier puis appliquer la modification met à jour le portrait du dossier, du panneau d’équipement et des dialogues de Shepard. Les présentations par défaut gardent les illustrations du projet.

![Tenue et journal de bord](qa/shepard-female-dossier.jpg)

## Tenir son journal

| Période | Ce que Shepard consigne | Choix possibles |
| --- | --- | --- |
| Avant la fin de la première visite à la Citadelle | Origine et habitudes de classe | Rejoindre l’équipage ou rester au calme |
| Après la Citadelle et avant la fin de Virmire | Profil psychologique et prise de commandement | Confier la relève ou faire une ronde |
| Après la perte confirmée sur Virmire | Souvenir de la personne disparue | Garder une trace ou rejoindre le groupe |

Le prochain texte peut reprendre un souvenir de la période précédente. **Plus tard** laisse le choix ouvert pendant la période. La réponse confirmée est définitive et peut être relue. Le journal reste privé et n’accorde ni expérience ni bonus de réputation. Pendant un combat, les commandes d’enregistrement restent désactivées.

Une sauvegarde sans champ `shepardLog` conserve ses lacunes. Le chargeur accepte uniquement des réponses connues et des périodes déjà atteintes. La troisième période demande une décision explicite sur Virmire. Le menu n’invente aucune perte à partir d’un ancien historique incomplet.

[Première entrée](qa/shepard-female-entree.jpg) · [Autre origine](qa/shepard-male-entree.jpg) · [Écran étroit](qa/shepard-female-mobile.jpg)

## Revenir au combat

La relève dure 0,55 seconde. Le jeu enchaîne la pose au sol, la pose fléchie et le retour en position active. Les points d’appui et les proportions viennent des atlas du dépôt. Une action engagée reste prioritaire. Quand le groupe gagne avec Shepard à terre, la même séquence accompagne le retour à l’exploration. Le départ en mouvement l’interrompt et la réduction des mouvements la désactive. Ce traitement visuel conserve les règles de victoire et les gains.

## Contrôles et limites

Les [tests natifs](../../tests/lot35-shepard.test.js) couvrent 108 combinaisons d’identité, les fenêtres de réponse et les sauvegardes. Le [scénario Chromium](../../scripts/lot35-shepard-browser.mjs) compare les portraits et les données de reprise de deux parties. Il mesure les dimensions et la rotation des quatre poses de combat de chaque présentation. Pour isoler la relève, le test provoque les événements de rendu et force les PV, y compris juste avant de valider une victoire obtenue avec les ordres ATB.

Le [rapport](qa/shepard.json) concerne les critères de commandement et de poses de combat. Le portrait vectoriel représente les détails du visage. À l’échelle du terrain, la silhouette et les couleurs de l’atelier portent l’identité du personnage. Les coiffures et les traits fins du portrait restent à reproduire sur les sprites. La fiche détaillée `CHC-apparence-de-shepard` reste ouverte. Les trois textes du journal sont des scènes originales de cette adaptation.

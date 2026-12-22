# Configurer la manette du RPG

Le lot 28 part de `9d53463`. La configuration des boutons figurait parmi les points ouverts du [registre P0/P1](../PRIORITIES.md). Le jeu conserve la disposition standard au premier lancement. Le réglage concerne les commandes existantes de l’adaptation ATB et des menus.

## Parcours

1. Depuis le titre ou la pause, ouvrir **Options**, puis **Configurer la manette**.
2. Choisir une action avec haut ou bas, puis son bouton avec gauche ou droite. Les listes fonctionnent aussi à la souris et au clavier avec Tab et les flèches. Si le bouton est déjà utilisé, les deux actions échangent leurs boutons. Le message en bas de l’écran indique la seconde action déplacée.
3. Choisir le stick de déplacement et de navigation. L’autre stick fait défiler les textes. Régler la zone morte de 5 à 45 % si le personnage dérive au repos. Pour courir sans garder le doigt sur la gâchette, choisir **Une pression**. Une seconde pression arrête la course. Le changement de mode, la perte du focus et la déconnexion la coupent aussi.
4. **Tester** donne quinze secondes pour essayer le brouillon. Le repère montre la direction et l’amplitude du déplacement après filtrage. Le panneau affiche les boutons pressés, l’état de la course et l’axe vertical de lecture. Le jeu ne reçoit aucune de ces commandes. Échap ou **Terminer le test** rend la main avant la fin du décompte.
5. **Appliquer** active le profil. **Annuler** et le bouton de retour abandonnent les modifications. **Par défaut** prépare les commandes standard, à confirmer avec **Appliquer**. Jusqu’à cette confirmation, le panneau répond aux boutons du profil précédent. Relâcher les boutons et les sticks après la fermeture.

| Action | Affectation initiale |
| --- | --- |
| Valider, interagir ou ouvrir le clavier à l’écran | A / Croix |
| Retour ou annulation | B / Rond |
| Pause | Start |
| Course ou accélération du Mako | RT maintenu |
| Journal | Y / Triangle |
| Carte | View |
| Équipier précédent ou suivant en combat ATB | LB ou RB |
| Tir rapide en combat ATB | X / Carré |

Les neuf actions peuvent utiliser chacun des douze boutons standard de A à R3. La croix directionnelle garde son rôle de navigation et de déplacement. Le stick gauche pilote initialement le déplacement, avec 20 % de zone morte. Les indications en exploration, en combat, dans le manuel, dans les menus et sur le clavier à l’écran suivent les affectations actives.

## Périmètre et persistance

| Fiche de production | Lien avec le lot |
| --- | --- |
| `SYS-manette` | Affectations, essai des commandes, indications contextuelles et retour au repos. |
| `SYS-accessibilite` | Permutation des sticks, course par pression, réglage de la zone morte, texte agrandi et contraste dans le panneau. |
| `SYS-parametres-visuels` | Le profil manette cohabite avec le confort visuel dans les Options et conserve un stockage distinct. |
| `SYS-clavier` | Navigation Tab, flèches et Échap dans la configuration. Les raccourcis physiques du RPG restent les mêmes. |

Ces fiches avaient déjà un critère logiciel validé. Ce travail ne change aucun statut du catalogue. Le profil est commun aux campagnes du même navigateur sur cet appareil. La clé locale `relay-chronicles.gamepad.v1` est indépendante des réglages visuels, de la sauvegarde automatique, des emplacements manuels et de l’export de campagne. Une configuration illisible reste intacte jusqu’à une application explicite. Si le stockage est refusé, les réglages restent utilisables pour la session et le panneau le signale.

Les contrôles demandent une manette reconnue par le navigateur avec la correspondance `standard`. Les boutons de plateforme, les vibrations, les sélecteurs de fichiers du système et la réaffectation du clavier restent hors périmètre. Armax conserve ses deux canaux et sa disposition propres. Les contrôles virtuels ne certifient ni une manette physique, ni un téléphone, ni une exécution sous Windows, ni la fidélité intégrale aux œuvres.

## Contrôles reproductibles

```sh
node --test tests/gamepad-controls.test.js tests/gamepad-profile.test.js tests/completion-controls.test.js tests/armax-gamepad.test.js
GAME_URL=http://127.0.0.1:4187/ node tests/gamepad-options-browser.mjs
```

Le second contrôle attend un serveur du jeu à l’adresse indiquée et Chromium pour Playwright. `PLAYWRIGHT_EXECUTABLE_PATH` peut indiquer le binaire local. `GAMEPAD_QA_DIR` active les captures. Le parcours utilise les écrans publics et substitue uniquement une manette virtuelle à l’API du navigateur.

Sur cette révision de travail, **57 tests ciblés ont réussi**, dont les vérifications des 108 couples action et bouton. Le parcours Chromium a réussi sur une compilation Vite temporaire hors du répertoire de livraison. Il vérifie l’échange et l’annulation, le test du brouillon, la persistance après rechargement, la saisie à l’écran, le dialogue de début de campagne, les raccourcis du journal et de la carte, puis l’ouverture des options depuis la pause et la restauration du profil standard. Les noms des boutons du HUD ont été contrôlés en 1 280 × 800, 768 × 1 024, 390 × 844, 320 × 568 et 844 × 390. Le panneau de configuration a aussi été vérifié en 320 × 568 avec texte agrandi et contraste renforcé. Ces dimensions sont simulées sous Linux.

Références du projet · [Commandes manette et navigation DOM](../research/gamepad-controls.md), [accessibilité](../research/completion-controls.md), [guide d’interface et de navigation](https://github.com/gamedev-skills/awesome-gamedev-agent-skills/blob/19d93f97c9c1ea0f8b306e77aa81e0d3e352d3e9/skills/disciplines/game-ui-ux/SKILL.md).

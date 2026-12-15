# Lot 33 · Pilotage du Mako

Choisir **Prendre le volant** au départ du trajet. Le guidage centre le Mako dans la voie choisie. Les deux embranchements sont annoncés 40 mètres avant la séparation. Avec le guidage, une impulsion à gauche ou à droite dès l’annonce suffit. En conduite libre, maintenir la direction puis relâcher avant le bord de la voie.

| Action | Écran tactile | Clavier | Manette standard |
| --- | --- | --- | --- |
| Accélérer | Maintenir ↑ | ↑, Z ou W | Gâchette droite ou croix haut |
| Turbo | Maintenir ⇈ | Maj et accélération | Bouton 0 et accélération |
| Diriger | Maintenir ← ou → | ← ou →, Q ou A, D | Stick gauche ou croix horizontale |
| Freiner | Maintenir ↓ | ↓, S ou Espace | Gâchette gauche |
| Changer de guidage | Toucher le bouton de guidage | Activer le bouton de guidage | Bouton 2 |
| Pause | Toucher Ⅱ | Échap | Bouton 9 ou 1 |
| Reprendre | Toucher Reprendre | Entrée sur Reprendre | Bouton 0 ou 9 |
| Quitter depuis la pause | Retour au terrain | Activer Retour au terrain | Bouton 1 |

Le frein est prioritaire. Le turbo tactile inclut l’accélération, ce qui libère un deuxième doigt pour la direction. Après une perte de focus, le jeu suspend le trajet et relâche les contacts. En reprenant, l’inertie du véhicule fait décroître sa vitesse si aucune touche n’est maintenue.

La reprise immédiate conserve la position. En revenant du terrain, le trajet repart à l’arrêt depuis la dernière balise avec la coque et l’itinéraire enregistrés. En cas de refus du stockage, la balise reste en mémoire dans la partie en cours. Fermer le jeu à ce moment risque de perdre cette progression.

[Capture du pilotage tactile](qa/conduite-mobile.png) · [Mesures et empreintes](qa/commandes.json)

## Vérification

Le [parcours Playwright](../../scripts/lot33-convoy-browser.mjs) ouvre dans Chromium une page isolée du serveur de développement. Il charge le module public de conduite et sa scène WebGL sur Novéria. L’horloge est pilotée. Les appuis tactiles simultanés sont transmis avec le protocole de Chromium. L’événement de perte de focus et la manette standard sont simulés.

Le contrôle vérifie les commandes du tableau de bord aux formats 360 × 800 et 844 × 390. Il suit l’accélération, la direction, le freinage, le retour de pause, le changement d’orientation et le passage à la première balise. Une fonction de sauvegarde de test conserve la balise en mémoire tout en signalant l’échec d’écriture, puis autorise un nouvel essai. Le contrôle ne couvre ni le stockage physique de la campagne, ni un appareil mobile ou une manette physique.

Sur Chromium 154, les sept commandes sont restées accessibles sur les deux formats, avec des cibles d’au moins 44 × 44 pixels CSS. Après le refus d’écriture, le Mako a repris à l’arrêt à 150 m. Il a conservé le passage par le viaduc et ses 60 % de coque. Une nouvelle tentative a enregistré cette balise.

Depuis la révision de départ `b91f4b0` avec les fichiers du lot 33, lancer Vite puis, depuis un autre terminal, le contrôle navigateur.

```sh
npm run dev -- --host 127.0.0.1 --port 4333 --strictPort
# Second terminal
GAME_URL=http://127.0.0.1:4333/ node scripts/lot33-convoy-browser.mjs
```

Le répertoire de sortie par défaut est `test-results/lot33-commandes`. Les variables `CONVOY_OUTPUT` et `PLAYWRIGHT_EXECUTABLE_PATH` permettent de choisir le répertoire et l’exécutable de Chromium.

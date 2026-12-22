# Astéroïde X57 · L’appel de Terra Nova

Depuis le Normandy, détournez un astéroïde de sa trajectoire de collision puis décidez où envoyer l’unique navette. Cette mission facultative est accessible **après la Citadelle et avant le dénouement de la campagne ME1**.

## Arrêter les trois propulseurs

1. Ouvrez la carte de la galaxie avec **G**, puis **Astéroïde X57**. Lisez [l’appel](qa/asteroide-appel.jpg) et choisissez **Prendre la liaison**. Vous pouvez fermer l’écran avant d’accepter.
2. Choisissez un propulseur sur le tableau. La flèche indique l’entrée du fluide et le losange indique la sortie. Chaque pression sur une case tourne le conduit de 90° vers la droite. Au clavier, utilisez **Tab** et **Entrée**. Les cases alimentées s’éclairent et le compteur indique votre progression.
3. Reliez les douze cases d’un seul tenant jusqu’au losange. Le moteur s’arrête, son repère change sur le plan, son circuit se verrouille et le tableau passe à un autre moteur. Vous pouvez travailler sur les trois circuits dans l’ordre qui vous convient.
4. Après le troisième arrêt, la trajectoire dévie et Terra Nova est hors de danger. [La navette attend votre ordre](qa/asteroide-priorite.jpg).

Voir [le circuit ouest après un tour](qa/asteroide-circuit.jpg) et [le tableau central sur une fenêtre étroite](qa/asteroide-mobile.jpg).

<details>
<summary>Solution en vingt rotations depuis les circuits initiaux</summary>

Numérotez les cases de 1 à 12, ligne par ligne, de gauche à droite. Chaque nombre correspond à une pression sur la case indiquée.

| Circuit | Cases à tourner |
| --- | --- |
| Ouest | 3, 4, 9, 11 |
| Centre | 1, 3, 5, 5, 6, 11, 12 |
| Est | 2, 4, 4, 4, 5, 8, 8, 10, 11 |

</details>

## Donner un ordre à la navette

Le bouton **Revenir au choix** permet d’annuler une proposition. Fermer l’écran avant la confirmation permet aussi de remettre la décision à plus tard. Chaque ordre confirmé est définitif dans la partie en cours. Si vous [engagez la poursuite](qa/asteroide-poursuite.jpg), un second ordre décide du sort de Balak.

| Priorité | Second ordre | Otages | Conséquence pour Balak |
| --- | --- | --- | --- |
| Évacuer | Aucun | 3 secourus | [En fuite](qa/asteroide-escaped.jpg). Un nouveau contact est possible. |
| Poursuivre | Remettre à l’Alliance | 3 décès | [Détenu](qa/asteroide-custody.jpg). Un retour nécessiterait sa libération. |
| Poursuivre | Laisser sur place | 3 décès | [Abandonné](qa/asteroide-abandoned.jpg). Sa survie demeure inconnue. |
| Poursuivre | Condamner à mort | 3 décès | [Mort confirmée](qa/asteroide-dead.jpg). Le retour est exclu. |

Le [journal](qa/asteroide-journal.jpg), accessible avec **J → Rapports**, affiche séparément l’état des propulseurs, la trajectoire, les victimes et le statut de Balak. La mission ne modifie ni les décisions de la campagne principale, ni le groupe, ni les récompenses.

## Reprise et continuité

Le champ facultatif `asteroidRescue` apparaît à l’acceptation. Le jeu tente une sauvegarde automatique après chaque rotation et chaque ordre. Les orientations des cases suffisent pour recalculer la circulation du fluide. Une case droite remplacée par un coude, un ordre prématuré ou un résultat incompatible avec la priorité invalide l’import. Les anciennes sauvegardes sans ce champ ne reçoivent aucune décision par défaut.

Le bilan de fin `asteroidReport` reprend les choix de cette mission. Le lecteur les vérifie à partir de la sauvegarde. Sans ordre confirmé, les otages sont toujours en attente. Entre la poursuite et le second ordre, le bilan signale l’interception de Balak et les trois décès. `balakStatus` distingue ensuite `at-large`, `in-custody`, `unconfirmed` et `excluded`. Ces conditions restent propres au DLC. Le transfert jouable dans un épisode ultérieur reste à développer et `continuationImplemented` vaut `false`.

## Vérification du lot 36

Base de travail `a6bcfd6fed58811fb2900d8cdbc4aa92d2f1f2cc`. Les [dix tests de X57](../../tests/lot36-asteroide.test.js) vérifient les six ordres possibles des trois circuits avec reprise à chaque rotation, les imports invalides, les interruptions et les quatre issues. La sélection de huit suites ci-dessous a réussi ses 71 tests sous Node 24.19.0. La compilation de production a réussi avec un avertissement de Vite sur les fichiers JavaScript de plus de 500 ko après minification.

```sh
node --test tests/{lot36-asteroide,lot35-decisions,campaign-links,completion-persistence,advance-continuity,save-continuity,save-slots,save-v02}.test.js
npm run build -- --outDir /tmp/g36/asteroide-dist
npm run dev -- --host 127.0.0.1 --port 4337 --strictPort
```

Avec ce serveur actif, exécutez le [parcours navigateur](../../scripts/lot36-asteroide-browser.mjs) dans un autre terminal. Le script utilise `/usr/bin/chromium` par défaut ou le chemin fourni par `PLAYWRIGHT_EXECUTABLE_PATH`.

```sh
GAME_URL=http://127.0.0.1:4337/ LOT36_ASTEROIDE_DIR=test-results/lot36-asteroide node scripts/lot36-asteroide-browser.mjs
```

Le [rapport Chromium 154.0.8037.57](qa/asteroide.json) rassemble dix captures avec leurs empreintes SHA-256. Le parcours démarre au Normandy après Ilos avec [une partie préparée par les fonctions de campagne](../../tests/helpers/campaign-links.js). Le script importe la partie, ouvre la carte, effectue la première rotation au clavier puis réimporte la sauvegarde automatique. Les autres rotations, les annulations et les quatre conclusions utilisent les commandes de l’interface. Les rencontres finales de la Citadelle sont résolues par les fonctions de campagne avant la réimportation et le téléchargement des quatre bilans.

L’horloge est pilotée et la connexion de rechargement à chaud de Vite est bloquée. Les commandes utilisent le clavier et des clics DOM, sans accès QA. Les captures de 1280 × 800 et 390 × 844 documentent la disposition. Les essais sur téléphone physique, les gestes tactiles, la manette et les performances restent à vérifier.

## Périmètre des quatre fiches

| Fiche | Résultat observé |
| --- | --- |
| `SIDE-x57-desactiver-les-propulseurs` | Plan dynamique, trois circuits distincts et changement de trajectoire au dernier arrêt. |
| `SIDE-x57-otages-et-balak` | Deux priorités exclusives et quatre conclusions persistantes. |
| `CHC-otages-x57` | Le décompte distingue les personnes en attente, secourues et décédées. |
| `CHC-traitement-de-balak` | Le bilan du DLC précise les conditions d’un éventuel retour. |

Le [catalogue](../content-catalog.json) cite `PRIMA-FEROS` et `PRIMA-VIRMIRE` pour ces fiches, toutes sans dépendance. Ces références portent sur d’autres lieux. La mention **Référence à vérifier** reste justifiée. Le plan, les énigmes et les textes sont des créations pour cette adaptation à distance. Le jeu n’ajoute ici ni terrain explorable, ni reproduction de scène, ni validation d’une fidélité visuelle 1:1.

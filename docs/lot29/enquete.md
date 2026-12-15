# Lot 29 — Le bureau des constats

Dans **Chroniques → Inquisition → Lecture**, ouvrir **Lieu d’enquête et confrontation** dans les interventions de terrain. L’enquête accompagne les deux dossiers du même chapitre, **Recevoir les accusations** et **Rendre un rapport incertain**. On peut commencer par le bureau sans avoir classé la demande.

Au bureau, une responsable signale deux dépôts. L’enquêtrice de permanence et le greffier doivent distinguer le nombre de feuilles, le nombre de remises et ce que la responsable a vu. Le registre et le bac sont accessibles sans chronomètre. Les boutons numérotés du plan déplacent l’équipe. Chaque contrôle ouvre la prochaine liaison et le retour reste possible jusqu’au classement.

| Approche | Vérification |
| --- | --- |
| Au guichet | Faire préciser ce que la responsable a compté devant le bac. |
| À distance | Depuis l’alcôve, vérifier si elle a assisté à la remise. |

Chaque approche mène à la déposition. Une réponse qui suppose déjà une faute laisse les pièces acquises et invite à les relire. Le carnet conserve les constats du registre, du bac et de la déposition. On peut aussi noter la position des feuilles. Cette note facultative reste indépendante de la conclusion.

Au poste de transmission, lire ou passer l’échange de clôture. On peut le relire après classement et ouvrir directement **Rendre un rapport incertain**. L’ouverture du rapport ne le valide pas. Le classement et la reprise ne modifient ni l’équipe ni les dossiers précédents. **Rejouer l’intervention** efface la seule progression du bureau.

## Portée de la fiche

[INQ-SC-OFFICE-MAIN](../universe/catalogs/INQ.json) décrit un objectif jouable de nature **Extrapolation**. La mission originale `inq-bureau-des-constats` reprend la distinction entre observation et accusation déjà employée par les [deux dossiers](../../src/comic-short-briefings.js). Les seuls repères documentaires affichés sont `INQ-REF-SCOPE` et `INQ-WRL-CITADEL`, issus de la notice `INQ-S-PAIR` du projet. Le plan, l’équipe de service, les documents et le dialogue sont propres à l’exercice. La confrontation est verbale. L’exercice ne prononce aucun verdict sur les événements du récit.

Le contrôle vise le raccord des deux méthodes et la conservation des acquis. Il ne vérifie pas la référence `INQ-SC-OFFICE-REF`, signalée **À vérifier**, et ne reproduit ni les planches, ni les personnages, ni l’affrontement du récit publié. Les fiches de dialogue, de choix, d’accessoires, de cinématique et d’effets restent hors de ce contrôle.

## Vérification reproductible

Base `06a3dc20732506213d69cbdc59f27cd68739392b`, branche `feat/armax-nacre-repertoire`. La [définition de l’enquête](../../src/comic-field-inquiry.js), la [progression des interventions](../../src/comic-field.js), le [rendu](../../src/comic-field-ui.js) et sa [feuille de style](../../src/comic-field.css) utilisent les commandes et la sauvegarde des Chroniques. Les notes sont reconstituées à partir des contrôles franchis, de la méthode et du relevé facultatif. Aucun texte saisi dans une sauvegarde ne peut ajouter un constat.

```sh
node --test tests/comic-inquiry.test.js tests/comic-field*.test.js tests/comic-short-briefings.test.js tests/chronicles.test.js
npm run build -- --outDir /tmp/lot29-enquete/finalBuild
python3 -m http.server 4417 --bind 127.0.0.1 --directory /tmp/lot29-enquete/finalBuild
```

Dans un second terminal, lancer le [scénario Chromium](../../scripts/lot29-enquete-browser.mjs). Le rapport et les captures sont enregistrés sous `test-results/lot29-enquete/`. Les variables `INQUIRY_REPORT` et `INQUIRY_CAPTURES` permettent d’en choisir les chemins.

```sh
GAME_URL=http://127.0.0.1:4417/ INQUIRY_BUILD=/tmp/lot29-enquete/finalBuild PLAYWRIGHT_EXECUTABLE_PATH=/usr/bin/chromium node scripts/lot29-enquete-browser.mjs
```

**41 tests natifs réussis** sur Node 24.19.0. Les [tests de l’enquête](../../tests/comic-inquiry.test.js) parcourent les huit combinaisons des deux méthodes, du relevé facultatif et de la lecture ou du saut. Ils relisent la sauvegarde après chaque action, vérifient le retour en arrière, les réponses refusées, les dossiers voisins, les imports invalides et le rejeu. Les neuf interventions précédentes et les deux dossiers d’Inquisition conservent leurs parcours.

Le [rapport navigateur](qa/enquete.json) confirme les deux parcours dans la version compilée par Vite 7.3.7 sous Linux, avec Chromium 154.0.8037.57, Playwright 1.64.1 et SwiftShader. Au guichet en 1 100 × 760, le test ajoute le relevé facultatif et lit l’échange. Depuis l’alcôve en 390 × 844, il passe l’échange sans relevé. Les trois observations obligatoires et l’équipe concordent après les reprises. Une réponse erronée ne modifie pas la sauvegarde. Les exports se relisent et le dossier suivant s’ouvre sans validation automatique. La partie ME1 créée par l’interface est restée identique.

Les sept cibles du plan sont séparées dans la fenêtre de 320 pixels, avec une largeur mesurée de 31,72 pixels par repère. Les captures restent locales. Le rapport conserve leurs empreintes et celles des fichiers HTML, JavaScript et CSS servis, comparés à la compilation. La requête facultative du navigateur pour `favicon.ico` a reçu une réponse 404. Les fenêtres étroites simulent les proportions sur ordinateur. La manette et un téléphone physique restent hors de cet essai.

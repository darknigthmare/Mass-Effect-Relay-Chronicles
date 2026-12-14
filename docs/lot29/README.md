# Lot 29 · Systèmes, enquêtes et lecture

**441 critères validés sur 6 711 (6,6 %)** dans les 28 catalogues. Le [lot 28](../lot28/avancement.md) en comptait 403. Les 38 nouvelles validations comprennent trois critères du principal, une enquête, un repère documentaire et 33 critères de la bibliothèque. Neuf pouvoirs passent de Défini à Prototype, sans entrer dans ces 38 validations.

[Bilan complet](avancement.md) · [Classeur filtrable](Progression_Relay_Chronicles.xlsx) · [Données JSON](statistiques.json) · [Méthode de calcul](perimetre.md)

## Jouer

| Depuis le jeu | Ce que permet cette version |
| --- | --- |
| **Normandy → Votre commando → Liens du commando** | [Proposer une amitié](relations.md), attendre une mission, répondre à une invitation ou y renoncer. Les notes privées restent séparées. |
| **Carte de la galaxie → Thérum** | [Parcourir la route minière](therum.md) en Mako, franchir les trois portes à pied et reprendre la progression en véhicule. |
| **Féros → passage de service** | Emprunter les [deux sorties locales](liaisons.md). Une arrivée efface le déplacement précédent. Le Conduit reste à sens unique. |
| **Chroniques → Inquisition → Lecture** | [Examiner les documents](enquete.md), choisir une déposition au guichet ou à distance, contester un compte et classer le dossier. |
| **Chroniques → Library Edition → Lecture** | Ouvrir le [répertoire](repertoire.md), comparer les périodes et les sources ou retrouver chaque récit dans ses [différentes éditions](bibliotheque.md). |
| **Chroniques → Essai tactique** | Choisir [Domination ou Singularité](pouvoirs.md), puis régler la vitesse à × 0,5, × 1 ou × 1,5. Les [essais de lecture](preparations.md) conservent le groupe et les commandes du récit. |
| **Titre ou pause → Catalogue de production** | Ouvrir **En route vers 100 %**. Choisir une ligne pour filtrer les fiches restantes par catalogue et catégorie. |

## Où les derniers critères ont été fermés

| Périmètre | Lot 28 | Lot 29 | Critère ou preuve |
| --- | ---: | ---: | --- |
| Systèmes du principal | 64/65 | **65/65** | [Liens, survie et disponibilité](qa/relations.json) |
| Connaissances d’Evolution | 9/10 | **10/10** | [Repère du premier numéro](qa/sources.json) |
| Connaissances de Library Edition | 7/8 | **8/8** | [Attribution des crédits et des bonus](qa/directory.json) |
| Continuité de Library Edition | 10/16 | **16/16** | [Déduplication](qa/library.json) et [contrôle des affirmations sur des contenus coupés](../../scripts/library-integrity.mjs) |
| Systèmes de Library Edition | 3/6 | **6/6** | [Formation, rythme et provenance](../../tests/library-chronicles.test.js) |
| Quêtes principales d’Inquisition | 2/3 | **3/3** | [Les deux voies du bureau des constats](qa/enquete.json) |

Ces six domaines regroupent plusieurs critères chacun. Au total, 26 des 92 domaines ayant au moins une validation ont atteint 100 %, y compris les catégories d’une seule fiche. Le [bilan](avancement.md) en donne la liste et les effectifs. Le total de Library Edition passe de 37/80 à 70/80. Les 19 trajets de campagne couvrent neuf allers-retours et le trajet aller du Conduit. Le refus du retour est testé séparément.

**5 643 Défini · 627 Prototype · 0 Intégré · 441 Validé**. Sur 6 270 critères ouverts, 523 sont P0, 5 633 sont P1 et 114 sont P2. Les systèmes du catalogue principal sont tous validés sur leur critère individuel. Trois contrôles visuels du principal restent ouverts sur les costumes, les tailles et les silhouettes. Aucune de ces mesures ne certifie une reproduction intégrale ou la durée de production restante.

## Vérifications du 14 décembre 2026

Les 1 790 tests natifs passent sans exclusion. L’audit des 6 711 identifiants ne trouve aucune dépendance manquante ni doublon entre catalogues. Les 27 classeurs complémentaires concordent avec leurs 5 326 fiches. Le classeur du principal conserve ses 274 formules. La comparaison du bilan avec le lot 28 relève 47 changements de statut.

Les 439 fichiers servis correspondent aux sorties de Vite. Les douze modules JavaScript de production ne contiennent aucun accès de test public. Vite signale des fichiers de plus de 500 ko après minification. Le [registre](qa/registre.png) et le [répertoire sur petit écran](qa/notice-mobile.png) ont été contrôlés sous Chromium sur ordinateur, y compris avec des dimensions de téléphone simulées. Les essais matériels sur mobile et sous Windows restent à faire.

## Refaire les contrôles

Base Git du lot `06a3dc20732506213d69cbdc59f27cd68739392b`. Node 24, Python 3 avec openpyxl 3.1.5. Les contrôles navigateur demandent Playwright et Chromium. Les guides ci-dessus détaillent les sessions préparées, les essais avec les commandes publiques et les limites de chaque preuve.

```sh
node scripts/lot29-reviews.mjs repertoire --check
node scripts/lot29-reviews.mjs enquete --check
npm run build:universe -- --check
npm run progress -- --check
npm run progress:workbook -- --check
python3 scripts/package-universe-workbooks.py --check
npm run audit:fidelity -- --include-universe --output test-results/lot29/fidelity.json
npm test
npm run build
```

Le [rapport du principal](../qa/lot29-principal.json), les [contrôles du répertoire](../qa/lot29-repertoire.json), le [dossier d’enquête](../qa/lot29-enquete.json) et le [plan des pouvoirs](plan-pouvoirs.json) identifient les fiches concernées. Le générateur Excel vérifie aussi le recalcul du compteur quand la première fiche est déjà validée.

Les contrôles du [build final](qa/verification.json) comparent les fichiers servis aux sorties de Vite. Pour rejouer les parcours du registre et du répertoire, lancer `npm run preview -- --host 127.0.0.1 --port 4229 --strictPort` puis exécuter dans un autre terminal les commandes suivantes.

```sh
export GAME_URL=http://127.0.0.1:4229/ PLAYWRIGHT_EXECUTABLE_PATH=/usr/bin/chromium
PROGRESS_QA_DIR=test-results/lot29-release node scripts/lot28-progress-browser.mjs
LOT29_QA_DIR=test-results/lot29-release node scripts/lot29-directory-browser.mjs
```

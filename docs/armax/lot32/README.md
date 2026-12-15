# Armax — lot 32 : sprites canoniques et galerie

État du **14 décembre 2026**, construit depuis le commit `6086de7af19dcafcad543b8046b612151f79a544` de la PR #14. Ce lot poursuit les identités visuelles déjà suivies ; aucun doublon de personnage n’est ajouté au catalogue.

## Résultat

**Onze nouveaux PNG individuels**, issus de l’outil de génération d’images, sont conservés dans leur résolution native et avec leur alpha original. Chaque fichier possède un identifiant existant, ses références, son prompt, une empreinte SHA-256 et des réserves d’examen dans le [manifeste](asset-manifest.json).

| Périmètre | Identités | Images avant | Images après | Restant sans image |
|---|---:|---:|---:|---:|
| Saga canonique | 216 | 171 | 182 | 34 |
| Originaux Nacre | 110 | 110 | 110 | 0 |
| **Catalogue total** | **326** | **281** | **292** | **34** |

Les comptes désignent les **fiches pourvues d’une image**. La galerie canonique utilise 183 fichiers pour 182 fiches illustrées, car les deux poses de l’Homme Trouble appartiennent à une seule identité. Le lot22 seul contenait encore 280 images : les deltas23–27 sont réappliqués avant les ajouts pour conserver notamment le boss Nacre03 déjà produit au lot23.

## Nouveaux sprites

| Identité | Référence retenue | Réserve principale |
|---|---|---|
| Geth Rocket Trooper | ME1 **Legendary Edition** — modèle natif entier | L’édition LE1 est explicite ; ce fichier ne certifie pas la version originale de 2007. |
| Geth Destroyer | ME1 original — lourd gris/ocre à un œil | Comparaison fine des plaques, proportions et texture encore requise. |
| Geth Hunter | ME3 original — modèle visible, sans camouflage | Fusil corrigé à trois canons ; marge supérieure étroite, antenne entière. |
| Geth Pyro | ME3 original — modèle orange et Firestorm | Petits marquages de l’arme et angle peu latéral à revoir. |
| Henry Lawson | ME3 — costume civil de Sanctuary | Veste, visage et manches sourcés ; pantalon et chaussures partiellement interprétés. |
| Shepard féminine, Blood Dragon | Texture ME2, gabarit féminin attesté dans LE2 | Référence féminine vidéo de faible résolution ; détail original ME2 encore à comparer. |
| Shepard féminine, Reckoner Knight | ME3 — vues natives féminines face/dos | Références coupées sous les genoux ; tibias et bottes interprétés. |
| Adhi sauvage | Planche entière BioWare Montréal, Andromeda | Motifs fins, yeux et proportions exactes de crête à comparer en jeu. |
| Adhi entraîné par les hors-la-loi | Même planche, variante avec implants | Nombre/espacement des modules dorsaux et détails des attaches à comparer. |
| M-920 Cain | Géométrie haute résolution de Rion Swanson pour ME2 + icône couleur native | Icône couleur de 200×100 ; microtextures et usure non certifiées. |
| P.A.W. | Prévisualisation d’un port du modèle Andromeda | Palette bleu-violet du port ; couleurs solo par défaut encore à vérifier. |

Les [planches de l’équipe Character Art d’Andromeda](https://www.zbrushcentral.com/t/mass-effect-andromeda-art-dump/206455/7) distinguent explicitement Adhi sauvage et Adhi équipé. Le [portfolio de Rion Swanson](https://www.rion-art.com/mass-effect-2) fournit les vues de géométrie du Cain. Les autres URL directes, éditions et limites de chaque référence sont conservées dans les [contributions](contributions/).

Les recadrages de Henry et de Reckoner ainsi que la correction de l’arme du Hunter ont été réalisés par génération d’images. Aucun redimensionnement, détourage automatique ou repeint par script n’a été appliqué aux fichiers sélectionnés. Des pixels d’alpha très faible subsistent hors silhouette ; leurs bornes, valeurs et marges sont mesurées dans le manifeste. Ils ne constituent pas une certification artistique.

## Accès dans le jeu

Depuis l’accueil **Armax**, ouvrir **Archives canoniques**. La collection permet de chercher sans accents, de combiner les filtres par opus, catégorie et présence d’image, de parcourir les résultats et de choisir les vues alternatives d’une fiche. Le bouton de téléchargement fournit les octets du PNG sélectionné. Les réserves et sources sont dépliables sous la fiche.

Les 216 identités, y compris les manquants, restent consultables. Un manque affiche « Illustration à produire » sans reprendre l’image ni le lien de téléchargement de la sélection précédente. Les images sont chargées à la demande ; un échec propose une nouvelle tentative. Le clavier, le retour, le focus et les petits écrans disposent d’un parcours dédié.

La portée d’intégration de ce lot est la **consultation des illustrations**. Le roster jouable reste constitué des dix combattants Nacre existants. Les archives Nacre conservent leurs 110 éléments. Les onze sprites n’ajoutent pas de moveset, animation, statistiques ou profil d’ennemi jouable.

## Ce qui reste ouvert

Les [34 fiches sans image](REMAINING.md) restent détaillées dans un [fichier exploitable](remaining-assets.json). Parmi elles, 30 conservent leur exclusion historique de relance. Les quatre autres dossiers sont :

- **Thane loyauté ME2** : attribution standard/loyauté de la palette encore insuffisante ; aucune tenue standard renommée.
- **Ajax féminine ME3** : aucune référence native féminine exploitable dans les sources examinées ; modèle masculin et retextures écartés.
- **Balise d’Eden Prime, ME1 original** : base et palette originales documentées, sommet intact encore manquant. Une vue entière d’édition incertaine est conservée comme référence, sans mélange de versions.
- **Geth Juggernaut ME1** : modèle natif entier identifié, mais sortie refusée par le système automatique de génération. Aucun PNG produit, aucune nouvelle tentative de contournement.

**Zéro fiche n’est déclarée certifiée 1:1.** Une image présente, un PNG techniquement valide et une fiche consultable répondent à trois contrôles différents. La fidélité absolue, les cycles animés et les comportements complets restent des objectifs séparés.

## Catalogue et classeur

Le [catalogue complet](production-catalog.json) fusionne les 326 identités et les deltas historiques sans réécrire leurs fichiers. Le [classeur lot32](Armax_Canonical_Lot32.xlsx) fournit la synthèse, le détail des nouveaux visuels, les manquants et le catalogue courant. Le [classeur lot27](../lot27/Armax_Nacre_Lot27.xlsx) reste intact : son import/export de contrôle conservait les données mais modifiait certains retraits de cellule, ce qui a conduit à créer un classeur lot32 autonome.

## Vérification et reproduction

Le [rapport de vérification](verification.json) précise les commandes, les résultats et les limites de portée : **1 948 tests Node réussis sur 1 948**, compilation de production réussie, **10 parcours navigateur sur 10** et **11 PNG sur 11** décodés dans la galerie avec empreinte HTTP identique au manifeste. Les preuves navigateur, les journaux et les captures relues sont regroupés dans [qa](qa/).

```bash
node scripts/build-armax-lot32.mjs --check
node scripts/build-armax-canonical.mjs --check
node --test tests/armax-canonical.test.js tests/armax-archive.test.js tests/armax-lobby.test.js
npm test
npm run build
```

Pour régénérer les données après une contribution vérifiée, retirer `--check` des deux premières commandes, puis reconstruire le jeu. Le premier générateur refuse les identités inconnues, doublons, PNG absents ou modifiés, dimensions incohérentes et silhouettes opaques touchant le bord. Il vérifie également que les 326 identités et les 110 originaux Nacre sont conservés.

Le parcours navigateur se lance avec `ARMAX_SELF_HOST=production`, `GAME_URL=http://127.0.0.1:4192/`, puis `node scripts/armax-canonical-browser.mjs`. Le script sert alors `dist` avec `vite.preview()` dans le même processus. `PLAYWRIGHT_EXECUTABLE_PATH` et `PLAYWRIGHT_ARGS_JSON` permettent d’utiliser un Chromium déjà disponible. Le binaire de contrôle employé ici est documenté dans le rapport ; il ne devient pas une dépendance du jeu.

Le builder du classeur, `scripts/build-armax-lot32-workbook.mjs`, s’exécute avec le runtime primaire et Artifact Tool depuis un répertoire temporaire prévu pour cette dépendance. Fournir obligatoirement `--repo` et `--output-dir`. Il lit le catalogue et les contributions, sans réécrire le classeur historique.

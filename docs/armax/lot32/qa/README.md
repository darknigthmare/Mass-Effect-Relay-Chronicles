# Preuves de contrôle — lot32

## Version compilée

Le [rapport navigateur](browser-verification.json) et sa [relecture visuelle](browser-visual-review.json) portent sur le catalogue lot32 final, servi par `vite.preview()` depuis `dist`. Les empreintes du catalogue, du manifeste, des PNG et du script sont conservées dans les rapports.

Les chemins absolus consignés désignent le contexte réel d’exécution. Les captures listées dans le rapport ont été copiées ici sans modifier leurs octets ; leur nom de fichier et leur SHA-256 permettent de retrouver la copie portable.

- [Adhi sauvage](canonical-desktop-adhi-wild.png)
- [Adhi équipé](canonical-desktop-adhi-trained.png)
- [M-920 Cain](canonical-desktop-cain.png)
- [Henry Lawson sur mobile](canonical-mobile-henry.png)
- [Recherche sur ordinateur](canonical-desktop.png)
- [Manquant explicite](canonical-missing.png)
- [Filtres sur mobile](canonical-mobile-filters.png)
- [Image sur mobile](canonical-mobile-art.png)
- [Détails sur mobile](canonical-mobile-details.png)
- [Petit écran paysage](canonical-landscape.png)

Le contrôle valide la consultation, le cadrage dans l’interface et la conservation des octets téléchargés. Il ne valide pas les proportions artistiques exactes, des animations ou des combats utilisant ces nouveaux sprites.

## Classeur

Le [rapport du classeur](workbook/workbook-verification.json) vérifie les sources, les 326 identités, les formules, les 1 976 liens natifs et la conservation du classeur historique. La [relecture des rendus](workbook/visual-review.json) accompagne les sept captures. Le classeur a été réouvert et recalculé dans Artifact Tool ; aucune exécution dans Excel Desktop n’est revendiquée.

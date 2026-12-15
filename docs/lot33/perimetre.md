# Comment lire les résultats du lot 33

Le [bilan](avancement.md), le [classeur](Progression_Relay_Chronicles.xlsx) et le registre du jeu mesurent les mêmes 6 711 fiches. Le dénominateur inclut la documentation, les hypothèses et les contrôles qualité. Une fiche validée satisfait son propre critère d’acceptation. Chaque fiche pèse autant que les autres, indépendamment du temps nécessaire pour la produire.

**Catalogue de production → En route vers 100 %** classe les 34 domaines partiellement validés. Un domaine est une catégorie dans un catalogue. Sur les 725 domaines, 58 sont entièrement validés et 633 n’ont encore aucune fiche validée. Certains contiennent déjà des prototypes. La progression de la partie reste consultable séparément dans **Journal → Progression**.

Le dernier bilan consolidé précédent est celui du [lot 31](../lot31/avancement.md). Les 14 changements de statut figurent dans l’onglet **Évolutions**. Le [lot 32](../armax/lot32/README.md) a livré les archives d’Armax. Les 11 nouvelles illustrations qu’il recense sont intégrées aux feuilles Armax et Annexes. Les registres de Simulation, Nacre et Combat 2D conservent leurs unités propres.

## Périmètre des essais

- Le contrôle de [campagne](campagne.md) suit une nouvelle partie jusqu’à la fin. Il emploie le serveur de développement pour accélérer les trajets à pied et les combats. Le choix des voies et les décisions de la Citadelle passent par les commandes du jeu.
- Le [contrôle de production](../../scripts/lot33-production-browser.mjs) part de trois sauvegardes construites par les transactions du moteur. Il active les rencontres avec E, recharge la page après la première balise ou le deuxième ordre et sélectionne **Continuer**. Il relit ensuite la sauvegarde et vérifie que le premier combat s’ouvre. Le trajet public sur Ilos et les trois décisions du siège diffèrent du premier contrôle.
- L’option `--touch` vérifie le siège en production avec le toucher émulé et les animations réduites. La rencontre est activée au clavier. Après le premier ordre et la suspension en [360 × 800](qa/siege-portrait.png), la reprise en [740 × 360](qa/siege-paysage.png) affiche les deux choix et leurs coûts à côté de la carte. Le dialogue qui occupait 866 pixels de hauteur tient dans les 360 pixels disponibles. En [320 × 568](qa/siege-compact.png), le panneau défile verticalement pour accéder à la dernière décision. Le scénario vérifie les trois ordres enregistrés et le passage au combat.
- Le [contrôle des commandes](commandes.md) utilise une page isolée sur le serveur de développement. Le toucher, la manette et l’échec d’écriture sont simulés. Les essais sont effectués sous Chromium sur Linux.
- Le Mako utilise la vue arrière de l’atlas du dépôt dans deux décors procéduraux 3D. Les distances, les bifurcations, les dégâts et le guidage ont été conçus pour ces parcours condensés. La Citadelle est une vue tactique animée sur canevas 2D avec projection en perspective. Les décisions orbitales ont des conséquences locales. Ces essais ne mesurent aucune fidélité visuelle intégrale.
- La [règle de continuité](continuite.md) bloque les ajouts de contenu coupé sans attestation spécifique. Aucune nouvelle page d’édition physique n’a été examinée. Les [réserves de taille](../lot31/echelle.md) et [de costume](../lot30/visuels.md) restent ouvertes.

## Reproduction sur la révision publiée

Les commandes suivantes contrôlent les catalogues et les classeurs depuis la racine du dépôt. Le chemin de sortie du contrôle principal doit être neuf.

```sh
node scripts/lot33-main-workbook.mjs --output /tmp/relay-33-controle --check
node scripts/lot33-reviews.mjs continuite --check
python3 scripts/verify-universe-workbooks.py
python3 scripts/package-universe-workbooks.py --check
npm run build:universe -- --check
npm run progress -- --check
npm run progress:workbook -- --check
npm run audit:fidelity -- --include-universe --output test-results/lot33-release/audit.json
npm test
npm run build
npm run preview -- --host 127.0.0.1 --port 4234 --strictPort
```

Pour tester le jeu compilé, utiliser un deuxième terminal avec Chromium et Playwright. La variable `PLAYWRIGHT_EXECUTABLE_PATH` permet de préciser le chemin du navigateur.

```sh
export GAME_URL=http://127.0.0.1:4234/
EXPEDITION_OUTPUT=test-results/lot33-release node scripts/lot33-production-browser.mjs
EXPEDITION_OUTPUT=test-results/lot33-release node scripts/lot33-production-browser.mjs --touch
PROGRESS_QA_DIR=test-results/lot33-release node scripts/lot28-progress-browser.mjs
```

Le [rapport intégré](qa/verification.json) distingue les contrôles natifs, les fichiers servis, les essais navigateur et l’audit des déclarations.

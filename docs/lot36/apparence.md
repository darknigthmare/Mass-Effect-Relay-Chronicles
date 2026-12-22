# Du portrait de Shepard au terrain

Dans **Pause → Personnaliser Shepard → Personnage**, modifiez les traits, le teint, les iris, la coiffure et la couleur des cheveux. Le portrait et le sprite utilisent la même fiche. Les traits du visage sont indépendants de l’origine et du [profil psychologique](profil.md).

1. Passez de la [vue d’ensemble](qa/apparence-female-atelier.jpg) au [détail du visage](qa/apparence-male-detail.jpg). La loupe agrandit les pixels du sprite affiché.
2. Choisissez **Terrain** et tournez le personnage. Le regard et les marques sur la joue restent masqués de dos. Les options de combat montrent les quatre poses fixes, y compris [hors combat](qa/apparence-female-sol.jpg). Le casque fermé masque les variantes du visage.
3. Utilisez **Comparer à l’actuel** pour retrouver la configuration enregistrée, puis revenez au brouillon. **Annuler** abandonne les modifications. **Appliquer** valide en même temps l’apparence et les neuf emplacements d’équipement.

## Ce qui a été vérifié

Les deux séries de poses viennent des textures utilisées par le moteur Three.js. Chaque angle de marche comporte quatre pas. Les poses de combat ont leurs propres repères, dont un axe presque horizontal pour la chute. Les parties opaques, les bords transparents, le pivot et le cadrage d’origine sont conservés.

[20 poses masculines](qa/apparence-male-poses.png) · [20 poses féminines](qa/apparence-female-poses.png) · [Atelier étroit émulé](qa/apparence-male-mobile.jpg)

Les [sept tests](../../tests/lot36-apparence.test.js) isolent les teintes et les repères sur des échantillons synthétiques. Le [parcours Chromium](../../scripts/lot36-apparence-browser.mjs) change les cinq réglages un à un, applique le brouillon, relit la sauvegarde et vérifie le portrait et l’inventaire. En développement, il compare aussi les textures du moteur au résultat du traitement de l’atelier sur les 40 poses. Le [rapport](qa/apparence.json) dénombre les écarts de couleur, les changements d’alpha et les pixels modifiés hors de la zone de tête.

## Portée

Le critère `CHC-apparence-de-shepard` concerne la cohérence des réglages. La coiffure est suggérée par la ligne des cheveux, la mèche, l’attache et les ombres dans la silhouette existante. Les traits agissent sur les joues et les marques du visage. Les iris occupent quelques pixels. Leur lisibilité varie avec la pose et la taille d’affichage. Les repères et la séparation des couleurs sont manuels. Les portraits restent des dessins 2D et les atlas conservent leur statut de prototype. Aucune comparaison à une capture correspondante du jeu de référence n’a été effectuée.

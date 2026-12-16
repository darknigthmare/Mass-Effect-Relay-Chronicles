# Armax — roster runtime et couverture des coups

Source PR14 7507ab68f00c9dd939f90bc055a54168d7203a18. Lecture statique de src/armax-data.js et tests/armax-moves-roster.test.js. Tests non exécutés.

| ID | Nom | Espèce | Rôle | Vie | Bouclier | Spécial de base | État |
|---|---|---|---|---:|---:|---|---|
| nacre_mara_vey | Mara Vey | Humaine | Escorte polyvalente | 1000 | 220 | Tir concussif | Prototype, pose fixe, fullKitImplemented=false |
| nacre_tavin_rhex | Tavin Rhex | Turien | Contrôle à mi-distance | 1000 | 280 | Tir de contention | Prototype, pose fixe, fullKitImplemented=false |
| nacre_ilyra_senn | Ilyra Senn | Asari | Contrôle biotique | 900 | 250 | Projection | Prototype, pose fixe, fullKitImplemented=false |
| nacre_keela_vess | Keela’Vess nar Tasera | Quarienne | Ingénieure d’interception | 900 | 280 | Relais d’interception | Prototype, pose fixe, fullKitImplemented=false |
| nacre_ghoran_brakk | Ghoran Brakk | Krogan | Lutteur lourd | 1300 | 100 | Percée de quai | Prototype, pose fixe, fullKitImplemented=false |
| nacre_neral_vesh | Neral Vesh | Drell | Infiltration | 850 | 160 | Percée à couvert | Prototype, pose fixe, fullKitImplemented=false |
| nacre_selek_dhan | Selek Dhan | Galarien | Pièges et sabotage | 850 | 220 | Microcharge de sabotage | Prototype, pose fixe, fullKitImplemented=false |
| nacre_varek_hesk | Varek Hesk | Batarien | Briseur de proximité | 1100 | 180 | Coup d’arrêt | Prototype, pose fixe, fullKitImplemented=false |
| nacre_dalo_ruun | Dalo Ruun | Volus | Renfort de protection | 800 | 380 | Réserve de bouclier | Prototype, pose fixe, fullKitImplemented=false |
| nacre_nyra_korr | Nyra Korr | Turienne | Éclaireuse de précision | 900 | 220 | Tir repéré | Prototype, pose fixe, fullKitImplemented=false |

Le test de roster spécifie 16 coups par combattant (160 au total), compare les données au design Nacre et vérifie les démarrages des deux côtés. Les boss et ennemis sont exclus du répertoire de duel. Aucun combattant canonique dans ARMAX_FIGHTERS à cet instantané. Ne pas confondre présence du répertoire et validation complète des animations, effets ou campagnes.

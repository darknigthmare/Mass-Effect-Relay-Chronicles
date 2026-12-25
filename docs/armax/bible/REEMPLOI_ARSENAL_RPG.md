# Armax — réemploi Arsenal RPG

Source : public/assets/arsenal-visuals.json, PR14 7507ab68f00c9dd939f90bc055a54168d7203a18. Coordonnées sourceRect conservées ; les cellules sont des prototypes partiels, non des sprites Armax certifiés. Associations proposées par identifiants RPG, sans extraction ni modification.

| Cellule | Identifiants RPG | Opus | Catégorie | Atlas | Rectangle | Légende |
|---|---|---|---|---|---|---|
| arsenal-people-1 | ME2-CHR-MORDIN, ME2-SPR-CHR-MORDIN | ME2 | characters | ./assets/arsenal-people.png | [0,0,512,512] | Mordin Solus — buste ME2 |
| arsenal-people-2 | ME2-CHR-TALI, ME2-SPR-CHR-TALI | ME2 | characters | ./assets/arsenal-people.png | [512,0,512,512] | Tali’Zorah — buste ME2 |
| arsenal-people-3 | ME2-CHR-LEGION, ME2-SPR-CHR-LEGION | ME2 | characters | ./assets/arsenal-people.png | [1024,0,512,512] | Legion — buste ME2 |
| arsenal-people-4 | ME2-CHR-SAMARA, ME2-SPR-CHR-SAMARA | ME2 | characters | ./assets/arsenal-people.png | [0,512,512,512] | Samara — buste ME2 |
| arsenal-people-5 | ME2-NPC-ARIA | ME2 | npcs | ./assets/arsenal-people.png | [512,512,512,512] | Aria — portrait documentaire ME2, aucun recrutement |
| arsenal-people-6 | ME3-NPC-TRAYNOR | ME3 | npcs | ./assets/arsenal-people.png | [1024,512,512,512] | Samantha Traynor — portrait documentaire ME3, aucun recrutement |
| arsenal-opponents-1 | ME2-ENM-LOKI, ME2-SPR-ENM-LOKI | ME2 | enemies | ./assets/arsenal-opponents.png | [0,0,512,512] | LOKI — silhouette fixe ME2 |
| arsenal-opponents-2 | ME2-ENM-YMIR, ME2-SPR-ENM-YMIR | ME2 | enemies | ./assets/arsenal-opponents.png | [512,0,512,512] | YMIR — silhouette fixe ME2 |
| arsenal-opponents-3 | ME2-ENM-PRAETORIAN, ME2-SPR-ENM-PRAETORIAN | ME2 | bosses | ./assets/arsenal-opponents.png | [1024,0,512,512] | Praetorian — silhouette fixe ME2 ; vol et phases non reproduits |
| arsenal-opponents-4 | ME3-ENM-KAI, ME3-SPR-ENM-KAI | ME3 | bosses | ./assets/arsenal-opponents.png | [0,512,512,512] | Kai Leng — silhouette fixe ME3 ; phases et duel non reproduits |
| arsenal-opponents-5 | ME3-ENM-BRUTE, ME3-SPR-ENM-BRUTE | ME3 | enemies | ./assets/arsenal-opponents.png | [512,512,512,512] | Brute — silhouette fixe ME3 |
| arsenal-opponents-6 | ME3-ENM-BANSHEE, ME3-SPR-ENM-BANSHEE | ME3 | enemies | ./assets/arsenal-opponents.png | [1024,512,512,512] | Banshee — silhouette fixe ME3 ; pouvoirs non reconstitués |
| arsenal-equipment-1 | ME3-WPN-VINDICATOR | ME3 | weapons | ./assets/arsenal-equipment.png | [0,0,620,500] | M-15 Vindicator — illustration de modèle, sans rang ni valeurs originales |
| arsenal-equipment-2 | ME3-WPN-ARC | ME3 | weapons | ./assets/arsenal-equipment.png | [620,0,404,512] | Arc Pistol — illustration partielle de modèle |
| arsenal-equipment-3 | ME2-EQP-INFERNO | ME2 | costumes | ./assets/arsenal-equipment.png | [1024,0,512,540] | Armure Inferno ME2 — illustration fixe, tenue et animations non certifiées |
| arsenal-equipment-4 | ME3-EQP-TERMINUS | ME3 | costumes | ./assets/arsenal-equipment.png | [0,508,512,516] | Terminus ME3 — illustration fixe, tenue et animations non certifiées |
| arsenal-equipment-5 | ME3-EQP-BARREL | ME3 | mods | ./assets/arsenal-equipment.png | [512,540,512,484] | Canon — schéma de famille original, aucun modèle officiel identifié |
| arsenal-equipment-6 | ME3-EQP-MAGAZINE | ME3 | mods | ./assets/arsenal-equipment.png | [1024,540,512,484] | Chargeur — schéma de famille original, aucun modèle officiel identifié |
| arsenal-fleet-1 | REF-VEH-M35-MAKO-ME1, SPR-VEH-mako, SYS-mako | ME1 | vehicles | ./assets/arsenal-fleet.png | [0,0,512,512] | M35 Mako ME1 — vue illustrative ; pilotage non ajouté |
| arsenal-fleet-2 | MEA-SYS-NOMAD, MEA-EQP-NOMAD-UPGRADES | MEA | vehicles | ./assets/arsenal-fleet.png | [512,0,512,512] | Nomad MEA — vue illustrative ; pilotage et améliorations non ajoutés |
| arsenal-fleet-3 | ME2-EQP-HAMMERHEAD, ME2-SYS-HAMMERHEAD | ME2 | vehicles | ./assets/arsenal-fleet.png | [1024,0,512,512] | M44 Hammerhead ME2 — vue illustrative ; pilotage non ajouté |
| arsenal-fleet-4 | REF-SHP-NORMANDY-SR1-ME1, SPR-VEH-normandy-sr-1, SCN-normandy-coque-sr-1 | ME1 | ships | ./assets/arsenal-fleet.png | [0,512,512,512] | Normandy SR-1 ME1 — vue extérieure illustrative, aucune nouvelle géométrie |
| arsenal-fleet-5 | ME2-ZON-NORMANDY-CIC | ME2 | ships | ./assets/arsenal-fleet.png | [512,512,512,512] | Normandy SR-2 Cerberus ME2 — vue extérieure associée au lieu ; intérieur non reconstruit |
| arsenal-fleet-6 | MEA-SCN-TEMPEST, MEA-ZON-TEMPEST-BRIDGE | MEA | ships | ./assets/arsenal-fleet.png | [1024,512,512,512] | Tempest MEA — vue extérieure illustrative, kit 3D non livré |

## Manquants Armax avec candidat RPG explicite

| Cellule | ID Armax | Statut catalogue | Décision |
|---|---|---|---|
| arsenal-people-3 | chr_me2_legion_standard | manquant_dans_lots_armax_audites | Examiner le modèle, l'édition et le cadrage ; ne pas promouvoir automatiquement |
| arsenal-opponents-2 | chr_me2_ymir_mech | manquant_dans_catalogue_armax_documente | Examiner le modèle, l'édition et le cadrage ; ne pas promouvoir automatiquement |
| arsenal-opponents-4 | chr_me3_kai_leng | manquant_dans_lots_armax_audites | Examiner le modèle, l'édition et le cadrage ; ne pas promouvoir automatiquement |

Les cellules de Mordin, Tali et Samara ne prouvent pas la présence des costumes de loyauté. Les pièces d'équipement ne sont pas des armures complètes. Les scènes de passerelle ne sont pas des vaisseaux extérieurs. Les exclusions historiques restent inchangées.

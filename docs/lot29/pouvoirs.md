# Lot 29 — Essais biotiques des Chroniques

**75 des 76 correspondances de pouvoirs** ont désormais au moins une préparation jouable, contre 73 au début du lot. Le calcul croise les identifiants de [la table de correspondance](../../src/universe-powers.js) avec les profils effectivement proposés par [les scénarios](../../src/universe-actors.js). Les 75 fiches partagent 38 actions ATB. Le registre documentaire complet compte 198 fiches de pouvoirs toutes œuvres confondues. La seule association sans préparation, `ME3-POW-AMMO-WARP`, reste verrouillée.

## Essayer les deux nouveaux profils

Ouvrir **Chroniques → Essai tactique**, choisir la période de campagne principale, puis **Atelier d’équipement** standard. Pour reproduire les contrôles, sélectionner uniquement le protagoniste et choisir son **Profil de combat**.

| Œuvre et personnage | Profil | Fiche et source du catalogue |
| --- | --- | --- |
| ME3, Shepard | Essai biotique · Domination | `ME3-POW-DOMINATE` · `ME3-SRC-POWERS` |
| Andromeda, Ryder | Essai biotique · Singularité | `MEA-POW-SINGULARITY` · `MEA-SRC-SKILLS` |

Les deux profils prêtent **Onde de choc** de la même œuvre pour exposer les mannequins. Déclencher cette action, attendre une nouvelle jauge, puis sélectionner le pouvoir à tester. Chaque ordre accepté coûte 100 ATB. Une cible refusée conserve la jauge disponible et ne lance aucune recharge.

### Domination

Dans `me3-equipment-workshop`, `ME3-CHR-SHEPARD` peut choisir `trial-dominate`. Le mannequin mécanique résiste. Sur le mannequin organique exposé, **Domination** interrompt la canalisation en cours et retourne les nouveaux ordres contre son camp pendant 8 s de base. Le groupe ne peut plus désigner cette cible comme adversaire pendant ce délai. L’unité conserve son appartenance d’origine pour le calcul de la victoire. La recharge de base dure 15 s.

### Singularité

Dans `mea-equipment-workshop`, `MEA-CHR-RYDER` peut choisir `trial-singularity`. Choisir un mannequin exposé à 9 unités ATB au plus. Sa position fixe le centre de la zone. Le jeu identifie immédiatement les cibles vulnérables dans un rayon de 3 unités, interrompt leurs canalisations et les suspend pendant 3 s de base. Le contour violet reste en place jusqu’à la fin de la dernière suspension. Un déplacement ultérieur ne déplace pas la zone et n’ajoute aucune cible à l’effet déjà résolu. La recharge de base dure 16 s.

Un bouclier, une réserve de fortification active, une barrière ou la stase protègent du contrôle. La résistance individuelle réduit la durée. Une immunité ou une durée résiduelle inférieure à 0,1 s entraîne un refus. L’amplification biotique et les modificateurs de récupération restent ceux du combat ATB.

Les [deux prêts](../../src/chronicle-biotic-trials.js) sont limités à leur œuvre, période, atelier et porteur. Ils n’attribuent aucune acquisition de campagne, classe canonique, progression d’extension ni compétence permanente. L’export conserve le profil sélectionné. Une autre préparation ou un nouvel essai ne reprend ni effet actif, ni recharge, ni centre de suspension.

## Sept profils déjà jouables

Les sept fiches ci-dessous étaient encore au statut **Défini** au départ du lot. Les [travaux antérieurs](../research/completion-chronicles.md) en décrivent l’origine et les limites. Le contrôle actuel reprend chaque ordre depuis l’atelier et rend son coût visible avant activation.

| Fiches | Profil | Contrôle effectué et limite |
| --- | --- | --- |
| `ME2-POW-CHARGE`, `ME3-POW-CHARGE` | Porte-étendard | Vérification de la portée de 12,5 unités et d’un contact libre avant paiement, déplacement réel dans le plan ATB, bouclier plafonné et exposition de 3 s. La scène ne simule pas un trajet physique 3D. |
| `ME2-POW-TACTICAL`, `ME3-POW-TACTICAL` | Franc-tireur | Camouflage de 5 s. À vitesse de base, la jauge personnelle accélère de 25 % pour arriver à 4 s, laissant 1 s pour une décision en mode actif. Auparavant, elle se remplissait au moment de l’expiration. Une action offensive révèle le personnage. Le KO ou la fin de l’effet retire l’accélération sans modifier la vitesse des autres acteurs. |
| `ME2-POW-TECH-ARMOR` | Sentinelle | Restauration plafonnée et expiration à 12 s. La rupture du bouclier déclenche une seule détonation automatique, vérifiée dans les tests natifs. |
| `ME3-POW-TECH-ARMOR` | Sentinelle | Réduction des dégâts de 25 % pendant 15 s au plus. La détonation manuelle retire la protection active. |
| `ME3-POW-NOVA` | Porte-étendard | Prévisualisation du bouclier à dépenser et de la défense restante à zéro. Le coût est appliqué une seule fois et un bouclier vide bloque l’ordre. |

Les ondes de Nova et du technoblindage restent des effets de groupe abstraits. Les neuf fiches disposent de preuves de **prototype jouable**. Les paramètres sont des choix ATB du projet. La fidélité des animations, de l’audio, des rangs, des campagnes et des valeurs d’origine reste ouverte.

## Vérification

Base `06a3dc20732506213d69cbdc59f27cd68739392b`. Les [17 tests du lot](../../tests/lot29-powers.test.js) complètent les [tests des signatures](../../tests/completion-chronicles-powers.test.js) et [des positions](../../tests/continuation-chronicles.test.js). La sélection suivante vérifie aussi les autres Chroniques et la campagne.

```sh
node --test --test-concurrency=2 tests/chronicle*.test.js tests/lot29-powers.test.js tests/combat*.test.js tests/campaign-talents.test.js tests/completion-chronicles-powers.test.js tests/continuation-chronicles.test.js tests/universe-*.test.js
```

Le [rapport Playwright](qa/pouvoirs.json) rassemble les neuf contrôles réussis, la version du navigateur et les empreintes des sources. Le [script](../../scripts/lot29-powers-browser.mjs) utilise les boutons et les sélecteurs de l’interface en 1440 × 1000. L’horloge du navigateur reste suspendue entre les pas de simulation du mode de test de Vite. Les profils, jauges et états ne sont pas injectés. La fluidité en temps réel reste à évaluer.

Le contrôle de **Singularité** couvre aussi le sélecteur **Vitesse**. Chaque essai démarre à × 1. Pendant la suspension, le test met le combat en pause et choisit successivement × 0,5, × 1,5 puis × 1. À chaque changement, la valeur et le libellé sont vérifiés, le sélecteur garde le focus et un pas demandé de 7 s en pause laisse le combat inchangé. Après chaque reprise, un pas de 1 s fait avancer le combat de 0,5 s, 1,5 s puis 1 s ATB. Le champ reste présent aux deux premiers contrôles et disparaît après 3 s ATB cumulées. Les mesures figurent dans la section `tempo` du rapport.

```sh
GAME_URL=http://127.0.0.1:4929 PLAYWRIGHT_EXECUTABLE_PATH=/usr/bin/chromium LOT29_POWERS_REPORT=docs/lot29/qa/pouvoirs.json node scripts/lot29-powers-browser.mjs
```

Cette commande suppose le serveur Vite de développement déjà actif au port indiqué. Définir `LOT29_POWERS_DIR` pour conserver également les captures.

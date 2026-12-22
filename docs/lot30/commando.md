# Lot 30 — Échanges à bord et passation du commandement

Ces cinq fiches du [catalogue principal](../content-catalog.json) concernent la campagne ME1. Leurs critères portent sur des choix, une mise en scène de l’interface, un accès au vaisseau et la voix de deux équipiers. La base de comparaison est la version du projet `816ce2368c714c0ab3fc8b2091c97c766b5f7628`, sur `feat/armax-nacre-repertoire`.

## Retrouver les échanges

1. Sur Eden Prime, remporter le premier affrontement, puis interagir avec **Soutien à la survivante**. Revenir sur le terrain laisse le choix ouvert. Promettre le retour au Normandy, attendre avec Ashley ou demander un rapport permet de continuer avec elle.
2. Après la balise, rejoindre le Normandy. Approcher le Dr Chakwas à l’infirmerie et ouvrir **La vision de la balise**. Décrire les images ou demander du temps. Le moniteur s’anime deux fois. Le réglage de réduction des mouvements laisse le tracé fixe.
3. Ouvrir **Votre commando** avec **C**, puis parler à Ashley. Les sujets **Votre unité sur Eden Prime** et **Votre famille et l’Alliance** ont chacun leurs propres réponses. Revenir aux sujets permet de relire le choix enregistré.
4. Sur la Citadelle, recruter Wrex, recueillir les preuves de Tali et retourner à l’audience. Demander à Anderson de préciser les pistes, puis confirmer le transfert. Au retour, le poste de briefing du Normandy donne accès aux ordres de vol. Sélectionner une piste ouvre la carte sur la planète. Seul le départ effectif enregistre la première destination.
5. Parler à Wrex à bord et choisir **Le génophage et les Krogans**. La réponse permet d’explorer les divisions des clans ou la possibilité d’un avenir pour leurs enfants.

## Comparaison aux critères du projet

| Fiche | Contrôle et limite |
| --- | --- |
| `DIA-chakwas-etat-de-shepard` | Le sujet reste lié à la balise. La consultation reprend la case de Chakwas dans l’atlas du projet, colonne 4 et ligne 1, au format 384 × 512. L’animation concerne le tracé des constantes. Le personnage reste fixe. |
| `DIA-ashley-apres-recrutement` | Au récit unique de la perte de l’unité succèdent trois souvenirs du premier contact. La promesse du retour évoque l’appel des disparus, la pause laisse le temps de les nommer, le rapport s’interrompt au décompte des pertes. Sans choix enregistré, le récit reste neutre. |
| `DIA-anderson-transmission` | Le Normandy accueillait déjà Shepard avant la Citadelle. Le transfert ouvre la fonction de commandement du poste de briefing et modifie l’autorité affichée sur la carte. Il conserve l’accès antérieur aux soins, à l’équipage et aux missions autorisées. |
| `DIA-wrex-genophage` | La réécriture conserve quatre idées du sujet antérieur. Les petits survivent rarement, les clans aggravent leur sort, Wrex a choisi de devenir mercenaire et il se soucie toujours des siens. Les deux réponses distinguent ses réserves envers les chefs de son espoir pour les enfants. |
| `DIA-ashley-famille` | Le sujet garde les sœurs et les obligations du service. Les contradictions entre leurs messages, les colis de café et la chaise vide aux anniversaires donnent à Ashley un registre intime distinct de son rapport de mission. |

Les [répliques originales](../../src/commando-topics.js) développent les sujets du dépôt. La comparaison éditoriale se limite à ces textes de départ et aux critères déclarés. Elle ne certifie aucune concordance mot à mot avec un script officiel, aucune nouvelle animation de personnage ni une reproduction des scènes d’origine.

## Sauvegardes et progression

Le [prologue](../../src/eden-prologue.js) enregistre le premier contact dans `campaignProgress.prologue.supportTone`. Une sauvegarde antérieure peut omettre ce champ. La [lecture de campagne](../../src/advance-progression.js) refuse une valeur inconnue, un champ d’accès dynamique ou un ton antérieur au premier affrontement et au recrutement. La variante survit au relevé de fouille et à la sauvegarde.

Les [sujets](../../src/story.js) utilisent l’historique des lectures et réponses. Un équipier absent ou perdu ne répond plus. Une relecture garde la première réponse. Les trois tons accordent le même recrutement, sans prime morale, économique ou d’expérience. La [passation](../../src/continuation-dialogues.js) réutilise la récompense unique de la Citadelle. Les anciennes parties déjà investies accèdent directement aux ordres depuis le Normandy.

## Rejouer les contrôles

La sélection native couvre les deux réponses de chaque sujet, les trois tons sur Eden Prime, les données historiques et invalides, les pertes, les accès et les trois départs. Elle inclut le parcours actuel de l’enquête avec secours de Tali et remise de sa preuve.

```bash
node --test tests/{story,story-world,advance-progression,continuation-dialogues,eden-prologue,companion-relations,companion-bonds,completion-narrative,commando-topics,resolve-citadel}.test.js
outDir=$(mktemp -d)
npm run build -- --outDir "$outDir"
npm run preview -- --host 127.0.0.1 --port 4530 --strictPort --outDir "$outDir"
```

Dans un second terminal, lancer le [parcours Chromium](../../scripts/lot30-commando-browser.mjs).

```bash
GAME_URL=http://127.0.0.1:4530/ COMMANDO_OUTPUT=test-results/lot30-commando PLAYWRIGHT_EXECUTABLE_PATH=/usr/bin/chromium node scripts/lot30-commando-browser.mjs
```

Les [étapes intermédiaires](../../tests/helpers/commando-topics.js) utilisent les transactions du jeu dans Node et l’import public de sauvegardes. Les personnages sont positionnés aux points d’interaction. Les combats et les déplacements intermédiaires sont préparés, avec la voie de compatibilité pour le recrutement de Tali. Les échanges, les retours, l’audience, le choix de destination et les relectures se font dans le navigateur. Le [relevé](qa/commando.json) conserve les observations par fiche et les empreintes des fichiers servis, des captures et des sauvegardes.

## Revue du 14 décembre 2026

Les 117 tests natifs de la sélection sont passés, dont dix dans [les contrôles des sujets](../../tests/commando-topics.test.js). La [consultation capturée à taille réelle](qa/commando-infirmerie.png) montre les deux réponses, le tracé et la case complète du personnage à 1 120 × 810. La mesure de 133 × 179 pixels dans le navigateur inclut l’arrondi de la grille et son filet. À 390 × 844, les deux réponses sur la famille et le retour aux sujets restent accessibles. Un point d’interrogation isolé sur la ligne suivante a motivé l’ajout d’espaces fines insécables après cette vérification.

Le premier parcours utilise la compilation de production installée pendant le développement, avant l’ajout du bouton de suspension de dialogue. Le [contrôle complémentaire du soutien](qa/commando-soutien.json) vérifie le cadrage de la case de Kaidan sur une seconde compilation qui intègre également ce bouton. Ces contrôles précèdent la dernière retouche de ponctuation.

```bash
GAME_URL=http://127.0.0.1:4530/ COMMANDO_OUTPUT=test-results/lot30-commando node scripts/lot30-commando-browser.mjs --support-only
```

La synthèse sépare les deux séquences du premier build. La première vérifie le soutien, les échanges à bord et l’audience. Au poste de Joker, la capture automatique a dépassé le délai de 105 secondes. La [capture de diagnostic](qa/commando-ordres.png) montre les trois pistes et le retour sur la passerelle. La seconde séquence reprend à l’audience sur une fenêtre de 820 × 620 et évite les captures durant les contrôles. Elle se rejoue indépendamment avec la commande suivante.

```bash
GAME_URL=http://127.0.0.1:4530/ COMMANDO_OUTPUT=test-results/lot30-commando node scripts/lot30-commando-browser.mjs --from-audience
```

Les cinq critères ont été observés sur les deux séquences. Leurs empreintes de compilation coïncident et Chromium n’a relevé aucune erreur de page ou de réseau. Après la passation, Shepard reçoit 150 points d’expérience et 180 crédits. Préparer Féros affiche la bonne planète et laisse le vaisseau à quai. Le dernier échange enregistre la réponse sur les enfants des clans krogans.

L’extension de ce cadrage aux autres portraits, dont celui de Wrex sur Virmire, est postérieure aux deux séquences.

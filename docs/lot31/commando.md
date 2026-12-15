# Lot 31 — Témoignages du quai et briefing du STG

La campagne ME1 propose deux nouvelles interactions de terrain sur les repères existants du quai ferroviaire et du camp. Ces échanges en français développent les conversations et les choix du dépôt. La comparaison porte sur les trois critères du [catalogue principal](../content-catalog.json), avec la base `9654988221ea3ad84741be609d9a521a209fed38`. Les formulations, la confidentialité du témoignage, le recoupement et la liaison anticipée avec Wrex sont propres à cette adaptation.

## Eden Prime

1. Après le premier contact, porter assistance à Ashley. Proposer le retour à bord, prendre le temps de l’écouter ou demander un rapport change la manière dont la régulatrice du fret accueille Shepard.
2. Suivre la piste du site de fouille et sécuriser le deuxième secteur. Avant de conclure le chapitre, chercher **Quai ferroviaire · survivants** près du train. Une entrée du journal signale l’appel facultatif.
3. Offrir l’anonymat ou proposer une déposition volontaire. Le manutentionnaire rapporte avoir entendu Nihlus appeler le second Turien Saren. Il témoigne de la mort de Nihlus. La régulatrice a vu partir un Turien vers la plateforme et ne peut pas l’identifier.
4. Demander à Kaidan de distinguer les faits des hypothèses ou interroger Ashley sur le trajet. Seuls les équipiers présents peuvent répondre. Reprendre une déposition interrompue au même endroit. Après le départ, les propos recueillis restent dans le journal.

Le [quai](../../src/eden-quay.js) conserve la confidentialité choisie, le second récit et l’équipier consulté dans `edenQuay`. Les anciennes sauvegardes dépourvues de cette entrée restent lisibles. Un départ anticipé conserve le rapport partiel. Le témoignage n’accorde aucun crédit ni point moral et ne valide ni le spatioport, ni la balise, ni la preuve attendue de Tali.

| Critère | Vérification |
| --- | --- |
| `QST-quais-d-eden-prime` | Disponibilité après le deuxième secteur, lieu et distance, deux formulations de la déposition, seconde source, réactions selon les équipiers et reprise du journal. |
| `CHC-reponse-aux-survivants-eden-prime` | Les trois tons du secours croisés avec les deux modalités de témoignage donnent six parcours natifs. Chacun conserve le nom de Saren, la mort de Nihlus, la destination du train, le passage à la balise et la consultation de Chakwas. |

## Virmire

Au [camp du STG](../../src/virmire-camp.js), le capitaine Kirrahe présente les deux affectations. La ligne de chaque choix donne la composition exacte que Shepard conservera. La simulation et la transaction s’appuient sur la même [règle de composition](../../src/resolve-virmire.js). Le volontaire devient indisponible pour le groupe de terrain et reste vivant. Aucune décision d’extraction n’est anticipée.

Si Wrex est recruté et disponible, répondre dès le briefing ou revenir au camp avant le premier affrontement. Avec Shepard, Wrex parle sur place. En réserve, il appelle par la liaison du commando. En son absence, aucune intervention ne se déclenche. Le joueur peut demander des précisions et revenir au terrain sans prendre de décision.

Le critère `QST-briefing-de-virmire` reprend les [conditions de persuasion du projet](../../src/mission-dialogues.js). L’appel exige 20 points conciliants et la pression 20 points pragmatiques. La confiance suppose que le génophage a été abordé à bord. Une trêve reste possible. La réponse du camp et celle du premier affrontement partagent le même choix dans `missionDialogues.wrex`. Une réponse enregistrée ne se répète pas au périmètre. Le combat reste à jouer. La trêve conserve le désaccord, sans introduire une issue mortelle ou une conséquence de suite absente du projet.

## Contrôles du 14 décembre 2026

Les 90 tests natifs sélectionnés passent, dont les sept [tests du lot](../../tests/lot31-commando.test.js). Ils vérifient aussi les seuils à 19 et à 20, les deux affectations du STG dans trois compositions, les communications directes et à distance, les données forgées, les commandes périmées et l’absence de double progression.

```bash
node --test --test-concurrency=1 tests/{lot31-commando,commando-topics,eden-prologue,resolve-virmire,mission-dialogues,resolve-citadel,advance-progression,story-world}.test.js
RELAY_QA=1 npm run dev -- --host 127.0.0.1 --port 4331 --strictPort
```

Lancer dans un second terminal le [parcours Chromium](../../scripts/lot31-commando-browser.mjs).

```bash
GAME_URL=http://127.0.0.1:4331/ COMMANDO_OUTPUT=test-results/lot31-commando node scripts/lot31-commando-browser.mjs
```

Les [étapes de campagne](../../tests/helpers/lot31-commando.js) sont préparées dans Node, puis importées par le contrôle du jeu. La touche **E** ouvre les interactions sur les marqueurs de terrain. Les réponses sont confirmées au clavier et relues dans la sauvegarde automatique. Le parcours utilise le serveur Vite de développement, l’inspection des marqueurs en mode QA et une horloge Playwright suspendue entre les chargements. Les combats et trajets intermédiaires sont préparés par les transactions natives.

Le [relevé](qa/commando.json) distingue les contrôles navigateur des variantes testées dans Node. Les captures du [quai](qa/commando-quai.png) et du [camp](qa/commando-camp.png) sont au format 800 × 600. Elles documentent les échanges jouables avec les ressources existantes. Les textes, le découpage, les seuils et les issues ne sont pas certifiés identiques à l’œuvre de référence.

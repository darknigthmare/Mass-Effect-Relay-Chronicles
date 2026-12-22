# Jenkins sur Eden Prime

Le lot 35 vérifie la disponibilité de Jenkins et sa perte dans la campagne ME1 (`CHR-jenkins`), puis ses quatre poses de combat (`SPR-jenkins-combat`). La base de comparaison du dépôt est `b596a85c75dbb6629991523ddfb743116dac66d5`.

## Parcours du joueur

À bord du Normandy, **C** ouvre le commando et indique que Kaidan et Jenkins partent avec Shepard. Avant le premier départ, les sujets sur la colonie et le déploiement restent accessibles auprès de Jenkins dans le quartier de l’équipage.

Sur Eden Prime, ouvrez **Commando → Contacter Jenkins** avant la première patrouille. Interrogez-le sur la colonie ou demandez-lui de rester avec le groupe. Sa réponse tient compte du sujet entendu à bord. Le choix est facultatif et unique. Revenir au commando sans répondre laisse le canal disponible. Si Shepard rentre prématurément sur le Normandy, la liaison attend le redéploiement.

Un KO laisse le groupe de campagne intact. Après une défaite, **Réessayer** rend à Jenkins ses points de vie de départ. La perte narrative intervient à la validation de la première victoire, même si Jenkins a terminé le combat en pleine santé. Dans le parcours guidé, Kaidan reste seul avec Shepard jusqu’au dialogue de soutien à Ashley. Les anciennes parties sans prologue guidé conservent leur recrutement immédiat d’Ashley.

Après la perte, **Commando → Écrire un témoignage** permet à Shepard de consigner les faits ou de garder un souvenir personnel. Le souvenir dépend de la réponse radio si elle existe. Une transmission enregistrée reste consultable comme archive. Aucun équipier absent ne prend la parole.

[Liaison sur le terrain](qa/jenkins-liaison.jpg) · [Dossier rouvert après rechargement](qa/jenkins-memoire.jpg)

## Sauvegarde et contrôles natifs

Le champ facultatif `jenkinsService` conserve uniquement deux identifiants, `call` et `memorial`. L’absence du champ préserve les anciennes parties sans inventer de conversation. La lecture recoupe présence, visite, victoire et perte. Une sauvegarde guidée qui retire Jenkins avant le premier combat est refusée. Un ordre de dialogue périmé ne peut pas ouvrir le canal après sa mort. Les choix n’accordent aucun point, crédit ou pouvoir et restent consultables quand le journal a atteint sa limite de cent entrées.

La commande suivante couvre notamment les deux réponses, l’absence d’appel, les tentatives répétées, les imports incohérents, le retour sur le Normandy, une sauvegarde après Virmire et les cadres de l’atlas. Les 16 tests ciblés ont réussi.

```sh
node --test tests/lot35-jenkins.test.js tests/me1-prologue-enemies.test.js tests/eden-prologue.test.js
```

## Revue de l’image source

Le [PNG original du dépôt](../../public/assets/companion-jenkins-combat.png) a été revu à sa définition native de 1 536 × 1 024. Les quatre dessins se distinguent par la posture du torse, le geste de la main et le point d’appui au sol. Le casque et les pieds restent dans leurs cadres, y compris dans la pose couchée, sensiblement plus large. L’image et le [découpage existant](../../public/assets/companion-jenkins-animation.json) sont inchangés.

Dans Chromium, les 277 593 pixels de l’atlas au seuil alpha de 51 sur 255 se répartissent dans ces quatre cadres. Chaque cadre garde huit pixels de marge sur chaque bord. La vérification porte aussi sur les textures effectivement appliquées au personnage après préparation par le moteur. Aucun pixel au seuil ne touche leur bord. La projection des quatre coins de chaque plan reste dans la fenêtre.

| État | Cadre source en pixels | Pixels au seuil | Capture en jeu |
| --- | --- | ---: | --- |
| Visée | 341 × 534 | 65 948 | [Début du combat](qa/jenkins-visee.jpg) |
| Action | 355 × 536 | 73 293 | [Contournement](qa/jenkins-action.jpg) · [Retour à la visée](qa/jenkins-apres-action.jpg) |
| Impact | 419 × 457 | 63 816 | [Perte de santé](qa/jenkins-impact.jpg) · [Retour à la visée](qa/jenkins-apres-impact.jpg) |
| KO | 662 × 193 | 74 536 | [Hors combat](qa/jenkins-ko.jpg) · [Nouvelle tentative](qa/jenkins-reprise.jpg) |

## Revue en jeu

Le [rapport Chromium](qa/jenkins.json) consigne les poses, les événements, les coordonnées à l’écran, les groupes successifs et les empreintes des neuf captures. En 1 280 × 720, Jenkins est l’équipier le plus bas du groupe de gauche. Le geste de contournement utilise la pose interne `power` sans lui donner de pouvoir supplémentaire. À l’impact, Jenkins penche le buste vers l’arrière. L’effet du bouclier recouvre brièvement une partie du corps. Après le KO, la silhouette couchée reste entière, avec un contraste faible sur le sol brun, pendant que Kaidan poursuit le combat.

Le test importe une partie placée devant la patrouille, utilise les commandes d’interface, accélère l’ATB en mode actif et laisse les adversaires provoquer le KO et la défaite. La deuxième tentative emploie la routine de combat de campagne. Jenkins termine avec 180 PV. L’enregistrement automatique est relu avant et après validation de la victoire. Après la réponse de soutien, la page est rechargée et **Reprendre** restaure Shepard, Kaidan et Ashley, la perte de Jenkins et le témoignage choisi.

Lancer Vite puis le script dans deux terminaux reproduit le contrôle. Les captures du lot ont été faites sur le port 4352, avec le rechargement automatique du serveur désactivé pendant les essais concurrents. Sans variables, le script vise le port 4335 et écrit dans `test-results/lot35-browser`.

```sh
RELAY_QA=1 node node_modules/vite/bin/vite.js --host 127.0.0.1 --port 4352 --strictPort
GAME_URL=http://127.0.0.1:4352 LOT35_QA_DIR=/tmp/g35/jenkins3 node scripts/lot35-jenkins-browser.mjs
```

## Référence et limites

La [recherche du dépôt](../research/me1-prologue-enemies-jenkins.md) renvoie au [guide Prima du prologue](https://na.llnet.bioware.cdn.ea.com/u/f/eagames/bioware/masseffect/prima/prima_guide_me_pc.pdf), pages PDF 8, 9 et 12. Elle documente le groupe initial, la mort de Jenkins pendant l’attaque des drones et la distinction entre cette mort et le KO récupérable. La campagne condensée rattache la perte à la première patrouille geth. La liaison et le texte de Shepard sont des ajouts originaux.

Les mesures concernent quatre poses fixes de trois quarts, la caméra de cette rencontre et une définition d’écran. La scène originale des drones, les cycles animés et la comparaison artistique avec le personnage du jeu source restent hors de cette vérification.

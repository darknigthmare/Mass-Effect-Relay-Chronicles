# Kaidan Alenko à bord du Normandy

Le critère de `CHR-kaidan-alenko` concerne le profil L2 dans les dialogues et les pouvoirs du premier opus. Les répliques sont originales. Les captures proviennent du projet et ne permettent pas de certifier une reproduction à l’identique du jeu commercial.

## Parcours jouable

Ouvrir **Commando** avec **C** à bord du Normandy, puis choisir Kaidan dans **Échanges à bord**. Chaque sujet reste consultable depuis **Parler à Kaidan Alenko**.

| Moment | Sujet | Effet de la décision |
| --- | --- | --- |
| Dès le départ | Vos implants biotiques L2 | Le premier échange conserve son identifiant et les entrées du Codex sur la biotique et les L2. |
| Après Eden Prime et ce premier échange | Les migraines pendant le quart | Shepard propose un canal privé ou un signe pour passer le relais. Kaidan accepte et décrit ce qu’il fera. |
| Après la Citadelle et la réponse au sujet précédent | La relève à la Citadelle | Kaidan se souvient de la solution choisie. Shepard peut l’interroger sur la station Gagarine ou sur le rôle de l’omni-tech. |
| Après Virmire | Le retour de Virmire | Seul le survivant peut poursuivre ses échanges. L’historique antérieur de l’autre équipier reste intact. |

Une réponse laissée en attente est prioritaire dans le répertoire. La reprise reconstruit les répliques à partir des identifiants de `story.heard` et de `story.choices`. Relire le sujet conserve la première décision. Les deux questions n’accordent ni bonus de combat ni points de relation.

La sauvegarde conserve dix échanges en exploration. La limite de l’historique couvre désormais les 56 sujets enregistrés et ces dix échanges. Un test de migration charge un historique synthétique de 63 entrées, joue les deux sujets supplémentaires puis vérifie les 65 entrées après rechargement. Un historique dépassant la borne de 66 entrées est rejeté.

## Pouvoirs et vérifications

Les quatre pouvoirs jouables de cette Sentinelle humaine restent **Surcharge**, **Projection**, **Lévitation** et **Barrière**. La Surcharge relève de la technologie. Les trois autres utilisent la biotique. Les commandes communes du commando, dont la technique d’élite, restent distinctes. Ce contrôle porte sur la sélection de pouvoirs du projet, sans prétendre couvrir tout l’arbre de talents d’origine.

- `node --test tests/lot35-kaidan.test.js tests/continuation-banter.test.js` couvre les quatre combinaisons de réponses, les prérequis, la reprise, les deux issues de Virmire et les bornes des historiques. Les essais contrôlent les six classes possibles de Shepard, entraînent Kaidan puis exécutent chaque pouvoir dans une rencontre indépendante.
- Sur un serveur local à l’adresse `http://127.0.0.1:4335/`, `node scripts/lot35-kaidan-browser.mjs` exécute deux parcours à bord puis sélectionne Kaidan lors du deuxième contact sur Eden Prime. Le script importe des sauvegardes préparées par le moteur et pilote l’horloge de Chromium. `GAME_URL` et `LOT35_KAIDAN_DIR` permettent de changer le serveur et le dossier de sortie.

[Rapport Chromium](qa/kaidan.json) · [Le quart](qa/kaidan-quart.png) · [Canal privé](qa/kaidan-private.png) · [Signe de relève sur écran étroit](qa/kaidan-relay.png) · [Pouvoirs en combat](qa/kaidan-sentinelle.png)

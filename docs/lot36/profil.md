# Le profil psychologique de Shepard

Le critère `CHC-profil-psychologique` porte sur les trois libellés français et sur les réactions qu’ils déclenchent. La page imprimée 9 du [manuel PC français publié par Electronic Arts](https://eaassets-a.akamaihd.net/eahelp/manuals/mass-effect-manuals_PC_fr.pdf#page=6) confirme les libellés de création. Le [relevé de vérification](qa/profil-source.json) précise où les retrouver et donne l’empreinte du document. La référence Prima du catalogue traite de Virmire.

| Profil affiché | Valeur de sauvegarde | Souvenir abordé par Chakwas |
| --- | --- | --- |
| Rescapé | `sole-survivor` | La liste des disparus d’Akuze |
| Héros de guerre | `war-hero` | Une personne hors champ sur la photo de la remise de médaille après Elysium |
| Impitoyable | `ruthless` | Les lettres envoyées aux familles après Torfan |

Les échanges et les souvenirs sont des créations pour cette campagne. La vérification documentaire concerne les noms français. Elle ne démontre aucune correspondance exacte des dialogues ni des voix avec le jeu de référence.

## Parcours à bord du Normandy

Ouvrir **Commando** avec **C**, puis **Échanges à bord**. Utiliser **Retour aux sujets** pour enchaîner les questions.

1. Avant Eden Prime, demander à Nihlus ce qui motive sa présence à bord. Son observation dépend des états de service de Shepard.
2. Après la mission, écouter Joker dans **Le retour d’Eden Prime**. Ce bilan n’est disponible qu’une fois. Joker connaît le parcours de Shepard et garde la même réponse quelles que soient ses confidences à Chakwas.
3. Chez **Dr Chakwas**, lire **Mon dossier de service**. L’origine et le profil y restent indépendants. **Ce que le dossier oublie** permet ensuite de se confier ou de garder ses distances.
4. Après la Citadelle, **Prendre le commandement** devient accessible si le sujet précédent a été lu. Chakwas se rappelle la confidence ou respecte le refus. Si Shepard a quitté l’échange sans choisir, le dialogue omet ce rappel. Les deux réponses proposées dépendent du profil.
5. Après Virmire, **Les absents après Virmire** évoque la personne perdue et celle qui est revenue. La réponse sur le commandement change la fin du dialogue. Sans décision, le bilan habituel reste disponible.

Le jeu enregistre les sujets lus et les identifiants de réponse dans `story.heard` et `story.choices`. `dialogueResume` permet de retrouver la réponse à la reprise. Relire un échange conserve la décision initiale. Ces choix narratifs n’accordent ni expérience, ni crédits, ni points de moralité.

## Vérifications reproductibles

```sh
node --test tests/{story,story-world,lot35-kaidan,completion-narrative,ship-dispatch,dialogue-resume,commando-topics,lot36-profil}.test.js
npm run dev -- --host 127.0.0.1 --port 4337 --strictPort
```

Dans un second terminal, exécuter le parcours sur le serveur lancé.

```sh
GAME_URL=http://127.0.0.1:4337/ LOT36_PROFIL_DIR=test-results/lot36-profil node scripts/lot36-profil-browser.mjs
```

Les 97 tests ciblés incluent 18 tests du lot. Ils couvrent les neuf combinaisons d’origine et de profil, Nihlus, les douze combinaisons de profil et de décisions, les deux issues de Virmire, les historiques incomplets et les séquences de dialogue impossibles.

Le [rapport Chromium](qa/profil.json) contient trois parcours et quatre captures. Le script contrôle le sélecteur de création puis importe des sauvegardes préparées avec les transactions de campagne. Il joue les conversations au clavier, recharge la page après la seconde réponse et contrôle la reprise automatique. Les jalons nécessaires pour atteindre Virmire sont ensuite appliqués à cette même partie avant un nouvel import. Playwright pilote l’horloge et utilise les menus publics. Les combats intermédiaires et un téléphone physique ne font pas partie de cette vérification.

- [Akuze, choix de se confier](qa/profil-akuze.jpg)
- [Elysium, respect du refus en 390 × 844](qa/profil-elysium-mobile.jpg)
- [Torfan, discussion sur les ordres](qa/profil-torfan.jpg)
- [Retour de Virmire, rappel de la décision](qa/profil-virmire.jpg)

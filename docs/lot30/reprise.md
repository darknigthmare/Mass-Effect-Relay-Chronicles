# Reprendre une conversation

## Depuis le Normandy

Dans **Votre commando**, ouvrir les sujets de Garrus après le retour de la Citadelle. L’échange sur les limites des procédures du SSC sert d’exemple. On peut interrompre l’échange avant de choisir ou après avoir reçu la réponse.

1. Sélectionner **Suspendre** ou appuyer sur **Échap**. Sur une manette standard, Retour donne priorité à la suspension dans cette vue.
2. Choisir **Emplacements** pour garder une copie, **Exporter** pour la télécharger ou **Sauvegarder et quitter** pour revenir au titre.
3. **Reprendre** rétablit l’interlocuteur et le texte. Une question en attente garde ses options. Après une réponse, le texte exact revient sans offrir de second choix.
4. Un retour aux sujets, au commando ou sur le terrain enlève le repère. Une copie manuelle antérieure reste indépendante.

L’inactivité n’impose aucune réponse. Après 45 secondes sur la même réplique sauvegardée, un message indique que l’on peut prendre son temps. Le jeu enregistre le repère dès la lecture du sujet ou de la réponse. Il ne dépend donc pas du déclenchement d’un minuteur dans un onglet en arrière-plan.

## Portée et compatibilité

Le champ facultatif `dialogueResume` conserve la version du repère, la zone, l’interlocuteur, le sujet, le choix, la vue et le retour au commando. Le texte est reconstruit depuis les sujets disponibles. Le chargement vérifie la cohérence avec les sujets entendus et les choix de la sauvegarde. Les anciennes parties restent lisibles. Aucun texte HTML ni effet de dialogue n’est exécuté depuis ce champ.

Cette reprise concerne les sujets rejouables. Les décisions de mission, confirmations de relation et événements uniques suivent leurs propres règles. Le test navigateur importe une sauvegarde de la Citadelle préparée avec les transactions du moteur, puis utilise les commandes du jeu. Il compare aussi les ressources, l’historique et la branche relue.

## Reproduire le contrôle

```sh
node --test tests/dialogue-resume.test.js
npm run build
npm run preview -- --host 127.0.0.1 --port 4230 --strictPort
```

Dans un autre terminal, exécuter `node scripts/lot30-reprise-browser.mjs`. La variable `PLAYWRIGHT_EXECUTABLE_PATH` désigne Chromium si le navigateur se trouve hors de `/usr/bin/chromium`. [Rapport de reprise](qa/reprise.json).

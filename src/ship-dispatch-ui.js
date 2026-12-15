import { answerShipDispatch, getShipDispatch } from './ship-dispatch.js';

export function renderShipDispatch(state) {
  const model = getShipDispatch(state);
  if (!model) return '';
  const count = Number(!!model.council.reply) + Number(!!model.memorial.reply);
  const label = model.priorReport
    ? 'Nouvelle transmission'
    : count === 2
      ? 'Relire les échanges'
      : 'Deux échanges à bord';
  return `<div class="button-row"><button type="button" class="secondary" data-do="ship-dispatch">Après Virmire · ${label} · ${count}/2</button></div>`;
}

export function openShipDispatch(state, { speak, autosave, back }) {
  if (!getShipDispatch(state)) return false;
  const meta = (topicId, replyId) => ({ conversationId: 'ship-dispatch', topicId, replyId });
  const returnToMenu = { label: 'Retour aux échanges.', conversationBack: true, replyId: 'menu', run: menu };
  const exit = { label: 'Revenir au commando.', conversationEnd: true, replyId: 'exit', run: back };
  function menu() {
    const model = getShipDispatch(state);
    if (!model) return back();
    speak(
      'Normandy · Après Virmire',
      model.priorReport
        ? 'Le dernier dossier d’enquête est arrivé. Le Conseil attend votre complément.'
        : 'Le commando est de retour à bord. Une liaison avec le Conseil est ouverte.',
      [
        {
          label: `${model.memorial.reply ? 'Relire l’échange avec' : 'Rejoindre'} ${model.memorial.speaker}.`,
          replyId: 'memorial',
          run: () => visit('memorial'),
        },
        {
          label: model.council.reply
            ? 'Relire la transmission.'
            : model.priorReport
              ? 'Transmettre le complément au Conseil.'
              : 'Faire rapport au Conseil.',
          replyId: 'council',
          run: () => visit('council'),
        },
        exit,
      ],
      null,
      meta('menu'),
    );
  }
  function visit(id) {
    const model = getShipDispatch(state);
    if (!model) return back();
    const entry = model[id];
    if (entry.reply) {
      const choices = [returnToMenu, exit];
      if (id === 'council')
        choices.unshift({
          label: 'Couper la liaison.',
          replyId: 'hang-up',
          run: () => {
            if (!getShipDispatch(state)) return back();
            const text =
              entry.reply === 'objection'
                ? 'Une ligne dans un procès-verbal. Après ce qu’on a vu là-bas… J’espérais au moins qu’ils nous écouteraient.'
                : 'Encore une mission sans renfort. Il va falloir expliquer au commando ce que valent les promesses du Conseil.';
            speak('Shepard', text, [returnToMenu, exit], 'shepard', meta('reaction'));
          },
        });
      speak(entry.speaker, entry.response, choices, entry.portrait, {
        ...meta(id, entry.reply),
        rememberedReply: entry.options[entry.reply],
      });
      return;
    }
    const choices = Object.entries(entry.options).map(([replyId, label]) => ({
      replyId,
      label,
      run: () => {
        if (!answerShipDispatch(state, model.stage, id, replyId)) return menu();
        autosave();
        visit(id);
      },
    }));
    speak(entry.speaker, entry.prompt, [...choices, returnToMenu], entry.portrait, meta(id));
  }
  menu();
  return true;
}

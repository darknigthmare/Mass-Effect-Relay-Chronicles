// The two optional field conversations share the regular wheel and the
// campaign's normal save, journal and point refreshes.
import { EDEN_QUAY, getEdenQuay, transitionEdenQuay, fieldCampaign } from './eden-quay.js';
import { CAMP_WREX, getCampWrex, transitionCampWrex } from './virmire-camp.js';

export function fieldInterview(state, id, replyId) {
  if (fieldCampaign(state)) {
    if (id === EDEN_QUAY) return transitionEdenQuay(state, replyId);
    if (id === CAMP_WREX) return transitionCampWrex(state, replyId);
  }
  return { ok: false, reason: 'Cette conversation n’est plus disponible.' };
}

export function openFieldInterview(state, id, { speak, closeScreen, apply, refresh, toast }) {
  const isQuay = id === EDEN_QUAY;
  const conversationId = isQuay ? 'eden-quay' : 'mission-wrex';
  const leave = { label: 'Revenir sur le terrain.', replyId: 'leave', conversationEnd: true, run: closeScreen };
  function show(details = false) {
    const model = isQuay ? getEdenQuay(state) : getCampWrex(state);
    if (!model) return closeScreen();
    let done = false;
    const choices = model.choices.map(({ replyId, label, tone, disabled, reason }) => ({
      replyId,
      label,
      tone,
      disabled,
      reason,
      run: () => {
        if (done || disabled) return;
        const result = apply(id, replyId);
        if (!result.ok) return toast(result.reason, true);
        done = true;
        refresh();
        if (result.more) return show();
        const speaker =
          result.portrait === 'wrex'
            ? model.speaker
            : result.portrait === 'kaidan'
              ? 'Kaidan Alenko'
              : 'Ashley Williams';
        speak(speaker, result.response, [leave], result.portrait, { conversationId, topicId: 'response', replyId });
      },
    }));
    if (!isQuay && !details)
      choices.unshift({
        replyId: 'ask',
        label: model.question,
        run: () => {
          if (!done) {
            done = true;
            show(true);
          }
        },
      });
    choices.push({
      ...leave,
      run: () => {
        if (!done) {
          done = true;
          closeScreen();
        }
      },
    });
    speak(model.speaker, details ? model.detail : model.text, choices, model.portrait || null, {
      conversationId,
      topicId: isQuay ? model.topic : details ? 'detail' : 'intro',
    });
  }
  show();
}

export function openCampResult(state, summary, { speak, closeScreen, open }) {
  const contact = getCampWrex(state);
  const choices = [{ replyId: 'leave', label: 'Retour sur le terrain.', run: closeScreen }];
  if (contact)
    choices.push({
      replyId: 'contact-wrex',
      label: contact.direct ? 'Parler à Wrex au camp.' : 'Répondre à la liaison de Wrex.',
      run: () => open(CAMP_WREX),
    });
  speak('Capitaine Kirrahe', summary, choices, 'kirrahe', { conversationId: 'resolve-result', topicId: 'camp' });
}

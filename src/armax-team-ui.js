import { ARMAX_FIGHTERS } from './armax-data.js';
import { teamProfile, teamRefusal, TEAM_RULES } from './armax-team.js';
import { armaxResourceLabel } from './armax-moves.js';
import { esc } from './armax-guide.js';

export const teamModeOf = (selection) => {
  if (selection.mode === 'challenge' && selection.challenge === 'relay') return 'hybrid';
  if (['cpu', 'local', 'training'].includes(selection.mode) && ['tag', 'assist', 'hybrid'].includes(selection.teamMode))
    return selection.teamMode;
};

const primary = (mode) => (mode === 'assist' ? 'assist' : 'tag');
export const teamKeys = { KeyR: 'primary', KeyE: 'assist', KeyY: 'duo', KeyT: 'taunt' };
export const teamButtons = { partner: 'primary', assist: 'assist', duo: 'duo', taunt: 'taunt' };

export function teamControls(mode) {
  if (!mode) return '';
  return `<button data-armax="partner">${mode === 'assist' ? 'Soutien' : 'Relais'} <kbd>R</kbd></button>
    ${mode === 'hybrid' ? '<button data-armax="assist">Soutien <kbd>E</kbd></button>' : ''}
    ${mode !== 'assist' ? '<button data-armax="duo">Duo · ' + TEAM_RULES.duoCost + ' <kbd>Y</kbd></button>' : ''}`;
}

export function selectedPartners(selection, opponent) {
  if (!teamModeOf(selection)) return [];
  return [selection.player, opponent.id].map((id, i) => {
    const allowed = ARMAX_FIGHTERS.filter((p) => p.id !== id && p.assetAvailable);
    return allowed.find((p) => p.id === selection[i ? 'rivalPartner' : 'partner']) ?? allowed[0];
  });
}

export function partnerPreview(profile, mode) {
  const detail = mode === 'tag' ? 'Réserve · ' + profile.life + ' PV' : teamProfile(profile.id).assist.name;
  return `<div class="armax-ally">
    <img alt="" data-ally-sprite>
    <div><strong>${esc(profile.name)}</strong><small>${esc(detail)}</small></div>
  </div>`;
}

export function teamRulesText(mode, local) {
  const keys = local ? 'R (J1), 0 (J2) ou L3' : 'R ou L3';
  const duoKeys = local ? 'Y (J1), = (J2) ou RT + R3' : 'Y ou RT + R3';
  const duo = `${duoKeys} au contact pour une super duo · ${TEAM_RULES.duoCost} points.`;
  if (mode === 'hybrid') {
    const assistKeys = local ? 'E (J1), touche à droite du 0 (J2) ou RT + L3' : 'E ou RT + L3';
    return `${keys} pour passer le relais. ${assistKeys} pour appeler le même partenaire en soutien. Chaque action coûte ${TEAM_RULES.tagCost} points et partage le délai de rappel. ${duo}`;
  }
  if (mode === 'tag')
    return `${keys} pour passer le relais au sol · ${TEAM_RULES.tagCost} points. Après un KO, la relève est gratuite. Éliminez les deux adversaires pour gagner la manche. ${duo}`;
  if (mode === 'assist')
    return `${keys} pour appeler votre soutien · ${TEAM_RULES.assistCost} points. Il peut être interrompu. Le KO du combattant principal décide de la manche.`;
  return '';
}

export const teamMarkup = (side) => `<div class="armax-reserve" data-reserve="${side}">
  <img alt=""><div>
    <div class="armax-reserve-name"><strong></strong><span></span></div>
    <div class="armax-bar"><i></i></div><small></small>
  </div>
</div>`;

export function teamStatus(state, side) {
  const { partner, tag, assist, duo, cooldown } = state.teams[side];
  if (duo)
    return (
      { startup: 'Ouverture', recovery: 'Repli', partner: 'Soutien', lead: 'Duo', exit: 'Retour' }[duo.phase] ?? 'Duo'
    );
  if (tag) return tag.frame >= TEAM_RULES.tagTransfer ? 'Entrée' : 'Retrait';
  if (assist) return { entry: 'Arrivée', action: 'Soutien', exit: 'Sortie' }[assist.phase];
  if (partner.hp <= 0) return 'KO';
  if (cooldown > 0) return 'Retour ' + Math.ceil(cooldown / 60) + ' s';
  const cost = state.teamMode === 'assist' ? TEAM_RULES.assistCost : TEAM_RULES.tagCost;
  if (state.players[side].meter < cost) return cost + ' pts';
  const reason = teamRefusal(state, side, primary(state.teamMode));
  return reason === 'Protection déjà pleine' ? 'Prot. max' : reason ? 'Occupé' : 'Prêt';
}

export function teamHudStamp(state) {
  return state.teams?.map(({ partner: p }, i) => [
    p.profile.id,
    p.hp,
    p.shield,
    armaxResourceLabel(p),
    teamStatus(state, i),
    teamRefusal(state, i, primary(state.teamMode)),
    state.teamMode === 'hybrid' && teamRefusal(state, i, 'assist'),
    state.teamMode !== 'assist' && teamRefusal(state, i, 'duo'),
  ]);
}

export function paintTeamHud(root, state, baseUrl, side = 0) {
  state.teams.forEach(({ partner }, i) => {
    const p = state.players[i],
      profile = partner.profile;
    const panel = root.querySelector('[data-reserve="' + i + '"]');
    if (panel.dataset.id !== profile.id) {
      panel.dataset.id = profile.id;
      panel.querySelector('img').src = baseUrl + profile.sprite;
      panel.querySelector('strong').textContent = profile.name;
      root.querySelector('[data-player="' + i + '"] .armax-name strong').textContent =
        (state.mode === 'local' ? 'J' + (i + 1) + ' · ' : '') + p.profile.name;
    }
    const status = teamStatus(state, i);
    panel.dataset.ready = String(status === 'Prêt');
    panel.dataset.ko = String(partner.hp <= 0);
    panel.querySelector('span').textContent = status;
    panel.querySelector('i').style.width = Math.max(0, (100 * partner.hp) / profile.life) + '%';
    panel.querySelector('small').textContent =
      state.teamMode !== 'assist'
        ? [
            partner.hp + ' PV',
            partner.hp > 0 && partner.shield + ' prot.',
            partner.hp > 0 && armaxResourceLabel(partner),
          ]
            .filter(Boolean)
            .join(' · ')
        : teamProfile(profile.id).assist.name;
  });
  for (const [key, action] of [
    ['partner', primary(state.teamMode)],
    ['assist', 'assist'],
    ['duo', 'duo'],
  ]) {
    const btn = root.querySelector('[data-armax="' + key + '"]');
    if (!btn) continue;
    const reason = teamRefusal(state, side, action);
    btn.title =
      reason ||
      { tag: 'Passer le relais', assist: 'Appeler le soutien', duo: 'Offensive coordonnée au contact' }[action];
    btn.dataset.ready = String(!reason);
  }
}

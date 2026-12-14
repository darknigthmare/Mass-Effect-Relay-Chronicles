import { ARMAX_FIGHTERS } from './armax-data.js';
import { teamProfile, teamRefusal, TEAM_RULES } from './armax-team.js';
import { armaxRepertoire, armaxResourceLabel } from './armax-moves.js';
import { esc } from './armax-guide.js';

export const teamModeOf = (selection) =>
  ['cpu', 'local'].includes(selection.mode) && ['tag', 'assist'].includes(selection.teamMode)
    ? selection.teamMode
    : undefined;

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
  if (mode === 'tag')
    return `${keys} pour passer le relais au sol · ${TEAM_RULES.tagCost} points. Après un KO, la relève est gratuite. Éliminez les deux adversaires pour gagner la manche.`;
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
  const { partner, tag, assist, cooldown } = state.teams[side];
  if (tag) return tag.frame >= TEAM_RULES.tagTransfer ? 'Entrée' : 'Retrait';
  if (assist) return { entry: 'Arrivée', action: 'Soutien', exit: 'Sortie' }[assist.phase];
  if (partner.hp <= 0) return 'KO';
  if (cooldown > 0) return 'Retour ' + Math.ceil(cooldown / 60) + ' s';
  const cost = state.teamMode === 'tag' ? TEAM_RULES.tagCost : TEAM_RULES.assistCost;
  if (state.players[side].meter < cost) return cost + ' pts';
  const reason = teamRefusal(state, side, state.teamMode);
  return reason === 'Protection déjà pleine' ? 'Prot. max' : reason ? 'Occupé' : 'Prêt';
}

export function teamHudStamp(state) {
  return state.teams?.map(({ partner: p }, i) => [
    p.profile.id,
    p.hp,
    p.shield,
    armaxResourceLabel(p),
    teamStatus(state, i),
    teamRefusal(state, i, state.teamMode),
  ]);
}

export function paintTeamHud(root, state, baseUrl) {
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
      if (!i && state.repertoire) {
        armaxRepertoire(p.profile.id).specials.forEach((m, index) => {
          const key = index ? 'S' + (index + 1) : 'S';
          root.querySelector('[data-armax-attack="' + key + '"]').title = m.name;
        });
      }
    }
    const status = teamStatus(state, i);
    panel.dataset.ready = String(status === 'Prêt');
    panel.dataset.ko = String(partner.hp <= 0);
    panel.querySelector('span').textContent = status;
    panel.querySelector('i').style.width = Math.max(0, (100 * partner.hp) / profile.life) + '%';
    panel.querySelector('small').textContent =
      state.teamMode === 'tag'
        ? [
            partner.hp + ' PV',
            partner.hp > 0 && partner.shield + ' prot.',
            partner.hp > 0 && armaxResourceLabel(partner),
          ]
            .filter(Boolean)
            .join(' · ')
        : teamProfile(profile.id).assist.name;
  });
  const btn = root.querySelector('[data-armax="partner"]');
  btn.title =
    teamRefusal(state, 0, state.teamMode) || (state.teamMode === 'tag' ? 'Passer le relais' : 'Appeler le soutien');
  btn.dataset.ready = String(!teamRefusal(state, 0, state.teamMode));
}

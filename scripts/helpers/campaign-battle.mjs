// Issue ordinary ATB orders against the live browser encounter.
export function fightCampaignBattle(page) {
  return page.evaluate(async () => {
    const { getActions, performAction, tickBattle, summarizeBattle } = await import('/src/combat.js');
    const qa = window.__RELAY_TEST__,
      b = qa.getBattle();
    if (!b) throw Error('Battle did not start');
    let iterations = 0;
    while (!b.winner && iterations++ < 6000) {
      for (const a of b.actors.filter((a) => a.team === 'party' && a.hp > 0)) {
        const available = getActions(b, a.id).filter((x) => x.available);
        if (!available.length) continue;
        const party = b.actors.filter((x) => x.team === 'party'),
          enemies = b.actors.filter((x) => x.team === 'enemy' && x.hp > 0 && !x.bossPhaseRetired);
        const target =
          enemies.find((x) => !x.boss && !x.statuses.stasis) || enemies.find((x) => !x.statuses.stasis) || enemies[0];
        if (!target) break;
        const low = party.filter((x) => x.hp > 0).sort((x, y) => x.hp / x.maxHp - y.hp / y.maxHp)[0];
        const priorities = [];
        if (party.some((x) => x.hp <= 0)) priorities.push(['unity', a.id]);
        if (low.hp / low.maxHp < 0.42) priorities.push(['medigel', low.id]);
        if (target.shield > 0) priorities.push(['overload', target.id]);
        if (target.statuses.lift > 0 || target.statuses.singularity > 0) priorities.push(['throw', target.id]);
        priorities.push(
          ['signature', target.id],
          ['warp', target.id],
          ['burst', target.id],
          ['shoot', target.id],
          ['throw', target.id],
          ['overload', target.id],
          ['advance', a.id],
          ['barrier', a.id],
          ['cover', a.id],
        );
        for (const [actionId, targetId] of priorities) {
          if (!available.some((x) => x.id === actionId)) continue;
          const r = performAction(b, { actorId: a.id, actionId, targetId });
          if (r.ok) break;
        }
      }
      tickBattle(b, 0.5);
    }
    qa.step(0.001);
    return { ...summarizeBattle(b), iterations };
  });
}

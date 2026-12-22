import { decodeSave, zoneEncounters } from './state.js';
import { CHAPTERS } from './game-data.js';
import { WORLD_ZONES } from './world-data.js';
import { getCodexEntries } from './story.js';
import { isExplorationBanterKey } from './continuation-banter-data.js';
import { ASSIGNMENTS } from './assignment-data.js';
import { getAssignments, getAssignmentContacts } from './assignments.js';
import { listOperations } from './operations.js';
import { RESOLVE_ORIGIN_ASSIGNMENTS } from './resolve-origins-data.js';
import { getResolveOriginContacts, listResolveOrigins } from './resolve-origins.js';
import { getMissionPOIs, getMissionProgress } from './mission-progress.js';
import { getCampaignMilestones } from './advance-progression.js';

const chapters = Object.keys(CHAPTERS);
const zones = ['normandy', ...chapters];
const encounters = zones.flatMap(zoneEncounters);
const supplies = new Map([['normandy', 'normandy:medbay-restock']]);
for (const zone of chapters) if (zoneEncounters(zone).length) supplies.set(zone, zone + ':cache');

const count = (done, total) => ({ done, total, percent: Math.floor(done * 100 / total) });

// Conrad needs a *new* investigation after each of his first two meetings.
// A late conversation can still be read even if a conclusion is impossible.
function fanWindowClosed(state) {
  const record = state.assignments.records.fan;
  const worlds = ['therum', 'feros', 'noveria'].filter(id => state.completed.includes(id)).length;
  if (!record) return worlds > 1;
  if (record.stage === 'signed') return Math.max(worlds, record.autographAt + 1) >= 3;
  return record.stage === 'photographed' && record.photoAt >= 3;
}

function sideQuests(state) {
  const operations = listOperations(state);
  const contacts = getAssignments(state);
  const origins = listResolveOrigins(state);
  const originCount = Object.values(RESOLVE_ORIGIN_ASSIGNMENTS).filter(entry => entry.origin === state.origin).length;
  const total = operations.length + Object.keys(ASSIGNMENTS).length + originCount;
  const fanClosed = fanWindowClosed(state);
  const tasks = [];
  const offers = [];
  const completed = [];
  let unavailable = 0;

  // Never export the contents, blockers or identifiers of hidden quests.
  for (const op of operations) {
    if (op.status === 'completed') { completed.push(op.name); continue; }
    if (op.status === 'unavailable') unavailable++;
    const tracked = state.trackedOperation === op.id && ['available', 'active'].includes(op.status);
    if (!op.stage && !tracked) {
      if (op.zone === state.zone && op.status === 'available')
        offers.push({ label: op.currentStep.label, action: 'track-operation', id: op.id });
      continue;
    }
    tasks.push({
      id: op.id, title: op.name, status: op.status, tracked,
      detail: op.blockedReason || (op.pendingBattle ? 'Combat à reprendre' : op.currentStep.label),
      steps: count(op.stage, op.totalSteps),
    });
  }
  for (const item of [...contacts, ...origins]) {
    if (item.status === 'completed') { completed.push(item.title); continue; }
    const missed = item.id === 'fan' && fanClosed;
    const status = missed ? 'unavailable' : item.status;
    if (status === 'unavailable') unavailable++;
    tasks.push({ id: item.id, title: item.title, status,
      detail: missed ? 'Les enquêtes restantes ne suffisent plus pour conclure cette assignation.' : item.objective });
  }
  if (fanClosed && !state.assignments.records.fan) unavailable++;
  if (!origins.length && (state.ending || state.completed.includes('ilos'))) unavailable += originCount;

  for (const c of getAssignmentContacts(state)) {
    if (!state.assignments.records[c.assignmentId] && !(c.assignmentId === 'fan' && fanClosed))
      offers.push({ label: c.label, action: 'track', id: 'citadel:assignment-' + c.id });
  }
  for (const c of getResolveOriginContacts(state)) {
    if (!state.resolveOrigins.records[c.assignmentId])
      offers.push({ label: c.label, action: 'track', id: c.zone + ':resolve-' + c.id });
  }

  const active = tasks.filter(task => task.status === 'active').length;
  const priority = task => task.tracked ? 0 : task.status === 'unavailable' ? 2 : 1;
  tasks.sort((a, b) => priority(a) - priority(b));
  return {
    ...count(completed.length, total), active, unavailable, unstarted: total - completed.length - active - unavailable,
    operations: count(operations.filter(op => op.status === 'completed').length, operations.length),
    steps: count(operations.reduce((n, op) => n + op.stage, 0), operations.reduce((n, op) => n + op.totalSteps, 0)),
    tasks, offers, completed,
  };
}

function visitedZones(state) {
  // Historical saves may lack an explicit visit receipt. A completed
  // chapter, collected supply or recorded encounter also proves presence.
  const visited = new Set([state.zone, ...state.story.visitedZones, ...state.completed]);
  for (const id of [...state.cleared, ...state.collected]) visited.add(id.split(':')[0]);
  return zones.filter(id => visited.has(id)).map(id => {
    const marks = zoneEncounters(id);
    const supply = supplies.get(id);
    const current = id === state.zone;
    const received = supply ? state.collected.includes(supply) : null;
    const target = current && received === false ? id === 'normandy' ? 'normandy:medbay' : supply : null;
    return {
      id, current, label: WORLD_ZONES[id].label, completed: state.completed.includes(id),
      encounters: marks.length ? count(marks.filter(key => state.cleared.includes(key)).length, marks.length) : null,
      received, target, supplyName: target ? WORLD_ZONES[id].pois.find(poi => poi.id === target)?.label : null,
    };
  });
}

function currentObjective(state) {
  const mission = getMissionProgress(state);
  if (mission && ['active', 'failed'].includes(mission.status)) {
    const [poi] = getMissionPOIs(state);
    return {
      label: mission.title, detail: mission.summary, remaining: mission.remaining,
      action: poi && 'track', id: poi?.id, target: poi?.label,
    };
  }
  // Milestone titles can disclose events before they happen. Offer only
  // the current ship objective or the task already selected by the player.
  const active = getCampaignMilestones(state).filter(item => item.status === 'active');
  const milestone = active.find(item => item.tracked) ||
    active.find(item => item.targetZone === state.zone && item.targetZone === 'normandy');
  if (!milestone) return null;
  return {
    label: 'Objectif de campagne', detail: milestone.objective, tracked: milestone.tracked,
    action: 'track-campaign', id: milestone.tracked ? '' : milestone.id,
  };
}

/** A detached, read-only view built from the current ME1 campaign. A corrupt
 * snapshot must not become a plausible-looking empty or completed journal. */
export function getJournalProgress(snapshot) {
  const state = decodeSave({ format: 'relay-chronicles', version: 1, state: snapshot });
  if (!state || (Object.hasOwn(snapshot, 'mediaId') && snapshot.mediaId !== 'ME1')
      || (Object.hasOwn(snapshot, 'periodId') && snapshot.periodId !== 'me1')) return null;
  const missions = count(state.completed.length, chapters.length);
  const assignments = sideQuests(state);
  const visited = visitedZones(state);
  const banter = state.story.heard.filter(isExplorationBanterKey).length;
  return {
    quests: count(missions.done + assignments.done, missions.total + assignments.total),
    completedMissions: state.completed.map(id => CHAPTERS[id].name),
    missions, assignments, visited,
    zones: count(visited.length, zones.length),
    encounters: count(state.cleared.length, encounters.length),
    supplies: count(state.collected.length, supplies.size),
    codex: getCodexEntries(state).length,
    topics: state.story.heard.length - banter, banter,
    playedSeconds: state.playedSeconds,
    objective: currentObjective(state),
  };
}

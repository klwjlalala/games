import { SCENES, TIME_MODES } from '../config/scenes.js';
import { BUILDINGS } from '../world/definitions/buildings.js';
import { isBuildingOpen } from '../world/queries/buildings.js';
import { planResidentWorkOptions } from '../world/simulation/resident-work.js';
import { harborRumor } from '../world/simulation/harbor.js';
import { commissionNews } from '../world/simulation/commissions.js';
import { formatWorldTime } from '../world/simulation/world-clock.js';
import { isAdverseWeather } from '../world/simulation/weather.js';
import { state } from '../state.js';
import { registerResidentBrain, RuleScheduleBrain } from './residents.js';

const CHECK_EVERY_MS = 1000;
const BETWEEN_REQUESTS_MS = 2500;
const DECISION_PERIOD_MS = 90000;
const MEMORY_TTL_MS = 180000;
const endpoint = new URL('../../api/agents/', import.meta.url);
let loopTimer;
let cursor = 0;
let nextRequestAt = 0;
let inFlight = false;

const visitOptions = {
  lina: ['coast', 'west_flowers', '巡视海岸草甸'],
  horn: ['old_pier', 'warehouse_door', '看看港口仓货'],
  mara: ['inn_street', 'inn_front', '检查旅馆门前的灯'],
  garrick: ['inn_street', 'blacksmith_front', '查看铁匠铺备料'],
  barton: ['old_pier', 'pier_gate', '观察泊位与进港风向'],
  finn: ['old_pier', 'fisher_hut', '整理渔具'],
  orin: ['windmill_hill', 'mill_workbench', '查看磨坊庭院的工具'],
  nia: ['windmill_hill', 'starlookout', '巡视临海羊坡']
};

function buildChoices(resident, mode, base) {
  if (base.priority >= 75) return [];
  const jobs = planResidentWorkOptions(state, resident.id, mode).map(job => ({
    id: job.id, label: job.activity,
    decision: { sceneId: job.sceneId, poiId: job.poiId, workId: job.id, activity: job.activity }
  }));
  if (jobs.length > 1) return jobs;

  const options = [...jobs];
  const seen = new Set(jobs.map(({ decision }) => decision.sceneId + '/' + decision.poiId));
  const add = (id, sceneId, poiId, activity) => {
    const scene = SCENES[sceneId];
    const key = sceneId + '/' + poiId;
    if (!scene?.pois?.[poiId] || seen.has(key)) return;
    if (scene.buildingId && !isBuildingOpen(BUILDINGS[scene.buildingId], mode)) return;
    seen.add(key);
    options.push({ id, label: activity, decision: { sceneId, poiId, activity } });
  };

  if (!base.workId) add('schedule:' + base.sceneId + ':' + base.poiId, base.sceneId, base.poiId, base.activity);
  if (mode !== 'night' && !isAdverseWeather(state.weather)) {
    add('observe', ...visitOptions[resident.id]);
    add('social', 'town', 'market_stall', '到风车广场交流近况');
  }
  add('home', resident.def.homeScene, resident.def.homePoi, '回住所查看情况');
  return options;
}

function observation(resident) {
  const visible = state.residents.filter(other => other.id !== resident.id && other.sceneId === resident.sceneId
    && Math.hypot(other.x - resident.x, other.y - resident.y) <= 0.32)
    .map(other => [other.shortName, other.activity]);
  const context = {
    day: state.worldClock.dayIndex, time: formatWorldTime(state.worldClock), weather: state.weather,
    location: SCENES[resident.sceneId].name, work: resident.activity,
    traveler: { name: 'ASTRA', trust: resident.relationships.player?.trust || 0,
      news: harborRumor(state, resident.id) || undefined,
      commission: commissionNews(state, resident.id) || undefined },
    needs: Object.fromEntries(Object.entries(resident.needs).map(([id, value]) => [id, Math.round(value)])),
    cargo: state.inventories.residents[resident.id].items.map(item => [item.itemId, item.quantity]),
    nearby: visible, memory: resident.memory.slice(-4).map(entry => entry.text.slice(0, 86))
  };
  // Keep the latest memories and the confirmed commission intact even when
  // long speech or escaped characters would exceed the gateway's input limit.
  while (JSON.stringify(context).length > 1700 && context.nearby.length) context.nearby.pop();
  while (JSON.stringify(context).length > 1700 && context.memory.length) context.memory.shift();
  return JSON.stringify(context);
}

async function request(payload, timeout = 27500) {
  const response = await fetch(new URL('act', endpoint), {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(timeout)
  });
  if (!response.ok) throw new Error('agent-http-' + response.status);
  return response.json();
}

function installBrain(resident, stats) {
  registerResidentBrain(resident.id, {
    decide(res, perception) {
      const base = RuleScheduleBrain.decide(res, perception);
      if (!state.agentDirector.enabled || base.priority >= 75 || Date.now() >= stats.expiresAt) return base;
      const selected = buildChoices(res, perception.timeId, base).find(action => action.id === stats.intent);
      if (!selected || (base.workId && !selected.decision.workId)) return base;
      if (stats.appliedIntent !== selected.id) {
        stats.applied += 1;
        stats.appliedIntent = selected.id;
        stats.appliedLabel = selected.label;
        stats.appliedNote = stats.note;
      }
      return selected.decision;
    },
    async respondToChat(res, text, perception) {
      if (!state.agentDirector.enabled) return RuleScheduleBrain.respondToChat(res, text, perception);
      try {
        const answer = await request({ mode: 'chat', residentId: res.id, context: observation(res), text: text.slice(0, 240) });
        if (typeof answer.text !== 'string' || !answer.text) throw new Error('empty-dialogue');
        stats.replies += 1;
        return answer.text;
      } catch {
        return RuleScheduleBrain.respondToChat(res, text, perception);
      }
    }
  });
}

function shouldPoll() {
  return !document.hidden && state.agentDirector.connected && state.agentDirector.enabled;
}

async function pollAgent() {
  if (inFlight || !shouldPoll() || Date.now() < nextRequestAt) return;
  const now = Date.now();
  const count = state.residents.length;
  const mode = TIME_MODES[state.timeIndex].id;
  for (let index = 0; index < count; index += 1) {
    const resident = state.residents[cursor++ % count];
    const stats = state.agentDirector.residents[resident.id];
    if (now < stats.nextAt || state.dialogue.residentId === resident.id) continue;
    const base = RuleScheduleBrain.decide(resident, RuleScheduleBrain.perceive(resident));
    const choices = buildChoices(resident, mode, base);
    if (choices.length < 2) {
      stats.nextAt = now + 12000;
      continue;
    }

    inFlight = true;
    stats.pending = true;
    try {
      const answer = await request({
        mode: 'decision', residentId: resident.id, context: observation(resident),
        actions: choices.map(({ id, label }) => ({ id, label }))
      });
      if (!state.agentDirector.enabled) return;
      const choice = choices.find(candidate => candidate.id === answer.action);
      if (!choice) throw new Error('unknown-choice');
      stats.intent = choice.id;
      stats.label = choice.label;
      stats.note = typeof answer.line === 'string' ? answer.line : '';
      stats.decisions += 1;
      stats.appliedIntent = null;
      stats.expiresAt = Date.now() + MEMORY_TTL_MS;
      stats.failed = false;
      resident.decisionTimer = 0;
    } catch {
      stats.failed = true;
    } finally {
      stats.nextAt = Date.now() + (stats.failed ? 50000 : DECISION_PERIOD_MS);
      stats.pending = false;
      nextRequestAt = Date.now() + BETWEEN_REQUESTS_MS;
      inFlight = false;
    }
    return;
  }
}

export async function startTownAgents() {
  if (!document.querySelector('meta[name="town-agent-service"]') || loopTimer) return;
  try {
    const response = await fetch(new URL('status', endpoint));
    const status = await response.json();
    if (!status.configured) return;
    state.agentDirector.connected = true;
    state.agentDirector.model = status.model;
    for (const resident of state.residents) {
      const stats = {
        nextAt: 0, expiresAt: 0, intent: '', label: '', note: '', pending: false, failed: false,
        appliedIntent: null, decisions: 0, applied: 0, replies: 0
      };
      state.agentDirector.residents[resident.id] = stats;
      installBrain(resident, stats);
    }
    loopTimer = setInterval(pollAgent, CHECK_EVERY_MS);
  } catch {
    state.agentDirector.connected = false;
  }
}

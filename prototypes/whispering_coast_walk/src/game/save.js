import { SCENES, TIME_MODES } from '../config/scenes.js';
import { isWalkablePoint } from '../engine/nav.js';
import { state, tour } from '../state.js';
import { addItem, getItemCount, restoreInventory, serializeInventory } from '../world/entities/inventory.js';
import { RESOURCE_DEFS } from '../world/definitions/resources.js';
import { restoreWeatherState } from '../world/simulation/weather.js';
import { restoreRelationshipState } from '../world/simulation/resident-relationships.js';
import { restoreProductionJobs } from '../world/simulation/production.js';
import { restoreTownLife } from '../world/simulation/town-life.js';
import { restoreHarbor } from '../world/simulation/harbor.js';
import { restoreCommissions } from '../world/simulation/commissions.js';
import { restoreEconomy, serializeEconomy } from '../world/simulation/economy.js';

const SAVE_KEY = 'whispering-coast-walk.save';
const SAVE_VERSION = 10;
const BACKUP_KEY = SAVE_KEY + '.previous';
let previousGoodSave = null;
let saveWriteFailed = false;

function bounded(value, min, max, fallback) {
  return Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;
}

function whole(value, min, max, fallback) {
  return Math.round(bounded(value, min, max, fallback));
}

function resetWorldInventories() {
  restoreInventory(state.inventories.player, []);
  for (const inventory of Object.values(state.inventories.residents)) restoreInventory(inventory, []);
  for (const inventory of Object.values(state.inventories.buildings)) restoreInventory(inventory, []);
}

function captureSave() {
  const c = state.char;
  return {
    version: SAVE_VERSION,
    savedAt: Date.now(),
    sceneId: state.currentSceneId,
    outdoor: state.explorer?.active ? state.explorer.save() : undefined,
    worldClock: {
      dayIndex: state.worldClock.dayIndex,
      minuteOfDay: state.worldClock.minuteOfDay,
      timeScale: state.worldClock.timeScale,
      season: state.worldClock.season
    },
    weatherState: {
      type: state.weatherState.type,
      intensity: state.weatherState.intensity,
      remainingMinutes: state.weatherState.remainingMinutes,
      region: state.weatherState.region
    },
    char: {
      x: c.x,
      y: c.y,
      level: c.level,
      hp: c.hp,
      maxHp: c.maxHp,
      exp: c.exp,
      maxExp: c.maxExp,
      stamina: c.stamina
    },
    inventories: {
      player: serializeInventory(state.inventories.player),
      residents: Object.fromEntries(Object.entries(state.inventories.residents).map(([id, inventory]) => [id, serializeInventory(inventory)])),
      buildings: Object.fromEntries(Object.entries(state.inventories.buildings).map(([id, inventory]) => [id, serializeInventory(inventory)]))
    },
    journal: {
      metLina: state.journal.metLina,
      metHorn: state.journal.metHorn,
      hornGift: state.journal.hornGift,
      favorStatus: state.journal.favorStatus,
      flowersCollected: state.journal.flowersCollected,
      slimesDefeated: state.journal.slimesDefeated,
      notes: Array.isArray(state.journal.notes) ? state.journal.notes.slice(-50) : []
    },
    productionJobs: state.productionJobs.map(job => ({ ...job })),
    nextProductionJobId: state.nextProductionJobId,
    economy: serializeEconomy(state.economy),
    townLife: state.townLife,
    commissions: state.commissions,
    harbor: state.harbor,
    resourceNodes: state.resourceNodes.map(node => ({
      id: node.id,
      resourceId: node.resourceId,
      collected: node.collected,
      regrowRemaining: node.regrowRemaining
    })),
    slimes: state.slimes.map(slime => ({
      id: slime.id,
      x: slime.x,
      y: slime.y,
      hp: slime.hp,
      alive: slime.alive
    })),
    residents: state.residents.map(resident => ({
      id: resident.id,
      sceneId: resident.sceneId,
      walkPosition: state.explorer ? resident.walkPosition : undefined,
      x: resident.x,
      y: resident.y,
      currentPoiId: resident.currentPoiId,
      targetSceneId: resident.targetSceneId,
      targetPoiId: resident.targetPoiId,
      activity: resident.activity,
      needs: { ...resident.needs },
      relationships: Object.fromEntries(Object.entries(resident.relationships).map(([id, relationship]) => [id, { ...relationship }])),
      hasMetPlayer: resident.hasMetPlayer,
      memory: resident.memory.slice(-20)
    }))
  };
}

export function saveGame() {
  if (tour) return false;
  try {
    const current = JSON.stringify(captureSave());
    if (previousGoodSave) window.localStorage.setItem(BACKUP_KEY, previousGoodSave);
    window.localStorage.setItem(SAVE_KEY, current);
    previousGoodSave = current;
    saveWriteFailed = false;
    return true;
  } catch (error) {
    if (!saveWriteFailed) console.warn('[Save] unable to write local save:', error);
    saveWriteFailed = true;
    return false;
  }
}

export function loadGame() {
  if (tour) return false;
  const initial = captureSave();
  for (const key of [SAVE_KEY, BACKUP_KEY]) {
    let raw;
    try {
      raw = window.localStorage.getItem(key);
      if (!raw) continue;
      applySave(JSON.parse(raw));
      previousGoodSave = raw;
      if (key === BACKUP_KEY) state.saveNotice = '已从上一份有效存档恢复';
      return true;
    } catch (error) {
      // A restore can fail after loading a wallet or inventory. Roll back before retrying.
      applySave(initial);
      console.warn('[Save] rejected local save:', error.message);
      state.saveNotice = raw ? '无法读取存档，已启动新旅程' : '浏览器存储不可用';
    }
  }
  return false;
}

function applySave(saved) {
  if (!saved || !Number.isInteger(saved.version) || saved.version < 1 || saved.version > SAVE_VERSION ||
      !Object.hasOwn(SCENES, saved.sceneId) || !saved.char) throw new Error('Unsupported save.');
  if (saved.version === SAVE_VERSION) {
    if (!saved.worldClock || !saved.townLife || !Array.isArray(saved.inventories?.player) ||
        !Array.isArray(saved.productionJobs) ||
        Object.keys(state.economy.wallets).some(id => !Object.hasOwn(saved.economy?.wallets || {}, id)) ||
        ['residents', 'buildings'].some(group => Object.keys(state.inventories[group])
          .some(id => !Array.isArray(saved.inventories[group]?.[id])))) throw new Error('Incomplete town save.');
  }
  const scene = SCENES[saved.sceneId];
  const x = Number(saved.char.x);
  const y = Number(saved.char.y);
  const position = Number.isFinite(x) && Number.isFinite(y) && isWalkablePoint(x, y, scene)
    ? { x, y }
    : scene.spawnDefault;

  state.currentSceneId = scene.id;
  state.savedOutdoor = saved.outdoor;
  state.savedWallTime = Number.isFinite(saved.savedAt) ? saved.savedAt : Date.now();
  state.townLife = restoreTownLife(saved.townLife);
  if (saved.version >= 4) {
    const clock = saved.worldClock || {};
    state.worldClock.dayIndex = whole(clock.dayIndex, 1, 999999, state.worldClock.dayIndex);
    state.worldClock.minuteOfDay = bounded(clock.minuteOfDay, 0, 1439.999, state.worldClock.minuteOfDay);
    state.worldClock.timeScale = bounded(clock.timeScale, 0.1, 60, state.worldClock.timeScale);
    state.worldClock.season = typeof clock.season === 'string' ? clock.season : state.worldClock.season;
  } else {
    state.timeIndex = whole(saved.timeIndex, 0, TIME_MODES.length - 1, state.timeIndex);
  }
  state.commissions = restoreCommissions(saved.commissions, state.worldClock);
  state.harbor = restoreHarbor(saved.harbor, state.worldClock);
  if (saved.version >= 5) restoreWeatherState(state.weatherState, saved.weatherState);
  else state.weather = saved.weather === 'rain' ? 'rain' : 'clear';

  const c = state.char;
  c.x = position.x;
  c.y = position.y;
  c.level = whole(saved.char.level, 1, 99, c.level);
  c.maxHp = whole(saved.char.maxHp, 1, 9999, c.maxHp);
  c.hp = bounded(saved.char.hp, 0, c.maxHp, c.hp);
  c.maxExp = whole(saved.char.maxExp, 1, 999999, c.maxExp);
  c.exp = bounded(saved.char.exp, 0, c.maxExp, c.exp);
  c.stamina = bounded(saved.char.stamina, 0, 100, c.stamina);
  if (saved.version === 1) {
    resetWorldInventories();
    addItem(state.inventory, 'windflower_potion', whole(saved.char.potions, 0, 99, 0));
    const legacyFlowers = (Array.isArray(saved.flowers) ? saved.flowers : []).filter(item => item?.collected).length;
    if (saved.journal?.favorStatus !== 'helped') addItem(state.inventory, 'windflower', legacyFlowers);
  } else if (saved.version === 2) {
    resetWorldInventories();
    restoreInventory(state.inventory, saved.inventory || []);
  } else {
    const inventories = saved.inventories || {};
    restoreInventory(state.inventories.player, inventories.player || []);
    for (const [id, inventory] of Object.entries(state.inventories.residents)) restoreInventory(inventory, inventories.residents?.[id] || []);
    for (const [id, inventory] of Object.entries(state.inventories.buildings)) restoreInventory(inventory, inventories.buildings?.[id] || []);
  }
  if (saved.version < 7 && getItemCount(state.inventories.buildings.seabreeze_inn, 'prepared_meal') === 0) {
    addItem(state.inventories.buildings.seabreeze_inn, 'prepared_meal', 12);
  }
  if (saved.version < 9 && getItemCount(state.inventories.buildings.fish_market, 'fish_raw') === 0) {
    addItem(state.inventories.buildings.fish_market, 'fish_raw', 6);
  }
  if (saved.version >= 9) restoreEconomy(state.economy, saved.economy);
  if (saved.version >= 8) {
    state.productionJobs = restoreProductionJobs(saved.productionJobs || []);
    state.nextProductionJobId = whole(saved.nextProductionJobId, 1, 999999, state.nextProductionJobId);
  } else {
    state.productionJobs = [];
    state.nextProductionJobId = 1;
  }
  c.hpTrail = c.hp;
  c.hpTrailDelay = 0;
  c.vx = 0;
  c.vy = 0;
  c.z = 0;
  c.vz = 0;
  c.path = [];
  c.hasTarget = false;
  c.pendingInteract = null;
  c.nearInteract = null;
  c.targetX = c.x;
  c.targetY = c.y;
  c.dashTimer = 0;
  c.attackTimer = 0;
  c.actionTimer = 0;
  c.actionName = null;
  c.skillCooldown = 0;
  c.levelUpTimer = 0;

  state.cam.x = c.x;
  state.cam.y = c.y;
  state.cam.lookX = 0;
  state.cam.lookY = 0;
  state.cam.trauma = 0;
  state.iris.active = false;

  const journal = saved.journal || {};
  state.journal = {
    metLina: Boolean(journal.metLina),
    metHorn: Boolean(journal.metHorn),
    hornGift: Boolean(journal.hornGift),
    favorStatus: ['none', 'offered', 'helped'].includes(journal.favorStatus) ? journal.favorStatus : 'none',
    flowersCollected: whole(journal.flowersCollected, 0, 999, 0),
    slimesDefeated: whole(journal.slimesDefeated, 0, 999, 0),
    notes: Array.isArray(journal.notes)
      ? journal.notes.filter(note => typeof note === 'string').slice(-50).map(note => note.slice(0, 240))
      : []
  };

  if (saved.version < 10 && state.journal.favorStatus !== 'helped') {
    addItem(state.inventories.residents.lina, 'windflower_potion', 3);
  }

  const savedResourceNodes = Array.isArray(saved.resourceNodes) ? saved.resourceNodes : (Array.isArray(saved.flowers) ? saved.flowers : []);
  const resourceStates = new Map(savedResourceNodes.map(item => [item.id, item]));
  for (const node of state.resourceNodes) {
    const item = resourceStates.get(node.id);
    if (!item) continue;
    if (item.resourceId && item.resourceId !== node.resourceId) throw new Error('Saved resource type does not match: ' + node.id);
    node.collected = item.collected === true;
    if (!node.collected) { node.regrowRemaining = null; continue; }
    const definition = RESOURCE_DEFS[node.resourceId];
    if (definition.regrowSeconds === null) { node.regrowRemaining = null; continue; }
    const remaining = Number.isFinite(item.regrowRemaining)
      ? item.regrowRemaining
      : (Number.isFinite(item.regrowAt) ? Math.max(0, (item.regrowAt - Date.now()) / 1000) : definition.regrowSeconds);
    node.regrowRemaining = Math.max(0, remaining);
    if (node.regrowRemaining === 0) { node.collected = false; node.regrowRemaining = null; }
  }

  const slimeStates = new Map((Array.isArray(saved.slimes) ? saved.slimes : []).map(item => [item.id, item]));
  for (const slime of state.slimes) {
    const item = slimeStates.get(slime.id);
    if (!item) continue;
    const sx = Number(item.x);
    const sy = Number(item.y);
    if (Number.isFinite(sx) && Number.isFinite(sy) && isWalkablePoint(sx, sy, SCENES.coast)) {
      slime.x = sx;
      slime.y = sy;
    }
    slime.hp = bounded(item.hp, 0, slime.maxHp, slime.hp);
    slime.alive = item.alive === true && slime.hp > 0;
    if (!slime.alive) slime.hp = 0;
  }

  const residentStates = new Map(
    (Array.isArray(saved.residents) ? saved.residents : [])
      .filter(item => item && typeof item.id === 'string')
      .map(item => [item.id, item])
  );
  for (const resident of state.residents) {
    const item = residentStates.get(resident.id);
    if (!item) continue;

    const residentScene = SCENES[item.sceneId] || SCENES[resident.sceneId];
    const fallbackPoi = residentScene.pois?.[item.currentPoiId] || residentScene.spawnDefault;
    const rx = Number(item.x);
    const ry = Number(item.y);
    const residentPosition = Number.isFinite(rx) && Number.isFinite(ry) && isWalkablePoint(rx, ry, residentScene)
      ? { x: rx, y: ry }
      : fallbackPoi;

    resident.sceneId = residentScene.id;
    resident.walkPosition = item.walkPosition;
    resident.x = residentPosition.x;
    resident.y = residentPosition.y;
    resident.currentPoiId = residentScene.pois?.[item.currentPoiId] ? item.currentPoiId : null;
    resident.targetSceneId = SCENES[item.targetSceneId] ? item.targetSceneId : resident.sceneId;
    resident.targetPoiId = SCENES[resident.targetSceneId].pois?.[item.targetPoiId] ? item.targetPoiId : null;
    resident.activity = typeof item.activity === 'string' ? item.activity.slice(0, 80) : resident.activity;
    resident.needs = {
      hunger: bounded(item.needs?.hunger, 0, 100, resident.needs.hunger),
      energy: bounded(item.needs?.energy, 0, 100, resident.needs.energy),
      social: bounded(item.needs?.social, 0, 100, resident.needs.social),
      comfort: bounded(item.needs?.comfort, 0, 100, resident.needs.comfort),
      safety: bounded(item.needs?.safety, 0, 100, resident.needs.safety)
    };
    resident.relationships = Object.fromEntries(
      Object.entries(item.relationships || {})
        .filter(([id]) => id === 'player' || state.residents.some(other => other.id === id))
        .map(([id, relationship]) => [id, restoreRelationshipState(relationship)])
    );
    resident.hasMetPlayer = item.hasMetPlayer === true;
    resident.memory = Array.isArray(item.memory)
      ? item.memory.slice(-20)
        .filter(entry => entry && typeof entry.text === 'string')
        .map(entry => ({
          time: typeof entry.time === 'string' ? entry.time.slice(0, 32) : '',
          text: entry.text.slice(0, 240)
        }))
      : [];
    resident.path = [];
    resident.pathFailedTargetKey = null;
    resident.workId = null;
    resident.route = [];
    resident.routeStartSceneId = null;
    resident.routeTargetSceneId = null;
    resident.routeUnavailable = false;
    resident.isMoving = false;
    resident.crossTravelTimer = 0;
    resident.speechBubble = null;
    resident.decisionTimer = 0;
    resident.decisionToken += 1;
    resident.decisionInFlight = false;
    resident.decisionInFlightToken = 0;
    resident.decisionController = null;
  }

  state.expOrbs = [];
  state.floatingTexts = [];
  state.ripples = [];
  state.particles = [];
  state.afterimages = [];
  state.skillWaves = [];
  state.slashArcs = [];
  state.landingRings = [];
}

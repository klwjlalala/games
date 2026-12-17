import { RESIDENT_DEFS } from '../config/residents.js';
import { BUILDINGS } from '../world/definitions/buildings.js';
import { isBuildingOpen } from '../world/queries/buildings.js';
import { getWalletBalance } from '../world/simulation/economy.js';
import { harborRumor } from '../world/simulation/harbor.js';
import { commissionNews } from '../world/simulation/commissions.js';
import { SCENES, TIME_MODES } from '../config/scenes.js';
import { formatWorldTime } from '../world/simulation/world-clock.js';
import { getWeatherLabel, isAdverseWeather } from '../world/simulation/weather.js';
import { advanceResidentNeeds, chooseResidentNeedAction } from '../world/simulation/resident-needs.js';
import { advanceRelationship, applyRelationshipEvent, createRelationshipState } from '../world/simulation/resident-relationships.js';
import { hasResidentWorkCargo, performResidentWork, planResidentWork } from '../world/simulation/resident-work.js';
import { getItemCount } from '../world/entities/inventory.js';
import { buyHerbalRemedy, canResidentBuyMeal, creditResidentShift, HERBAL_RETAIL_PRICE, intakeAffordableMeal } from '../world/simulation/town-life.js';
import { advanceStridePhase, updateEntityDirection, vectorTo8Dir } from '../engine/animator.js';
import { audio } from '../engine/audio.js';
import { findPathAStar, getActorScale, getCameraDrawRect, getDepthScale, hasLineOfSight, pointInPolygon } from '../engine/nav.js';
import { findSceneRoute } from '../world/queries/scene-graph.js';
import { curScene, state } from '../state.js';

export function buildWorldSnapshot(res = null) {
  const mode = TIME_MODES[state.timeIndex];
  const sc = SCENES[res ? res.sceneId : state.currentSceneId];
  return {
    timeId: mode.id,
    timeClock: formatWorldTime(state.worldClock),
    dayIndex: state.worldClock.dayIndex,
    season: state.worldClock.season,
    timeLabel: mode.label,
    weather: state.weather,
    weatherIntensity: state.weatherState.intensity,
    weatherRemainingMinutes: state.weatherState.remainingMinutes,
    weatherRegion: state.weatherState.region,
    playerSceneId: state.currentSceneId,
    playerPos: { x: Number(state.char.x.toFixed(3)), y: Number(state.char.y.toFixed(3)) },
    playerDistance: res && res.sceneId === state.currentSceneId
      ? Number(Math.hypot(state.char.x - res.x, state.char.y - res.y).toFixed(3))
      : Infinity,
    currentSceneId: sc.id,
    currentSceneName: sc.name,
    availablePois: Object.values(sc.pois || {}).map(p => ({ id: p.id, label: p.label, tags: p.tags })),
    foodStock: getItemCount(state.inventories.buildings.seabreeze_inn, 'prepared_meal'),
    otherResidents: state.residents
      .filter(r => !res || r.id !== res.id)
      .map(r => ({
        id: r.id,
        name: r.name,
        sceneId: r.sceneId,
        sceneName: SCENES[r.sceneId]?.name || r.sceneId,
        poiId: r.currentPoiId,
        needs: { ...r.needs },
        relationship: res?.relationships?.[r.id] || null,
        targetSceneId: r.targetSceneId,
        targetSceneName: SCENES[r.targetSceneId]?.name || r.targetSceneId,
        isTravelling: r.sceneId !== r.targetSceneId,
        activity: r.activity
      })),
    journal: { ...state.journal },
    recentMemories: res ? res.memory.slice(-6) : []
  };
}

export function recordResidentMemory(res, text) {
  if (!res || !text) return;
  const mode = TIME_MODES[state.timeIndex];
  res.memory.push({ time: `${mode.label} ${formatWorldTime(state.worldClock)}`, text });
  if (res.memory.length > 20) res.memory.shift();
}

function pickRandomItem(arr, avoid) {
  if (!arr || !arr.length) return null;
  if (arr.length === 1) return arr[0];
  const pool = arr.filter(x => x !== avoid);
  return pool[Math.floor(Math.random() * pool.length)] || arr[0];
}

function needsHerbRemedy(resident, timeMode) {
  return resident.needs.comfort < 50
    && !isAdverseWeather(state.weather) && isBuildingOpen(BUILDINGS.horn_shop, timeMode)
    && getWalletBalance(state.economy, 'resident:' + resident.id) >= HERBAL_RETAIL_PRICE + 8
    && getItemCount(state.inventories.buildings.horn_shop, 'windflower_potion') > 0;
}

export const RuleScheduleBrain = {
  perceive(res) {
    return buildWorldSnapshot(res);
  },

  decide(res, perception) {
    const def = res.def;
    const needAction = chooseResidentNeedAction(res.needs, res.needsProfile, {
      foodStock: canResidentBuyMeal(state, res.id) ? perception.foodStock : 0,
      adverseWeather: isAdverseWeather(perception.weather)
    });
    if (needAction === 'shelter') return { sceneId: 'inn_interior', poiId: 'guest_room_bed', activity: '躲避恶劣天气', priority: 100 };
    if (needAction === 'eat') return { sceneId: 'inn_interior', poiId: 'inn_counter', activity: '前往旅馆用餐', priority: 90 };
    if (needAction === 'rest') return { sceneId: def.homeScene, poiId: def.homePoi, activity: '回家休息', priority: 80 };
    if (needsHerbRemedy(res, perception.timeId)) {
      return { sceneId: 'town', poiId: 'market_stall', activity: '去杂货摊采购风铃草药水', priority: 75 };
    }
    const work = planResidentWork(state, res.id, perception.timeId);
    if (work) return { sceneId: work.sceneId, poiId: work.poiId, activity: work.activity, workId: work.id };
    const shift = state.townLife.shifts[res.id];
    const workplace = SCENES[def.workScene];
    if (res.needs.hunger >= 30 && !canResidentBuyMeal(state, res.id) &&
        !(shift?.day === state.worldClock.dayIndex && shift.paid) &&
        perception.timeId !== 'night' && !isAdverseWeather(perception.weather) &&
        (!workplace.buildingId || isBuildingOpen(BUILDINGS[workplace.buildingId], perception.timeId))) {
      return { sceneId: def.workScene, poiId: def.workPoi, activity: '在工位值勤，领取餐补', priority: 76 };
    }
    if (needAction === 'social') return { sceneId: 'town', poiId: 'market_stall', activity: '前往集市与居民交流', priority: 60 };
    const sched = isAdverseWeather(perception.weather)
      ? (def.schedule.rain || def.schedule[perception.timeId] || def.schedule.morning)
      : (def.schedule[perception.timeId] || def.schedule.morning);

    const targetSceneId = sched.sceneId;
    let targetPoiId = res.targetPoiId;

    if (sched.poiId) {
      targetPoiId = sched.poiId;
    } else if (sched.poiIds && sched.poiIds.length) {
      const valid = sched.poiIds.includes(targetPoiId);
      if (!valid || res.strollCooldown <= 0) {
        targetPoiId = pickRandomItem(sched.poiIds, valid ? targetPoiId : null);
        res.strollCooldown = 10 + Math.random() * 8;
      }
    }

    let bark = null;
    if (res.barkCooldown <= 0 && perception.playerDistance < 0.34 && sched.barks?.length) {
      bark = sched.barks[Math.floor(Math.random() * sched.barks.length)];
      res.barkCooldown = 14 + Math.random() * 10;
    }

    return {
      sceneId: targetSceneId,
      poiId: targetPoiId,
      activity: sched.activity,
      bark
    };
  },

  respondToChat(res, userText, perception) {
    const q = (userText || '').trim();
    const rumor = harborRumor(state, res.id);
    if (rumor && /(街坊|听说|消息|传闻|回信|星纹)/.test(q)) return rumor;
    if (/(委托|帮忙|缺什么|缺货|送货|交货|补货|送来|记得我)/.test(q)) {
      return commissionNews(state, res.id) || '我手头还忙得过来。看看小镇手记里的委托吧，街坊们常在那儿找人帮忙。';
    }
    const isLina = res.id === 'lina';
    const other = perception.otherResidents[0];
    const isRain = perception.weather === 'rain';
    const isBadWeather = isAdverseWeather(perception.weather);
    const weatherLabel = getWeatherLabel(perception.weather);
    const timeLabel = perception.timeLabel;

    if (!['lina', 'horn'].includes(res.id)) {
      const topics = res.def.persona.favoriteTopics || [];
      const topic = topics.find(value => q.includes(value));
      if (/(工作|职业|做什么|忙)/.test(q)) return res.def.persona.bio;
      if (topic) return res.shortName + '聊起' + topic + '：' + res.def.persona.bio;
      if (isBadWeather) return res.shortName + '说：' + weatherLabel + '时我会先待在安全的地方，等天气缓和再继续工作。';
      return res.shortName + '说：' + res.def.persona.bio;
    }

    if (!q) {
      return isLina ? '嗯？有什么想聊的吗？' : '哈哈，想打听什么尽管问！';
    }

    // 1. Amnesia / Player identity
    if (/(我是谁|失忆|醒来|记忆|哪儿|怎么来|搁浅)/.test(q)) {
      return isLina
        ? '清晨我在海岸浅滩采风铃草时发现了昏迷的你，大概是被海雾里的暗流冲上岸的。别急，先在风车港慢慢休养，记忆说不定吹吹海风就会想起来。'
        : '听说你是被海雾冲上风吟海岸的旅人！放心，风车港不大但很安稳，旅馆和集市都欢迎你，想待多久都行。';
    }

    // 2. Sea fog / boats / leaving
    if (/(雾|海雾|船|离开|出海|港口)/.test(q)) {
      return isLina
        ? '这层银白色的海雾已经漂在外海半个多月了，好在风吟海岸这一带风向温和，风铃草依然开得很精神。'
        : '外海的银白海雾确实挡住了远航的商船，不过等风向转暖总会散的。老船长巴顿整天盯着海面，他比谁都清楚风向！';
    }

    // 3. Cross-resident awareness
    if (other && (q.includes(other.name) || q.includes('莉娜') || q.includes('霍恩') || /(别人|其他人|谁)/.test(q))) {
      return `刚才我注意到${other.name}这会儿正在「${other.sceneName}」${other.activity}呢。`;
    }

    // 4. Weather & Time
    if (/(雨|天气|冷|淋|晴|夜|晚|黄昏|星|早)/.test(q)) {
      if (isRain) {
        return isLina
          ? '海岸骤雨说来就来，我赶紧把风铃草收进干布袋，躲到广场雨棚底下了。你也别淋着太久哦。'
          : '嘿，海边下雨就是这么痛快！摊子挪进屋檐下照样能闲聊，雨停后空气可清新了。';
      }
      if (isBadWeather) {
        return isLina
          ? weatherLabel + '让户外采集不太方便，我先整理药材，等天气缓和再出去。'
          : weatherLabel + '时我会把摊子收好，等海风平稳些再忙活。';
      }
      return isLina
        ? `${timeLabel}的海风吹在身上很舒服呢。风车港一年四季都很温和，很适合慢慢散步。`
        : `${timeLabel}正是风车港最惬意的时候！天气好，广场上吹风别提多舒坦了。`;
    }

    // 5. Windflowers / Potions / Slimes
    if (/(花|风铃草|药|水|史莱姆|怪|剑|帮)/.test(q)) {
      return isLina
        ? '海岸的风铃草可以熬药。你可以拿多余的草找我换药水，接了委托就送到温室种植床。'
        : '药水可是出门散步的好东西！要是快喝完了，白天来广场杂货摊看看，莉娜熬的药水比外面卖的清甜多了。';
    }

    // 6. Landmarks & Village facilities
    if (/(风车|小镇|广场|海岸|石井|拱门|旅馆|码头|吃|喝|住)/.test(q)) {
      return isLina
        ? '风车广场中央的许愿石井泉水特别甘甜，喝一口就能恢复精神。沿着山坡再往上就是大风车，往前走还有旧港码头和旅馆街呢。'
        : '广场山坡上那座大风车转了八十多年啦！镇里虽然不大，但集市、旅馆、铁匠铺和旧港样样齐全，慢慢逛就会喜欢上这儿。';
    }

    // 7. Greetings / Thanks / Farewell
    if (/(你好|早|嗨|哈喽|hello|hi|谢谢|谢|再见|拜拜)/.test(q)) {
      return isLina
        ? '嗯，很高兴能帮上忙。风吟海岸和风车广场随时欢迎你，有空常来聊聊吧。'
        : '哈哈，客气啥！在风车港就当自己家一样，回头见！';
    }

    // 8. In-character contextual fallback
    return isLina
      ? `「${q}」吗……听起来是个很有意思的话题呢。我现在正忙着${res.activity}，等空闲下来我们可以一边看海一边慢慢聊。`
      : `哈哈，「${q}」说得真有趣！我正守在${perception.currentSceneName}${res.activity}，你在镇里逛到什么新鲜事也记得告诉我啊！`;
  }
};

function resetResidentRoute(res) {
  res.route = [];
  res.routeStartSceneId = null;
  res.routeTargetSceneId = null;
  res.routeUnavailable = false;
}

function ensureResidentRoute(res) {
  if (res.routeStartSceneId === res.sceneId && res.routeTargetSceneId === res.targetSceneId) return;

  const route = findSceneRoute(SCENES, res.sceneId, res.targetSceneId);
  res.route = route || [];
  res.routeStartSceneId = res.sceneId;
  res.routeTargetSceneId = res.targetSceneId;
  res.routeUnavailable = route === null;
  res.path = [];
  res.pathFailedTargetKey = null;
}

function enterNextResidentScene(res, step) {
  const destination = SCENES[step.toSceneId];
  const arrivedAtOffscreenTarget = !state.explorer && step.toSceneId === res.targetSceneId
    && step.toSceneId !== state.currentSceneId && !usesWorkRoute(res);
  const arrival = arrivedAtOffscreenTarget
    ? (destination.pois?.[res.targetPoiId] || step.arrivalPosition)
    : step.arrivalPosition;

  res.sceneId = step.toSceneId;
  res.x = arrival.x;
  res.y = arrival.y;
  res.currentPoiId = arrivedAtOffscreenTarget ? res.targetPoiId : null;
  res.route.shift();
  res.routeStartSceneId = res.sceneId;
  res.path = [];
  res.pathFailedTargetKey = null;
  res.crossTravelTimer = 0;
  res.isMoving = false;
  res.animState = 'idle';
}

export function initResidents() {
  state.residents = RESIDENT_DEFS.map(def => {
    const startSched = def.schedule.morning;
    const sceneId = startSched.sceneId;
    const poiId = startSched.poiIds ? startSched.poiIds[0] : startSched.poiId;
    const poi = SCENES[sceneId]?.pois?.[poiId] || SCENES[sceneId].spawnDefault;
    return {
      id: def.id,
      name: def.name,
      shortName: def.shortName,
      role: def.role,
      tier: def.tier,
      assetKey: def.assetKey,
      radius: def.radius,
      persona: def.persona,
      needs: { ...def.initialNeeds },
      needsProfile: { ...def.needsProfile },
      relationships: {},
      hasMetPlayer: false,
      def,
      brain: RuleScheduleBrain,
      sceneId,
      x: poi.x,
      y: poi.y,
      currentPoiId: poiId,
      targetSceneId: sceneId,
      targetPoiId: poiId,
      activity: startSched.activity,
      workId: null,
      path: [],
      route: [],
      routeStartSceneId: null,
      routeTargetSceneId: null,
      routeUnavailable: false,
      isMoving: false,
      dirKey: 'front',
      flipX: false,
      facingAngle: Math.PI / 2,
      dirHoldTimer: 0,
      walkPhase: 0,
      lastFrameIdx: 0,
      animState: 'idle',
      actionTime: 0,
      shadeFactor: 0,
      facingLeft: false,
      walkBobPhase: Math.random() * Math.PI * 2,
      decisionTimer: 0.5 + Math.random() * 1.2,
      decisionInterval: 1.5,
      decisionInFlight: false,
      decisionInFlightToken: 0,
      decisionController: null,
      decisionToken: 0,
      pathFailedTargetKey: null,
      strollCooldown: 10 + Math.random() * 6,
      barkCooldown: 6 + Math.random() * 6,
      crossTravelTimer: 0,
      speechBubble: null,
      memory: []
    };
  });
}

export function getResidentsInScene(sceneId = state.currentSceneId) {
  return state.residents.filter(r => r.sceneId === sceneId);
}

export function registerResidentBrain(residentId, brainImpl) {
  const res = state.residents.find(r => r.id === residentId);
  if (!res || !brainImpl || typeof brainImpl !== 'object') return false;
  res.brain = {
    perceive: brainImpl.perceive || RuleScheduleBrain.perceive,
    decide: brainImpl.decide || RuleScheduleBrain.decide,
    respondToChat: brainImpl.respondToChat || RuleScheduleBrain.respondToChat,
    decisionIntervalMs: Number.isFinite(brainImpl.decisionIntervalMs) ? Math.max(1000, brainImpl.decisionIntervalMs) : null,
    decisionTimeoutMs: Number.isFinite(brainImpl.decisionTimeoutMs) ? Math.max(1000, brainImpl.decisionTimeoutMs) : 20000
  };
  res.decisionToken += 1;
  res.decisionController?.abort();
  if (!res.decisionInFlight) res.decisionInFlightToken = 0;
  res.decisionInterval = res.brain.decisionIntervalMs ? res.brain.decisionIntervalMs / 1000 : 1.5;
  res.decisionTimer = 0;
  res.pathFailedTargetKey = null;
  return true;
}

export function commandResident(residentId, { sceneId, poiId, activity, bark } = {}) {
  const res = state.residents.find(r => r.id === residentId);
  if (!res) return false;
  if (sceneId && SCENES[sceneId]) {
    res.targetSceneId = sceneId;
    if (!SCENES[sceneId].pois?.[res.targetPoiId]) res.targetPoiId = null;
  }
  const targetScene = SCENES[res.targetSceneId];
  res.workId = null;
  if (poiId && targetScene.pois?.[poiId]) res.targetPoiId = poiId;
  if (activity) res.activity = String(activity).slice(0, 80);
  if (bark) res.speechBubble = { text: String(bark).slice(0, 120), timer: 4.2 };
  res.decisionToken += 1;
  res.decisionController?.abort();
  res.decisionTimer = res.decisionInterval;
  res.path = [];
  res.pathFailedTargetKey = null;
  resetResidentRoute(res);
  return true;
}

export function triggerResidentScheduleCheck() {
  for (const res of state.residents) {
    res.decisionToken += 1;
    res.decisionTimer = 0;
    res.decisionController?.abort();
  }
}

function requestResidentDecision(res) {
  const brain = res.brain;
  const token = ++res.decisionToken;
  const controller = new AbortController();
  let decision;

  try {
    decision = brain.decide(res, brain.perceive(res), controller.signal);
  } catch (error) {
    res.decisionTimer = res.decisionInterval;
    console.warn('[ResidentBrain] decision failed for ' + res.id + ':', error);
    return;
  }

  if (decision && typeof decision.then === 'function') {
    const intervalMs = brain.decisionIntervalMs || 30000;
    const timeoutMs = brain.decisionTimeoutMs || 20000;
    res.decisionInterval = Math.max(15000, intervalMs) / 1000;
    res.decisionTimer = res.decisionInterval;
    res.decisionInFlight = true;
    res.decisionInFlightToken = token;
    res.decisionController = controller;

    let timedOut = false;
    const timeoutId = setTimeout(() => {
      timedOut = true;
      controller.abort();
      console.warn('[ResidentBrain] decision timed out for ' + res.id + ' after ' + timeoutMs + 'ms');
    }, timeoutMs);

    Promise.resolve(decision)
      .then(value => {
        if (!timedOut && res.decisionToken === token && res.brain === brain) applyBrainDecision(res, value);
      })
      .catch(error => {
        if (!controller.signal.aborted && res.decisionToken === token) {
          console.warn('[ResidentBrain] async decision failed for ' + res.id + ':', error);
        }
      })
      .finally(() => {
        clearTimeout(timeoutId);
        if (res.decisionInFlightToken === token) {
          res.decisionInFlight = false;
          res.decisionController = null;
        }
      });
    return;
  }

  res.decisionInterval = brain.decisionIntervalMs ? brain.decisionIntervalMs / 1000 : 1.5;
  res.decisionTimer = res.decisionInterval;
  applyBrainDecision(res, decision);
}

let lastEnvSignature = '';

function isAtResidentPoi(resident, sceneId, poiId) {
  if (resident.sceneId !== sceneId || resident.currentPoiId !== poiId || resident.isMoving) return false;
  const poi = SCENES[sceneId].pois?.[poiId];
  return Boolean(poi && Math.hypot(poi.x - resident.x, poi.y - resident.y) <= 0.026);
}

function updateResidentNeeds(resident, gameMinutes) {
  const scene = SCENES[resident.sceneId];
  const indoor = scene.type === 'interior';
  const atHome = isAtResidentPoi(resident, resident.def.homeScene, resident.def.homePoi);
  const socialPoi = isAtResidentPoi(resident, 'town', 'market_stall');
  const socialPeers = socialPoi ? state.residents.filter(other =>
    other.id !== resident.id
    && other.sceneId === resident.sceneId
    && Math.hypot(other.x - resident.x, other.y - resident.y) < 0.085
  ) : [];
  const socializing = socialPeers.length > 0;

  for (const other of socialPeers) {
    const relationship = resident.relationships[other.id] || (resident.relationships[other.id] = createRelationshipState());
    advanceRelationship(relationship, gameMinutes, { socializing: true });
  }

  advanceResidentNeeds(resident.needs, resident.needsProfile, {
    gameMinutes,
    resting: atHome || resident.activity.includes('休息'),
    indoor,
    adverseWeather: !indoor && isAdverseWeather(state.weather),
    socializing
  });

  if (canResidentBuyMeal(state, resident.id) && resident.needs.hunger >= 65 &&
      isAtResidentPoi(resident, 'inn_interior', 'inn_counter')) {
    if (getItemCount(state.inventories.buildings.seabreeze_inn, 'prepared_meal') > 0 &&
        intakeAffordableMeal(state, resident)) {
      resident.needs.hunger = Math.max(0, resident.needs.hunger - 65);
      resident.activity = '在旅馆吃了一份热餐';
      recordResidentMemory(resident, '在海风旅馆吃了一份热餐。');
    }
  }

  if (isAtResidentPoi(resident, 'town', 'market_stall')
      && needsHerbRemedy(resident, TIME_MODES[state.timeIndex].id)
      && buyHerbalRemedy(state, resident)) {
    resident.needs.comfort = Math.min(100, resident.needs.comfort + 40);
    recordResidentMemory(resident, '在霍恩摊位喝了一份风铃草药水，精神舒缓了些。');
  }

  if (isAtResidentPoi(resident, resident.def.workScene, resident.def.workPoi) &&
      !resident.activity.includes('休息') && creditResidentShift(state, resident.id, gameMinutes)) {
    recordResidentMemory(resident, '完成值勤，领到了合作社补发的餐费。');
  }
}

function recordResidentTrade(firstId, secondId) {
  const first = state.residents.find(resident => resident.id === firstId);
  const second = state.residents.find(resident => resident.id === secondId);
  if (!first || !second) return;

  for (const [owner, other] of [[first, second], [second, first]]) {
    const relationship = owner.relationships[other.id] || (owner.relationships[other.id] = createRelationshipState());
    applyRelationshipEvent(relationship, 'trade_completed');
  }
}

function usesWorkRoute(resident) {
  return Boolean(resident.workId) || hasResidentWorkCargo(state, resident.id);
}

export function updateResidents(dt) {
  const gameMinutes = dt * state.worldClock.timeScale;
  const timeMode = TIME_MODES[state.timeIndex].id;
  const envSig = `${state.weather}:${timeMode}`;
  if (envSig !== lastEnvSignature) {
    lastEnvSignature = envSig;
    triggerResidentScheduleCheck();
  }

  for (const res of state.residents) {
    updateResidentNeeds(res, gameMinutes);
    if (res.strollCooldown > 0) res.strollCooldown = Math.max(0, res.strollCooldown - dt);
    if (res.barkCooldown > 0) res.barkCooldown = Math.max(0, res.barkCooldown - dt);
    if (res.speechBubble) {
      res.speechBubble.timer -= dt;
      if (res.speechBubble.timer <= 0) res.speechBubble = null;
    }

    // Pause movement while talking with player and turn toward player
    if (state.dialogue.open && state.dialogue.residentId === res.id) {
      res.isMoving = false;
      res.animState = 'talk';
      res.actionTime += dt;
      const d = vectorTo8Dir(state.char.x - res.x, state.char.y - res.y);
      res.dirKey = d.dirKey;
      res.flipX = d.flipX;
      res.facingAngle = d.angle;
      res.facingLeft = state.char.x < res.x;
      continue;
    }

    // Decision tick
    res.decisionTimer -= dt;
    if (res.decisionTimer <= 0 && !res.decisionInFlight) {
      requestResidentDecision(res);
    }

    if (res.workId) {
      const receipt = performResidentWork(state, res, timeMode);
      if (receipt) {
        if (receipt.supplier) recordResidentTrade(res.id, receipt.supplier);
        recordResidentMemory(res, receipt.message);
        creditResidentShift(state, res.id, 18);
        res.workId = null;
        res.decisionTimer = 0;
      }
    }

    ensureResidentRoute(res);
    if (state.explorer && !res.routeUnavailable) {
      state.explorer.advanceResident(res, res.route[0], gameMinutes, enterNextResidentScene);
      continue;
    }
    const visible = res.sceneId === state.currentSceneId;
    const workRoute = usesWorkRoute(res);

    // Leisure travel can be abstracted off screen; residents on a job walk to each portal and work POI.
    if (!visible && !workRoute) {
      if (res.sceneId === res.targetSceneId) {
        const targetPoi = SCENES[res.sceneId].pois?.[res.targetPoiId];
        if (targetPoi && res.currentPoiId !== res.targetPoiId) {
          res.x = targetPoi.x;
          res.y = targetPoi.y;
          res.currentPoiId = res.targetPoiId;
          res.path = [];
        }
        res.crossTravelTimer = 0;
      } else if (!res.routeUnavailable) {
        const step = res.route[0];
        if (!step) throw new Error(`Resident route ended before destination: ${res.id} ${res.sceneId} -> ${res.targetSceneId}`);
        res.crossTravelTimer += dt;
        const travelSeconds = step.kind === 'door' || step.kind === 'exit' ? 0.7 : 2.2;
        if (res.crossTravelTimer >= travelSeconds) enterNextResidentScene(res, step);
      } else {
        res.crossTravelTimer = 0;
      }
      res.isMoving = false;
      res.animState = 'idle';
      continue;
    }
    res.crossTravelTimer = 0;

    const residentScene = SCENES[res.sceneId];
    if (res.targetSceneId !== res.sceneId) {
      if (!res.routeUnavailable) {
        const step = res.route[0];
        if (!step) throw new Error(`Resident route ended before destination: ${res.id} ${res.sceneId} -> ${res.targetSceneId}`);
        const portal = residentScene.portals.find(candidate => candidate.id === step.portalId);
        if (!portal) throw new Error(`Resident route portal is missing: ${res.sceneId}/${step.portalId}`);
        if (Math.hypot(portal.x - res.x, portal.y - res.y) < 0.055) {
          enterNextResidentScene(res, step);
          continue;
        }
        if (res.path.length === 0) {
          const pathKey = `${res.sceneId}->${res.targetSceneId}:${portal.id}`;
          if (res.pathFailedTargetKey !== pathKey) {
            res.path = findPathAStar(res.x, res.y, portal.x, portal.y, residentScene);
            if (res.path.length === 0) res.pathFailedTargetKey = pathKey;
          }
        }
      }
    } else {
      const targetPoi = residentScene.pois?.[res.targetPoiId];
      const pathKey = res.sceneId + ':' + res.targetSceneId + ':' + res.targetPoiId;
      if (targetPoi && res.path.length === 0) {
        if (Math.hypot(targetPoi.x - res.x, targetPoi.y - res.y) <= 0.024) {
          res.currentPoiId = res.targetPoiId;
        } else if (res.pathFailedTargetKey !== pathKey) {
          res.path = findPathAStar(res.x, res.y, targetPoi.x, targetPoi.y, residentScene);
          if (res.path.length === 0) res.pathFailedTargetKey = pathKey;
        }
      }
    }

    if (res.path.length > 0) {
      const wp = res.path[0];
      const dx = wp.x - res.x, dy = wp.y - res.y;
      const dist = Math.hypot(dx, dy);
      const next = res.path[1];
      if (dist < 0.012 && (!next || hasLineOfSight(res.x, res.y, next.x, next.y, residentScene))) {
        res.path.shift();
        if (res.path.length === 0 && res.targetSceneId === res.sceneId) {
          res.currentPoiId = res.targetPoiId;
          res.pathFailedTargetKey = null;
        }
      } else {
        const prevX = res.x, prevY = res.y;
        const ds = getDepthScale(res.y);
        const speed = 0.068 * Math.max(0.55, ds);
        const travel = Math.min(dist, speed * (workRoute ? gameMinutes : dt));
        res.x += (dx / dist) * travel;
        res.y += (dy / dist) * travel;
        res.facingLeft = dx < -0.002;
        updateEntityDirection(res, dx, dy, dt, 0.10);
        res.isMoving = true;
        res.animState = 'walk';
        res.walkBobPhase += dt * 7.5;

        if (visible) advanceStridePhase(res, prevX, prevY, getActorScale(res.y), getCameraDrawRect(), 0.285, () => {
          const isRain = state.weather === 'rain';
          state.particles.push({
            x: res.x + (Math.random() - 0.5) * 0.01 * ds,
            y: res.y,
            vx: (Math.random() - 0.5) * 0.02 * ds,
            vy: -(0.012 + Math.random() * 0.012) * ds,
            size: (isRain ? 1.8 : 2.1) * ds,
            age: 0,
            maxAge: 0.36,
            type: isRain ? 'water' : (curScene().surfaceDefault === 'stone' ? 'dust' : 'grass'),
            rot: Math.random() * Math.PI * 2
          });
          if (Math.hypot(state.char.x - res.x, state.char.y - res.y) < 0.35) {
            audio.playFootstep(isRain ? 'water' : curScene().surfaceDefault, ds * 0.55);
          }
        });
      }
    } else {
      res.isMoving = false;
      res.actionTime += dt;
      const poi = residentScene.pois?.[res.currentPoiId];
      const tags = poi?.tags || [];
      if (res.id === 'lina' && tags.includes('gather') && !isAdverseWeather(state.weather)) {
        res.animState = 'gather';
      } else if (res.id === 'horn' && tags.includes('trade') && !isAdverseWeather(state.weather)) {
        res.animState = 'tend';
      } else {
        res.animState = 'idle';
      }
    }

    if (!visible) continue;
    // Shade factor inside active scene
    let inShade = false;
    for (const poly of residentScene.shadeZones) {
      if (pointInPolygon(res.x, res.y, poly)) { inShade = true; break; }
    }
    res.shadeFactor += ((inShade ? 1 : 0) - res.shadeFactor) * Math.min(1, dt * 5);
  }
}

function applyBrainDecision(res, decision) {
  if (!decision || typeof decision !== 'object') return;

  const nextSceneId = SCENES[decision.sceneId] ? decision.sceneId : res.targetSceneId;
  const nextScene = SCENES[nextSceneId];
  const nextPoiId = typeof decision.poiId === 'string' && nextScene.pois?.[decision.poiId]
    ? decision.poiId
    : (nextSceneId === res.targetSceneId && nextScene.pois?.[res.targetPoiId] ? res.targetPoiId : null);
  const changed = nextSceneId !== res.targetSceneId || nextPoiId !== res.targetPoiId;

  res.targetSceneId = nextSceneId;
  res.targetPoiId = nextPoiId;
  res.workId = decision.workId || null;
  if (typeof decision.activity === 'string') res.activity = decision.activity.trim().slice(0, 80);
  if (changed) {
    res.path = [];
    res.pathFailedTargetKey = null;
    resetResidentRoute(res);
  }

  const bark = typeof decision.bark === 'string' ? decision.bark.trim().slice(0, 120) : '';
  if (bark && (!res.speechBubble || res.speechBubble.timer <= 0)) {
    res.speechBubble = { text: bark, timer: 4.2 };
  }
}

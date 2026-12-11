import { RESIDENT_DEFS } from '../config/residents.js';
import { SCENES, TIME_MODES } from '../config/scenes.js';
import { formatWorldTime } from '../world/simulation/world-clock.js';
import { getWeatherLabel, isAdverseWeather } from '../world/simulation/weather.js';
import { advanceResidentNeeds, chooseResidentNeedAction } from '../world/simulation/resident-needs.js';
import { advanceRelationship, applyRelationshipEvent, createRelationshipState } from '../world/simulation/resident-relationships.js';
import { hasActiveProductionJob, startProductionJob } from '../world/simulation/production.js';
import { executeTrade } from '../world/simulation/economy.js';
import { harvestResourceNode } from '../world/entities/resource-nodes.js';
import { getItemCount, removeItem } from '../world/entities/inventory.js';
import { advanceStridePhase, updateEntityDirection, vectorTo8Dir } from '../engine/animator.js';
import { audio } from '../engine/audio.js';
import { findPathAStar, getCameraDrawRect, getDepthScale, pointInPolygon } from '../engine/nav.js';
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

export const RuleScheduleBrain = {
  perceive(res) {
    return buildWorldSnapshot(res);
  },

  decide(res, perception) {
    const def = res.def;
    const needAction = chooseResidentNeedAction(res.needs, res.needsProfile, {
      foodStock: perception.foodStock,
      adverseWeather: isAdverseWeather(perception.weather)
    });
    if (needAction === 'shelter') return { sceneId: 'inn_interior', poiId: 'guest_room_bed', activity: '躲避恶劣天气', priority: 100 };
    if (needAction === 'eat') return { sceneId: 'inn_interior', poiId: 'inn_counter', activity: '前往旅馆用餐', priority: 90 };
    if (needAction === 'rest') return { sceneId: def.homeScene, poiId: def.homePoi, activity: '回家休息', priority: 80 };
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
        ? '风吟海岸的发光风铃草是我熬制回血药水的主材。草地上那些海风史莱姆其实不坏，只是最近被风吹得太兴奋了，稍微教训一下就会消停。'
        : '药水可是出门散步的好东西！要是快喝完了，随时来广场找我免费拿几瓶，莉娜熬的药水比外面卖的清甜多了。';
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
  const arrivedAtOffscreenTarget = step.toSceneId === res.targetSceneId
    && step.toSceneId !== state.currentSceneId;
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
  return resident.sceneId === sceneId && resident.currentPoiId === poiId;
}

function updateResidentNeeds(resident, gameMinutes) {
  const scene = SCENES[resident.sceneId];
  const indoor = scene.type === 'interior';
  const atHome = isAtResidentPoi(resident, resident.def.homeScene, resident.def.homePoi);
  const socialPoi = resident.sceneId === 'town' && resident.currentPoiId === 'market_stall';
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

  if (isAtResidentPoi(resident, 'inn_interior', 'inn_counter') && resident.needs.hunger >= 65) {
    const innInventory = state.inventories.buildings.seabreeze_inn;
    if (removeItem(innInventory, 'prepared_meal', 1)) {
      resident.needs.hunger = Math.max(0, resident.needs.hunger - 65);
      resident.activity = '在旅馆吃了一份热餐';
      recordResidentMemory(resident, '在海风旅馆吃了一份热餐。');
    }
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

function worldTradeContext() {
  return {
    dayIndex: state.worldClock.dayIndex,
    minuteOfDay: state.worldClock.minuteOfDay
  };
}

function updateResidentWork(resident) {
  if (resident.id === 'orin' && isAtResidentPoi(resident, 'windmill_mill_interior', 'millstone')
    && !hasActiveProductionJob(state.productionJobs, 'windmill_flour')) {
    const job = startProductionJob(
      state.productionJobs,
      'windmill_flour',
      state.inventories.buildings.windmill_mill,
      'windmill-' + state.nextProductionJobId
    );
    if (job) {
      state.nextProductionJobId += 1;
      recordResidentMemory(resident, '开始将小麦送入石磨，准备加工面粉。');
    }
  }

  if (resident.id === 'finn' && isAtResidentPoi(resident, 'old_pier', 'fishing_spot_west')) {
    const residentInventory = state.inventories.residents.finn;
    if (getItemCount(residentInventory, 'fish_raw') === 0) {
      const node = state.resourceNodes.find(item =>
        item.sceneId === 'old_pier' && item.resourceId === 'fish_trap' && !item.collected
      );
      if (node) harvestResourceNode(node, residentInventory);
    }

    if (getItemCount(residentInventory, 'fish_raw') > 0) {
      const transaction = executeTrade(state.economy, {
        buyerWalletId: 'building:fish_market',
        sellerWalletId: 'resident:finn',
        buyerInventory: state.inventories.buildings.fish_market,
        sellerInventory: residentInventory,
        itemId: 'fish_raw',
        quantity: 1,
        unitPrice: 7,
        context: worldTradeContext()
      });
      if (transaction) recordResidentMemory(resident, '向鱼市交付了一份鲜鱼。');
    }
  }

  if (resident.id === 'mara' && isAtResidentPoi(resident, 'inn_interior', 'inn_counter')) {
    const innInventory = state.inventories.buildings.seabreeze_inn;
    if (getItemCount(innInventory, 'prepared_meal') >= 8
      || hasActiveProductionJob(state.productionJobs, 'inn_meal')) return;

    const fishMarketInventory = state.inventories.buildings.fish_market;
    if (getItemCount(innInventory, 'fish_raw') < 1) {
      const transaction = executeTrade(state.economy, {
        buyerWalletId: 'building:seabreeze_inn',
        sellerWalletId: 'building:fish_market',
        buyerInventory: innInventory,
        sellerInventory: fishMarketInventory,
        itemId: 'fish_raw',
        quantity: 1,
        unitPrice: 8,
        context: worldTradeContext()
      });
      if (transaction) {
        recordResidentTrade('mara', 'finn');
        recordResidentMemory(resident, '从旧港鱼市采购了一份鲜鱼。');
      }
    }

    if (getItemCount(innInventory, 'flour') < 1) {
      const transaction = executeTrade(state.economy, {
        buyerWalletId: 'building:seabreeze_inn',
        sellerWalletId: 'resident:orin',
        buyerInventory: innInventory,
        sellerInventory: state.inventories.buildings.windmill_mill,
        itemId: 'flour',
        quantity: 1,
        unitPrice: 6,
        context: worldTradeContext()
      });
      if (transaction) {
        recordResidentTrade('mara', 'orin');
        recordResidentMemory(resident, '从磨坊采购了一份面粉。');
      }
    }

    if (getItemCount(innInventory, 'fish_raw') >= 1 && getItemCount(innInventory, 'flour') >= 1) {
      const job = startProductionJob(
        state.productionJobs,
        'inn_meal',
        innInventory,
        'inn-' + state.nextProductionJobId
      );
      if (job) {
        state.nextProductionJobId += 1;
        recordResidentMemory(resident, '开始用鲜鱼和面粉准备旅馆热餐。');
      }
    }
  }
}

export function updateResidents(dt) {
  const gameMinutes = dt * state.worldClock.timeScale;
  const envSig = `${state.weather}:${TIME_MODES[state.timeIndex].id}`;
  if (envSig !== lastEnvSignature) {
    lastEnvSignature = envSig;
    triggerResidentScheduleCheck();
  }

  for (const res of state.residents) {
    updateResidentNeeds(res, gameMinutes);
    updateResidentWork(res);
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

    ensureResidentRoute(res);

    // Off-screen residents still traverse the same portal graph, one adjacent scene at a time.
    if (res.sceneId !== state.currentSceneId) {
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

    // On-screen residents walk to the next portal in their world route.
    if (res.sceneId === state.currentSceneId) {
      if (res.targetSceneId !== res.sceneId) {
        if (!res.routeUnavailable) {
          const step = res.route[0];
          if (!step) throw new Error(`Resident route ended before destination: ${res.id} ${res.sceneId} -> ${res.targetSceneId}`);
          const portal = curScene().portals.find(candidate => candidate.id === step.portalId);
          if (!portal) throw new Error(`Resident route portal is missing: ${res.sceneId}/${step.portalId}`);
          if (Math.hypot(portal.x - res.x, portal.y - res.y) < 0.055) {
            enterNextResidentScene(res, step);
            continue;
          }
          if (res.path.length === 0) {
            const pathKey = `${res.sceneId}->${res.targetSceneId}:${portal.id}`;
            if (res.pathFailedTargetKey !== pathKey) {
              res.path = findPathAStar(res.x, res.y, portal.x, portal.y);
              if (res.path.length === 0) res.pathFailedTargetKey = pathKey;
            }
          }
        }
      } else {
        const targetPoi = curScene().pois?.[res.targetPoiId];
        const pathKey = res.sceneId + ':' + res.targetSceneId + ':' + res.targetPoiId;
        if (targetPoi && Math.hypot(targetPoi.x - res.x, targetPoi.y - res.y) > 0.024
          && res.path.length === 0 && res.pathFailedTargetKey !== pathKey) {
          res.path = findPathAStar(res.x, res.y, targetPoi.x, targetPoi.y);
          if (res.path.length === 0) res.pathFailedTargetKey = pathKey;
        }
      }

      if (res.path.length > 0) {
        const wp = res.path[0];
        const dx = wp.x - res.x, dy = wp.y - res.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 0.012) {
          res.path.shift();
          if (res.path.length === 0 && res.targetSceneId === res.sceneId) {
            res.currentPoiId = res.targetPoiId;
            res.pathFailedTargetKey = null;
          }
        } else {
          const prevX = res.x, prevY = res.y;
          const ds = getDepthScale(res.y);
          const speed = 0.068 * Math.max(0.55, ds);
          res.x += (dx / dist) * speed * dt;
          res.y += (dy / dist) * speed * dt;
          res.facingLeft = dx < -0.002;
          updateEntityDirection(res, dx, dy, dt, 0.10);
          res.isMoving = true;
          res.animState = 'walk';
          res.walkBobPhase += dt * 7.5;

          const camRect = getCameraDrawRect();
          advanceStridePhase(res, prevX, prevY, ds, camRect, 0.285, () => {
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
        const poi = curScene().pois?.[res.currentPoiId];
        const tags = poi?.tags || [];
        if (res.id === 'lina' && tags.includes('gather') && !isAdverseWeather(state.weather)) {
          res.animState = 'gather';
        } else if (res.id === 'horn' && tags.includes('trade') && !isAdverseWeather(state.weather)) {
          res.animState = 'tend';
        } else {
          res.animState = 'idle';
        }
      }

      // Shade factor inside active scene
      let inShade = false;
      for (const poly of curScene().shadeZones) {
        if (pointInPolygon(res.x, res.y, poly)) { inShade = true; break; }
      }
      res.shadeFactor += ((inShade ? 1 : 0) - res.shadeFactor) * Math.min(1, dt * 5);
    }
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

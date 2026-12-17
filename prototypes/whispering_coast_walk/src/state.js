import { ASSET_MANIFEST } from './config/assets.js';
import { RESIDENT_DEFS } from './config/residents.js';
import { GRID_COLS, GRID_ROWS, SCENES, TIME_MODES } from './config/scenes.js';
import { BUILDINGS } from './world/definitions/buildings.js';
import { addItem, createInventoryRegistry } from './world/entities/inventory.js';
import { createWorldEntityStore } from './world/entities/world-entity-store.js';
import { createWorldClock, getTimeModeIndex, setTimeMode } from './world/simulation/world-clock.js';
import { createWeatherState, setWeatherType } from './world/simulation/weather.js';
import { createTownLife } from './world/simulation/town-life.js';
import { restoreHarbor } from './world/simulation/harbor.js';
import { createCommissions } from './world/simulation/commissions.js';
import { createEconomyState } from './world/simulation/economy.js';

export const dom = {};

export function initDom() {
  const ids = [
    'scene', 'minimap', 'hudAvatar', 'hudPotionCanvas',
    'loadingOverlay', 'loadingBarFill', 'loadingStatus',
    'hudLevel', 'hudHpText', 'hudHpFill', 'hudHpTrail', 'hudExpFill',
    'staminaArc', 'staminaText', 'potionCount',
    'questTitle', 'questList', 'hudBottomLeft',
    'joystickZone', 'joystickKnob',
    'btnTimeCycle', 'timeRate', 'btnOptions', 'townOptions', 'btnMapWalk', 'timeClock', 'timeLoc', 'timeIcon',
    'btnWeather', 'btnMusic', 'btnSound', 'btnTouch',
    'btnCamFollow', 'btnQuickWarp', 'btnWorldMap', 'btnSave', 'btnResetQuest', 'btnDebug',
    'btnPotion', 'btnJump', 'btnDash', 'btnInteract', 'btnAttack', 'btnSkill', 'skillCdOverlay',
    'worldPrompt', 'worldPromptBtn', 'worldPromptText',
    'dialogueWrap', 'portraitLeft', 'portraitRight',
    'portraitLeftCanvas', 'portraitRightCanvas',
    'dialoguePanel', 'speakerTag', 'dialogueHint', 'dialogueBody', 'dialogueChoices',
    'dialogueChatForm', 'dialogueChatInput', 'dialogueChatSend',
    'worldMapOverlay', 'worldMapLines', 'btnWorldMapClose', 'worldMapStatus',
    'btnTownPanel', 'btnTownClose', 'townPanel', 'townContent', 'townDate', 'townProvider', 'townAgentToggle',
    'statusToast', 'btnOrderGuide', 'btnChapter'
  ];
  for (const id of ids) {
    dom[id] = document.getElementById(id);
  }
  dom.ctx = dom.scene.getContext('2d');
  dom.mctx = dom.minimap.getContext('2d');
  dom.scratchCanvas = document.createElement('canvas');
  dom.scratchCtx = dom.scratchCanvas.getContext('2d');
}

const initMode = TIME_MODES[0];

function makeCharAnimSet() {
  return {
    walkSheets: { side: null, front: null, back: null, diag_front: null, diag_back: null },
    idleViews: null,
    actions: {},
    portrait: null,
    fallbackSingle: null
  };
}

const astraAnimSet = makeCharAnimSet();
const linaAnimSet = makeCharAnimSet();
const hornAnimSet = makeCharAnimSet();

const inventories = createInventoryRegistry({ residentIds: RESIDENT_DEFS.map(resident => resident.id), buildingIds: Object.keys(BUILDINGS) });
const worldEntityStore = createWorldEntityStore();
const worldClock = createWorldClock();
const weatherState = createWeatherState();
const playerInventory = inventories.player;
addItem(playerInventory, 'windflower_potion', 1);
addItem(inventories.residents.lina, 'windflower_potion', 3);
addItem(inventories.buildings.seabreeze_inn, 'prepared_meal', 12);
addItem(inventories.buildings.fish_market, 'fish_raw', 6);
const economy = createEconomyState();

const params = new URLSearchParams(window.location.search);
const tourStops = {
  street: ['inn_street',-36.4,-34.2,0,-.055,9.5],
  town: ['town',-.8,3.6,-.11,-.04,7.35],
  pier: ['old_pier',55.6,16.25,.07,-.04,10],
  hill: ['windmill_hill',24,-33.4,.04,-.32,11.6],
  beacon: ['old_pier',52,24,.84,-.18,11],
  coast: ['coast',-59,22,-.18,.025,7.8],
  shore: ['coast', -50, 34.7, 2.23, .19, 5.7],
  reef: ['coast', -48.6, 37.6, 2.56, .12, 5.4],
  woods: ['coast', -56.46, 10.48, .19, -.052, 4.38],
  falls: ['coast', -36.75, -4.55, .15, .11, 5.4],
  brook: ['coast', -34.85, 6.2, 1.06, .19, 5.1],
  inn: ['inn_interior'], forge: ['blacksmith_interior'], mill: ['windmill_mill_interior'],
  fish: ['fish_market_interior'], herbs: ['herb_greenhouse_interior'],
};
export function roomTourStop(sceneId) {
  return Object.keys(tourStops).find(id => tourStops[id][0] === sceneId && SCENES[sceneId]?.buildingId);
}
const stop = params.get('demo');
export const tour = params.get('view') === '3d' && Object.hasOwn(tourStops,stop) ? tourStops[stop] : null;

export const state = {
  currentSceneId: 'coast',
  worldMapOpen: false,
  townLife: createTownLife(),
  commissions: createCommissions(),
  harbor: restoreHarbor(null, worldClock),
  savedWallTime: 0,
  agentDirector: { connected: false, enabled: true, model: '', residents: {} },
  worldMapSelectedSpaceId: null,
  assets: {
    bg: null, bg_town: null, bg_inn_interior: null, bg_blacksmith_interior: null, bg_fish_market_interior: null, bg_windmill_mill_interior: null, bg_herb_greenhouse_interior: null,
    fg_signpost: null, fg_fence: null, fg_bush: null, fg_town_well: null,
    characters: {
      astra: astraAnimSet,
      lina: linaAnimSet,
      horn: hornAnimSet
    },
    walkSheets: astraAnimSet.walkSheets,
    attackSheet: null,
    idleViews: null,
    portraitAstra: null,
    npc_herbalist: null,
    npc_merchant: null,
    slimeSheet: null,
    item_windflower: null,
    item_potion: null,
    itemIcons: {}
  },
  loadedFlags: Object.fromEntries(ASSET_MANIFEST.map(s => [s.key, false])),

  cameraFollow: true,
  showDebug: false,
  worldClock,
  get timeIndex() {
    return getTimeModeIndex(worldClock);
  },
  set timeIndex(index) {
    setTimeMode(worldClock, index);
  },
  envLight: {
    hazeR: initMode.hazeR, hazeG: initMode.hazeG, hazeB: initMode.hazeB, hazeBase: initMode.hazeBase,
    tintR: initMode.tintR, tintG: initMode.tintG, tintB: initMode.tintB, tintA: initMode.tintA,
    shadowStretchX: initMode.shadowStretchX, shadowAlpha: initMode.shadowAlpha,
    nightFactor: initMode.nightFactor, sunFactor: initMode.sunFactor, sunsetFactor: initMode.sunsetFactor
  },
  weatherState,
  get weather() {
    return weatherState.type;
  },
  set weather(type) {
    setWeatherType(weatherState, type, () => 0.5);
  },
  soundMuted: false,
  musicMuted: false,
  touchControls: false,
  joyVec: { x: 0, y: 0, active: false, pointerId: null },

  viewW: window.innerWidth,
  viewH: window.innerHeight,
  dpr: Math.min(window.devicePixelRatio || 1, 2),
  sceneRect: { x: 0, y: 0, w: window.innerWidth, h: window.innerHeight },
  cam: { x: 0.49, y: 0.85, zoom: 1.07, lookX: 0, lookY: 0, trauma: 0 },
  hitStopTimer: 0,
  lightningAlpha: 0,
  lightningCooldown: 4,

  iris: { active: false, phase: 'in', progress: 0, targetScene: null, targetSpawn: null },
  navGrid: new Uint8Array(GRID_COLS * GRID_ROWS),

  char: {
    x: 0.49, y: 0.85,
    vx: 0, vy: 0, z: 0, vz: 0,
    squashX: 1, squashY: 1,
    dirKey: 'back', flipX: false, facingAngle: -Math.PI / 2,
    walkPhase: 0, lastFrameIdx: 0, isMoving: false, idleTime: 0,
    shadeFactor: 0,
    level: 1, hp: 100, maxHp: 100, hpTrail: 100, hpTrailDelay: 0,
    exp: 20, maxExp: 100, stamina: 100,
    invulnTimer: 0, dashInvulnTimer: 0, perfectDodgedThisDash: false,
    hitFlashTimer: 0,
    dashTimer: 0, dashDirX: 0, dashDirY: -1,
    attackTimer: 0, attackDuration: 0.28, comboStep: 0, comboWindow: 0,
    actionName: null, actionTimer: 0, actionDuration: 0.55,
    skillCooldown: 0, levelUpTimer: 0,
    path: [], targetX: 0.49, targetY: 0.85, hasTarget: false,
    pendingInteract: null, nearInteract: null
  },

  inventory: playerInventory,
  inventories,
  residents: [],
  journal: {
    metLina: false,
    metHorn: false,
    hornGift: false,
    favorStatus: 'none', // 'none' | 'offered' | 'helped'
    flowersCollected: 0,
    slimesDefeated: 0,
    notes: []
  },
  productionJobs: [],
  nextProductionJobId: 1,
  economy,
  worldEntityStore,
  get worldEntities() {
    return worldEntityStore.list();
  },
  get resourceNodes() {
    return worldEntityStore.list(entity => entity.entityType === 'resource-node');
  },
  set resourceNodes(nodes) {
    worldEntityStore.replace(entity => entity.entityType === 'resource-node', nodes);
  },
  get slimes() {
    return worldEntityStore.list(entity => entity.entityType === 'creature' && entity.speciesId === 'slime');
  },
  set slimes(nodes) {
    worldEntityStore.replace(entity => entity.entityType === 'creature' && entity.speciesId === 'slime', nodes);
  },
  expOrbs: [],
  floatingTexts: [],

  dialogue: {
    open: false,
    script: [],
    index: 0,
    shownChars: 0,
    charTimer: 0,
    choices: [],
    npcKey: null,
    residentId: null,
    isThinking: false
  },

  pointerDown: false,
  keys: new Set(),

  ripples: [],
  particles: [],
  afterimages: [],
  skillWaves: [],
  slashArcs: [],
  landingRings: [],
  waterSparkles: [],
  portalMotes: [],
  petals: [],
  seagulls: [],
  cloudShadows: [],
  stars: [],
  fireflies: [],
  rainDrops: [],
  rainSplashes: [],
  elapsed: 0,
  lastTime: 0
};

export function curScene() {
  return SCENES[state.currentSceneId];
}

let toastTimer = null;
export function showToast(msg, duration = 2600) {
  if (!dom.statusToast) return;
  dom.statusToast.textContent = msg;
  dom.statusToast.classList.add('show');
  clearTimeout(toastTimer);
  if (duration > 0) {
    toastTimer = setTimeout(() => dom.statusToast.classList.remove('show'), duration);
  }
}

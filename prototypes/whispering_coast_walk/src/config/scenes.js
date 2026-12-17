import { GREYBOX_SCENES } from '../world/definitions/greybox-scenes.js';
import { INTERIOR_SCENES } from '../world/definitions/interior-scenes.js';

export const GRID_COLS = 64;
export const GRID_ROWS = 36;

export const SIGN_BASE = { x: 0.648, y: 0.844 };
export const FENCE_LINE = { x0: 0.00, y0: 0.82, x1: 0.39, y1: 0.67 };

// Projected footprint of the masonry, excluding the low, walkable paving ring.
// Its center is also the side-view crossover for back-to-front rendering.
export const WELL_BASE = { x: 0.677, y: 0.802, rx: 0.070, ry: 0.037 };
const wellFootprint = Array.from({ length: 20 }, (_, i) => {
  const angle = i * Math.PI / 10;
  return { x: WELL_BASE.x + WELL_BASE.rx * Math.cos(angle), y: WELL_BASE.y + WELL_BASE.ry * Math.sin(angle) };
});

export const SLIME_SPAWNS = [
  { id: 's1', x: 0.43, y: 0.67, homeX: 0.43, homeY: 0.67 },
  { id: 's2', x: 0.71, y: 0.75, homeX: 0.71, homeY: 0.75 },
  { id: 's3', x: 0.34, y: 0.84, homeX: 0.34, homeY: 0.84 }
];

export const TIME_MODES = [
  {
    id: 'morning', label: '清晨', icon: '☀️',
    hazeR: 155, hazeG: 205, hazeB: 240, hazeBase: 0.26,
    tintR: 255, tintG: 245, tintB: 215, tintA: 0.0,
    shadowStretchX: 0.0, shadowAlpha: 0.42,
    nightFactor: 0.0, sunFactor: 1.0, sunsetFactor: 0.0
  },
  {
    id: 'sunset', label: '黄昏', icon: '🌇',
    hazeR: 252, hazeG: 165, hazeB: 110, hazeBase: 0.34,
    tintR: 255, tintG: 132, tintB: 56, tintA: 0.22,
    shadowStretchX: 0.38, shadowAlpha: 0.48,
    nightFactor: 0.08, sunFactor: 0.85, sunsetFactor: 1.0
  },
  {
    id: 'night', label: '星夜', icon: '🌙',
    hazeR: 45, hazeG: 75, hazeB: 145, hazeBase: 0.34,
    tintR: 12, tintG: 22, tintB: 58, tintA: 0.52,
    shadowStretchX: -0.15, shadowAlpha: 0.55,
    nightFactor: 1.0, sunFactor: 0.0, sunsetFactor: 0.0
  }
];

export const SCENES = {
  coast: {
    id: 'coast',
    name: '风吟海岸',
    bgKey: 'bg',
    surfaceDefault: 'grass',
    spawnDefault: { x: 0.49, y: 0.85 },
    spawnFromTown: { x: 0.56, y: 0.60 },
    walkablePoly: [
      { x: 0.02, y: 0.97 }, { x: 0.02, y: 0.57 }, { x: 0.14, y: 0.50 },
      { x: 0.28, y: 0.50 }, { x: 0.42, y: 0.52 }, { x: 0.55, y: 0.51 },
      { x: 0.64, y: 0.54 }, { x: 0.69, y: 0.59 }, { x: 0.84, y: 0.61 },
      { x: 0.97, y: 0.67 }, { x: 0.97, y: 0.97 }
    ],
    dirtPoly: [
      { x: 0.26, y: 0.98 }, { x: 0.36, y: 0.84 }, { x: 0.49, y: 0.72 },
      { x: 0.57, y: 0.61 }, { x: 0.54, y: 0.51 }, { x: 0.60, y: 0.51 },
      { x: 0.67, y: 0.63 }, { x: 0.64, y: 0.76 }, { x: 0.56, y: 0.98 }
    ],
    obstacles: [
      [[-1,-1], [1,-1], [1,1], [-1,1]].map(([x, y]) =>
        ({ x: SIGN_BASE.x + x * 0.02, y: SIGN_BASE.y + y * 0.013 })),
      [{ x: 0.00, y: 0.795 }, { x: 0.388, y: 0.648 }, { x: 0.395, y: 0.688 }, { x: 0.00, y: 0.845 }],
      [{ x: 0.28, y: 0.74 }, { x: 0.36, y: 0.74 }, { x: 0.36, y: 0.79 }, { x: 0.28, y: 0.79 }],
      [{ x: 0.745, y: 0.645 }, { x: 0.835, y: 0.645 }, { x: 0.835, y: 0.705 }, { x: 0.745, y: 0.705 }]
    ],
    shadeZones: [
      [{ x: 0.18, y: 0.91 }, { x: 0.44, y: 0.89 }, { x: 0.62, y: 0.93 }, { x: 0.66, y: 0.99 }, { x: 0.14, y: 0.99 }],
      [{ x: 0.00, y: 0.64 }, { x: 0.18, y: 0.68 }, { x: 0.22, y: 0.86 }, { x: 0.00, y: 0.92 }],
      [{ x: 0.78, y: 0.59 }, { x: 0.99, y: 0.61 }, { x: 0.99, y: 0.74 }, { x: 0.81, y: 0.71 }]
    ],
    waterZones: [
      { x0: 0.57, x1: 0.96, y0: 0.415, y1: 0.485, density: 18 },
      { x0: 0.58, x1: 0.76, y0: 0.485, y1: 0.545, density: 10 }
    ],
    sunbeams: [
      { x: 0.22, w: 0.14, alpha: 0.08 },
      { x: 0.44, w: 0.18, alpha: 0.07 },
      { x: 0.68, w: 0.12, alpha: 0.05 }
    ],
    nightLights: [
      { x: 0.605, y: 0.525, r: 0.045, color: '253,212,118' }
    ],
    pois: {
      lina_meadow:  { id: 'lina_meadow',  label: '药草草甸',     x: 0.24, y: 0.63, tags: ['gather', 'home'] },
      west_flowers: { id: 'west_flowers', label: '西侧风铃草坡', x: 0.16, y: 0.60, tags: ['gather'] },
      road_cross:   { id: 'road_cross',   label: '木路标岔口',   x: 0.54, y: 0.86, tags: ['social', 'walk'] },
      east_arch:    { id: 'east_arch',    label: '观海石拱门',   x: 0.84, y: 0.66, tags: ['view'] },
      town_trail:   { id: 'town_trail',   label: '小镇山道口',   x: 0.57, y: 0.58, tags: ['portal'] }
    },
    portals: [
      {
        id: 'to_town',
        x: 0.58, y: 0.56,
        targetScene: 'town',
        targetSpawn: { x: 0.22, y: 0.88 },
        prompt: '前往风车广场',
        radius: 0.085
      },
      {
        id: 'to_old_pier',
        x: 0.91, y: 0.88,
        targetScene: 'old_pier',
        targetSpawn: { x: 0.12, y: 0.85 },
        prompt: '沿海滩小径前往旧港码头',
        radius: 0.075
      }
    ],
    hotspots: [
      {
        id: 'signpost', name: '木路标', prompt: '查看木路标', x: SIGN_BASE.x, y: SIGN_BASE.y + 0.04, radius: 0.09,
        text: '「风吟海岸 · 岔路口」—— 顺着前方土路可前往风车广场。海岸雾气渐散，草地上有发光的风铃草和调皮的海风史莱姆，受伤时可按 [Q] 喝风铃草药水。'
      },
      {
        id: 'east_arch', name: '观海石拱门', prompt: '眺望观海拱门', x: 0.845, y: 0.635, radius: 0.085,
        text: '海风穿过古老石拱发出清脆鸣响，远海漂浮着一层淡银色海雾，隐约能看见风车港的红瓦屋顶与海角灯塔。'
      }
    ]
  },
  town: {
    id: 'town',
    name: '风车广场',
    actorHeight: [0.205, 0.348],
    bgKey: 'bg_town',
    surfaceDefault: 'stone',
    spawnDefault: { x: 0.22, y: 0.88 },
    spawnFromCoast: { x: 0.22, y: 0.88 },
    walkablePoly: [
      { x: 0.06, y: 0.97 }, { x: 0.14, y: 0.76 }, { x: 0.34, y: 0.67 },
      { x: 0.45, y: 0.62 }, { x: 0.49, y: 0.64 }, { x: 0.50, y: 0.706 },
      { x: 0.65, y: 0.729 }, { x: 0.79, y: 0.729 }, { x: 0.82, y: 0.645 },
      { x: 0.88, y: 0.54 }, { x: 0.96, y: 0.58 }, { x: 0.92, y: 0.75 },
      { x: 0.76, y: 0.89 }, { x: 0.56, y: 0.97 }
    ],
    dirtPoly: [],
    obstacles: [
      wellFootprint,
      [{ x: 0.02, y: 0.75 }, { x: 0.16, y: 0.75 }, { x: 0.16, y: 0.86 }, { x: 0.02, y: 0.86 }],
      [{ x: 0.74, y: 0.88 }, { x: 0.99, y: 0.78 }, { x: 0.99, y: 0.99 }, { x: 0.65, y: 0.99 }]
    ],
    shadeZones: [
      [{ x: 0.05, y: 0.78 }, { x: 0.28, y: 0.74 }, { x: 0.30, y: 0.92 }, { x: 0.05, y: 0.95 }]
    ],
    waterZones: [
      { x0: 0.54, x1: 0.76, y0: 0.435, y1: 0.535, density: 14 }
    ],
    wellSparkle: { x: 0.675, y: 0.738, rx: 0.028, ry: 0.008 },
    sunbeams: [
      { x: 0.28, w: 0.16, alpha: 0.07 },
      { x: 0.58, w: 0.15, alpha: 0.06 }
    ],
    nightLights: [
      { x: 0.045, y: 0.38, r: 0.075, color: '253,212,118' },
      { x: 0.130, y: 0.41, r: 0.065, color: '255,224,140', lantern: true },
      { x: 0.245, y: 0.42, r: 0.085, color: '253,212,118' },
      { x: 0.258, y: 0.58, r: 0.055, color: '255,216,130', lantern: true },
      { x: 0.285, y: 0.59, r: 0.065, color: '253,212,118' },
      { x: 0.355, y: 0.50, r: 0.055, color: '253,212,118' },
      { x: 0.425, y: 0.51, r: 0.050, color: '253,212,118' },
      { x: 0.455, y: 0.52, r: 0.045, color: '253,212,118' },
      { x: 0.545, y: 0.55, r: 0.040, color: '253,212,118' },
      { x: 0.840, y: 0.37, r: 0.045, color: '253,212,118' },
      { x: 0.836, y: 0.46, r: 0.040, color: '253,212,118' }
    ],
    pois: {
      market_stall:   { id: 'market_stall',   label: '商会杂货摊',   x: 0.22, y: 0.79, tags: ['trade', 'home'] },
      rain_shelter:   { id: 'rain_shelter',   label: '集市雨棚屋檐', x: 0.24, y: 0.75, tags: ['shelter', 'social'] },
      plaza_center:   { id: 'plaza_center',   label: '石板广场中央', x: 0.44, y: 0.78, tags: ['social', 'walk'] },
      well_side:      { id: 'well_side',      label: '许愿石井旁',   x: 0.55, y: 0.82, tags: ['rest', 'social'] },
      windmill_steps: { id: 'windmill_steps', label: '风车观景阶梯', x: 0.84, y: 0.64, tags: ['view'] }
    },
    portals: [
      {
        id: 'to_coast',
        x: 0.14, y: 0.92,
        targetScene: 'coast',
        targetSpawn: { x: 0.56, y: 0.60 },
        prompt: '前往风吟海岸',
        radius: 0.09
      },
      {
        id: 'to_inn_street',
        x: 0.40, y: 0.68,
        targetScene: 'inn_street',
        targetSpawn: { x: 0.50, y: 0.91 },
        prompt: '前往旅馆与铁匠街',
        radius: 0.075
      },
      {
        id: 'to_old_pier',
        x: 0.91, y: 0.63,
        targetScene: 'old_pier',
        targetSpawn: { x: 0.12, y: 0.85 },
        prompt: '前往旧港码头',
        radius: 0.075
      },
      {
        id: 'to_windmill_hill',
        x: 0.46, y: 0.65,
        targetScene: 'windmill_hill',
        targetSpawn: { x: 0.50, y: 0.91 },
        prompt: '前往风车高地',
        radius: 0.075
      }
    ],
    hotspots: [
      {
        id: 'town_well', name: '许愿石井', prompt: '饮用甘甜井水（恢复满状态）', x: 0.67, y: 0.86, radius: 0.10, healWell: true,
        text: '清凉甘甜的泉水顺着喉咙滑下，旅途的疲惫一扫而空！你的生命值与耐力已完全恢复。'
      },
      {
        id: 'windmill_view', name: '风车观景台', prompt: '仰望海风大风车', x: 0.86, y: 0.60, radius: 0.09,
        text: '巨大的白帆风车在海风中缓缓旋转，驱动着小镇的磨坊与灯塔。从这里可以一眼望见整片风吟海岸的蔚蓝海湾。'
      },
      {
        id: 'market_stall', buildingId: 'horn_shop', name: '集市杂货摊', prompt: '查看杂货摊', x: 0.18, y: 0.84, radius: 0.08,
        text: '摊位上摆满了新鲜采摘的柑橘、风铃草干花与航海地图，散发着淡淡的草木香气。'
      }
    ]
  }
};

Object.assign(SCENES, GREYBOX_SCENES, INTERIOR_SCENES);

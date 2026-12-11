export const GREYBOX_SCENES = {
  inn_street: {
    id: 'inn_street',
    name: '旅馆与铁匠街',
    bgKey: 'bg_inn_street',
    surfaceDefault: 'stone',
    minimapColor: '#b9a27d',
    spawnDefault: { x: 0.5, y: 0.91 },
    walkablePoly: [
      { x: 0.03, y: 0.98 }, { x: 0.03, y: 0.79 }, { x: 0.15, y: 0.69 },
      { x: 0.28, y: 0.62 }, { x: 0.44, y: 0.63 }, { x: 0.55, y: 0.68 },
      { x: 0.72, y: 0.63 }, { x: 0.88, y: 0.69 }, { x: 0.97, y: 0.80 },
      { x: 0.97, y: 0.98 }
    ],
    dirtPoly: [
      { x: 0.03, y: 0.84 }, { x: 0.22, y: 0.73 }, { x: 0.45, y: 0.72 },
      { x: 0.58, y: 0.77 }, { x: 0.78, y: 0.72 }, { x: 0.97, y: 0.84 },
      { x: 0.97, y: 0.91 }, { x: 0.77, y: 0.82 }, { x: 0.58, y: 0.87 },
      { x: 0.43, y: 0.82 }, { x: 0.21, y: 0.82 }, { x: 0.03, y: 0.93 }
    ],
    obstacles: [
      [{ x: 0.52, y: 0.77 }, { x: 0.60, y: 0.77 }, { x: 0.60, y: 0.84 }, { x: 0.52, y: 0.84 }],
      [{ x: 0.36, y: 0.66 }, { x: 0.40, y: 0.66 }, { x: 0.40, y: 0.71 }, { x: 0.36, y: 0.71 }]
    ],
    shadeZones: [
      [{ x: 0.12, y: 0.70 }, { x: 0.31, y: 0.65 }, { x: 0.36, y: 0.73 }, { x: 0.15, y: 0.80 }],
      [{ x: 0.70, y: 0.68 }, { x: 0.91, y: 0.73 }, { x: 0.94, y: 0.82 }, { x: 0.73, y: 0.78 }]
    ],
    waterZones: [],
    sunbeams: [
      { x: 0.24, w: 0.14, alpha: 0.06 },
      { x: 0.68, w: 0.16, alpha: 0.05 }
    ],
    nightLights: [
      { x: 0.25, y: 0.76, r: 0.055, color: '255,210,130', lantern: true },
      { x: 0.70, y: 0.77, r: 0.052, color: '255,190,118', lantern: true },
      { x: 0.48, y: 0.74, r: 0.04, color: '255,220,150' }
    ],
    pois: {
      inn_front: { id: 'inn_front', label: '海风旅馆门前', x: 0.22, y: 0.67, tags: ['rest', 'trade', 'social'] },
      tavern_common: { id: 'tavern_common', label: '酒馆外摆区', x: 0.47, y: 0.78, tags: ['food', 'social'] },
      blacksmith_front: { id: 'blacksmith_front', label: '铁匠铺门前', x: 0.70, y: 0.78, tags: ['craft', 'repair'] },
      carpenter_workbench: { id: 'carpenter_workbench', label: '木工坊门前', x: 0.82, y: 0.85, tags: ['craft', 'work'] },
      residential_lane: { id: 'residential_lane', label: '居民小巷', x: 0.15, y: 0.86, tags: ['home', 'social'] }
    },
    portals: [
      {
        id: 'to_town', x: 0.50, y: 0.96, targetScene: 'town',
        targetSpawn: { x: 0.50, y: 0.93 }, prompt: '返回风车广场', radius: 0.075
      },
      {
        id: 'enter_inn',
        kind: 'door',
        buildingId: 'seabreeze_inn',
        x: 0.22,
        y: 0.67,
        targetScene: 'inn_interior',
        targetSpawn: { x: 0.50, y: 0.84 },
        prompt: '进入海风旅馆',
        radius: 0.075
      },
      {
        id: 'to_windmill_hill', x: 0.92, y: 0.76, targetScene: 'windmill_hill',
        targetSpawn: { x: 0.14, y: 0.88 }, prompt: '前往风车高地', radius: 0.075
      },
      {
        id: 'enter_blacksmith',
        kind: 'door',
        buildingId: 'blacksmith_shop',
        x: 0.80,
        y: 0.78,
        targetScene: 'blacksmith_interior',
        targetSpawn: { x: 0.50, y: 0.86 },
        prompt: '进入铁匠铺',
        radius: 0.075
      }
    ],
    hotspots: [
      {
        id: 'inn_notice', name: '旅馆木招牌', prompt: '查看旅馆招牌',
        x: 0.29, y: 0.73, radius: 0.07,
        text: '海风旅馆的木招牌被海盐和风雨磨得发白。门边挂着今日菜单：烤鱼、柑橘面包和热草药茶。'
      },
      {
        id: 'forge_sign', name: '铁匠铺告示', prompt: '查看铁匠铺告示',
        x: 0.70, y: 0.73, radius: 0.07,
        text: '铁匠铺今天照常开门。告示写着：旧港补给未到，铁锭库存有限，工具维修优先。'
      }
    ]
  },

  old_pier: {
    id: 'old_pier',
    name: '旧港码头',
    bgKey: 'bg_old_pier',
    surfaceDefault: 'wood',
    minimapColor: '#b58a61',
    spawnDefault: { x: 0.50, y: 0.91 },
    walkablePoly: [
      { x: 0.03, y: 0.98 }, { x: 0.03, y: 0.78 }, { x: 0.14, y: 0.71 },
      { x: 0.30, y: 0.68 }, { x: 0.45, y: 0.71 }, { x: 0.55, y: 0.64 },
      { x: 0.68, y: 0.59 }, { x: 0.84, y: 0.58 }, { x: 0.97, y: 0.64 },
      { x: 0.97, y: 0.98 }
    ],
    dirtPoly: [
      { x: 0.03, y: 0.82 }, { x: 0.25, y: 0.76 }, { x: 0.47, y: 0.79 },
      { x: 0.60, y: 0.72 }, { x: 0.82, y: 0.67 }, { x: 0.97, y: 0.72 },
      { x: 0.97, y: 0.80 }, { x: 0.80, y: 0.76 }, { x: 0.61, y: 0.82 },
      { x: 0.47, y: 0.87 }, { x: 0.24, y: 0.84 }, { x: 0.03, y: 0.91 }
    ],
    obstacles: [
      [{ x: 0.08, y: 0.58 }, { x: 0.19, y: 0.58 }, { x: 0.19, y: 0.68 }, { x: 0.08, y: 0.68 }],
      [{ x: 0.22, y: 0.58 }, { x: 0.34, y: 0.58 }, { x: 0.34, y: 0.67 }, { x: 0.22, y: 0.67 }],
      [{ x: 0.48, y: 0.55 }, { x: 0.62, y: 0.55 }, { x: 0.62, y: 0.64 }, { x: 0.48, y: 0.64 }],
      [{ x: 0.84, y: 0.47 }, { x: 0.93, y: 0.47 }, { x: 0.93, y: 0.58 }, { x: 0.84, y: 0.58 }]
    ],
    shadeZones: [
      [{ x: 0.07, y: 0.67 }, { x: 0.20, y: 0.67 }, { x: 0.24, y: 0.76 }, { x: 0.08, y: 0.78 }],
      [{ x: 0.48, y: 0.65 }, { x: 0.63, y: 0.65 }, { x: 0.68, y: 0.74 }, { x: 0.52, y: 0.77 }]
    ],
    waterZones: [
      { x0: 0.42, x1: 0.96, y0: 0.36, y1: 0.52, density: 22 },
      { x0: 0.70, x1: 0.96, y0: 0.52, y1: 0.58, density: 10 }
    ],
    sunbeams: [
      { x: 0.35, w: 0.18, alpha: 0.06 },
      { x: 0.74, w: 0.16, alpha: 0.07 }
    ],
    nightLights: [
      { x: 0.14, y: 0.74, r: 0.05, color: '255,215,142', lantern: true },
      { x: 0.57, y: 0.76, r: 0.055, color: '255,205,128', lantern: true },
      { x: 0.88, y: 0.66, r: 0.07, color: '255,218,148' }
    ],
    pois: {
      fisher_hut: { id: 'fisher_hut', label: '渔夫小屋', x: 0.15, y: 0.77, tags: ['home', 'rest'] },
      fish_market: { id: 'fish_market', label: '旧港鱼市', x: 0.30, y: 0.78, tags: ['trade', 'food'] },
      pier_gate: { id: 'pier_gate', label: '旧港栈桥入口', x: 0.52, y: 0.78, tags: ['work', 'walk'] },
      warehouse_door: { id: 'warehouse_door', label: '港口仓库', x: 0.62, y: 0.82, tags: ['store', 'trade'] },
      fishing_spot_west: { id: 'fishing_spot_west', label: '西侧钓鱼点', x: 0.77, y: 0.78, tags: ['gather', 'fish'] },
      lighthouse_base: { id: 'lighthouse_base', label: '海角灯塔', x: 0.88, y: 0.67, tags: ['view', 'weather'] }
    },
    portals: [
      {
        id: 'to_town', x: 0.10, y: 0.85, targetScene: 'town',
        targetSpawn: { x: 0.90, y: 0.76 }, prompt: '返回风车广场', radius: 0.075
      },
      {
        id: 'to_coast', x: 0.93, y: 0.86, targetScene: 'coast',
        targetSpawn: { x: 0.89, y: 0.88 }, prompt: '沿海滩小径前往风吟海岸', radius: 0.075
      },
      {
        id: 'enter_fish_market',
        kind: 'door',
        buildingId: 'fish_market',
        x: 0.34,
        y: 0.80,
        targetScene: 'fish_market_interior',
        targetSpawn: { x: 0.50, y: 0.86 },
        prompt: '进入旧港鱼市',
        radius: 0.075
      }
    ],
    hotspots: [
      {
        id: 'fish_market_board', name: '鱼市木牌', prompt: '查看今日鱼市',
        x: 0.30, y: 0.73, radius: 0.07,
        text: '鱼市木牌上写着：鲜鱼按当天海况定价。海雾未散，近海渔获不稳定，今天的鱼比平时少一些。'
      },
      {
        id: 'lighthouse_log', name: '灯塔航海日志', prompt: '翻阅航海日志',
        x: 0.88, y: 0.63, radius: 0.07,
        text: '航海日志记录着外海银白雾墙的位置。最近几艘商船都选择在旧港避风，补给到港的日期因此一再推迟。'
      }
    ]
  },

  windmill_hill: {
    id: 'windmill_hill',
    name: '风车高地',
    bgKey: 'bg_windmill_hill',
    surfaceDefault: 'grass',
    minimapColor: '#6f9b57',
    spawnDefault: { x: 0.50, y: 0.91 },
    walkablePoly: [
      { x: 0.03, y: 0.98 }, { x: 0.03, y: 0.82 }, { x: 0.12, y: 0.72 },
      { x: 0.28, y: 0.65 }, { x: 0.45, y: 0.62 }, { x: 0.60, y: 0.65 },
      { x: 0.78, y: 0.60 }, { x: 0.94, y: 0.66 }, { x: 0.97, y: 0.82 },
      { x: 0.97, y: 0.98 }
    ],
    dirtPoly: [
      { x: 0.03, y: 0.85 }, { x: 0.22, y: 0.78 }, { x: 0.40, y: 0.74 },
      { x: 0.58, y: 0.78 }, { x: 0.77, y: 0.72 }, { x: 0.97, y: 0.79 },
      { x: 0.97, y: 0.87 }, { x: 0.76, y: 0.81 }, { x: 0.58, y: 0.87 },
      { x: 0.40, y: 0.82 }, { x: 0.22, y: 0.87 }, { x: 0.03, y: 0.94 }
    ],
    obstacles: [
      [{ x: 0.12, y: 0.55 }, { x: 0.29, y: 0.55 }, { x: 0.29, y: 0.65 }, { x: 0.12, y: 0.65 }],
      [{ x: 0.60, y: 0.42 }, { x: 0.78, y: 0.42 }, { x: 0.78, y: 0.60 }, { x: 0.60, y: 0.60 }],
      [{ x: 0.83, y: 0.58 }, { x: 0.94, y: 0.58 }, { x: 0.94, y: 0.68 }, { x: 0.83, y: 0.68 }]
    ],
    shadeZones: [
      [{ x: 0.10, y: 0.65 }, { x: 0.31, y: 0.65 }, { x: 0.34, y: 0.74 }, { x: 0.12, y: 0.77 }],
      [{ x: 0.82, y: 0.67 }, { x: 0.96, y: 0.67 }, { x: 0.97, y: 0.79 }, { x: 0.85, y: 0.80 }]
    ],
    waterZones: [
      { x0: 0.14, x1: 0.27, y0: 0.72, y1: 0.76, density: 5 }
    ],
    sunbeams: [
      { x: 0.20, w: 0.16, alpha: 0.08 },
      { x: 0.48, w: 0.20, alpha: 0.09 },
      { x: 0.78, w: 0.14, alpha: 0.07 }
    ],
    nightLights: [
      { x: 0.22, y: 0.77, r: 0.045, color: '190,230,160' },
      { x: 0.72, y: 0.78, r: 0.06, color: '255,215,132', lantern: true },
      { x: 0.88, y: 0.83, r: 0.045, color: '190,230,160' }
    ],
    pois: {
      herb_greenhouse: { id: 'herb_greenhouse', label: '草药温室', x: 0.22, y: 0.76, tags: ['gather', 'grow', 'work'] },
      wheat_field: { id: 'wheat_field', label: '金色麦田', x: 0.40, y: 0.78, tags: ['gather', 'farm'] },
      starlookout: { id: 'starlookout', label: '星海观景台', x: 0.50, y: 0.67, tags: ['view', 'social'] },
      windmill_yard: { id: 'windmill_yard', label: '风车磨坊庭院', x: 0.69, y: 0.77, tags: ['work', 'social'] },
      mill_workbench: { id: 'mill_workbench', label: '磨坊工作台', x: 0.75, y: 0.72, tags: ['craft', 'process'] },
      sheep_pasture: { id: 'sheep_pasture', label: '牧羊坡地', x: 0.88, y: 0.83, tags: ['animals', 'gather'] }
    },
    portals: [
      {
        id: 'to_town', x: 0.50, y: 0.96, targetScene: 'town',
        targetSpawn: { x: 0.56, y: 0.68 }, prompt: '沿台阶返回风车广场', radius: 0.075
      },
      {
        id: 'to_inn_street', x: 0.10, y: 0.76, targetScene: 'inn_street',
        targetSpawn: { x: 0.90, y: 0.76 }, prompt: '沿后山小路前往旅馆街', radius: 0.075
      },
      {
        id: 'enter_windmill_mill',
        kind: 'door',
        buildingId: 'windmill_mill',
        x: 0.72,
        y: 0.80,
        targetScene: 'windmill_mill_interior',
        targetSpawn: { x: 0.50, y: 0.86 },
        prompt: '进入风车磨坊',
        radius: 0.075
      },
      {
        id: 'enter_herb_greenhouse',
        kind: 'door',
        buildingId: 'herb_greenhouse',
        x: 0.28,
        y: 0.82,
        targetScene: 'herb_greenhouse_interior',
        targetSpawn: { x: 0.50, y: 0.86 },
        prompt: '进入草药温室',
        radius: 0.075
      }
    ],
    hotspots: [
      {
        id: 'windmill_mechanism', name: '老风车机械', prompt: '观察风车机械',
        x: 0.69, y: 0.72, radius: 0.08,
        text: '这座风车已经运转了八十多年。齿轮和木轴经过多次修补，仍能把海风转化成磨坊的动力。'
      },
      {
        id: 'greenhouse_notes', name: '温室种植记录', prompt: '查看种植记录',
        x: 0.22, y: 0.71, radius: 0.07,
        text: '温室记录着风铃草的育苗和采收周期。这里的植株不受海岸骤雨直接影响，是小镇稳定的草药来源。'
      }
    ]
  }
};

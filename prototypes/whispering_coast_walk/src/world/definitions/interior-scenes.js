export const INTERIOR_SCENES = {
  inn_interior: {
    id: 'inn_interior',
    name: '海风旅馆',
    type: 'interior',
    buildingId: 'seabreeze_inn',
    exteriorSceneId: 'inn_street',
    bgKey: 'bg_inn_interior',
    surfaceDefault: 'wood',
    minimapColor: '#9a7658',
    spawnDefault: { x: 0.50, y: 0.84 },
    walkablePoly: [
      { x: 0.10, y: 0.95 }, { x: 0.10, y: 0.45 }, { x: 0.18, y: 0.40 },
      { x: 0.82, y: 0.40 }, { x: 0.90, y: 0.45 }, { x: 0.90, y: 0.95 }
    ],
    dirtPoly: [],
    obstacles: [
      [
        { x: 0.12, y: 0.52 }, { x: 0.37, y: 0.52 },
        { x: 0.37, y: 0.65 }, { x: 0.12, y: 0.65 }
      ],
      [
        { x: 0.66, y: 0.45 }, { x: 0.88, y: 0.45 },
        { x: 0.88, y: 0.69 }, { x: 0.66, y: 0.69 }
      ]
    ],
    shadeZones: [],
    waterZones: [],
    sunbeams: [],
    nightLights: [
      { x: 0.18, y: 0.47, r: 0.055, color: '255,190,116', lantern: true },
      { x: 0.82, y: 0.47, r: 0.055, color: '255,190,116', lantern: true },
      { x: 0.50, y: 0.39, r: 0.045, color: '255,213,145' }
    ],
    pois: {
      inn_counter: { id: 'inn_counter', label: '旅馆登记柜台', x: 0.25, y: 0.70, tags: ['trade', 'social', 'service'] },
      guest_room_bed: { id: 'guest_room_bed', label: '客房床铺', x: 0.77, y: 0.74, tags: ['rest', 'home'] },
      inn_guestbook: { id: 'inn_guestbook', label: '旅人留言簿', x: 0.50, y: 0.46, tags: ['lore', 'social'] }
    },
    portals: [
      {
        id: 'exit_inn',
        kind: 'exit',
        x: 0.50,
        y: 0.94,
        targetScene: 'inn_street',
        targetSpawn: { x: 0.22, y: 0.78 },
        prompt: '离开海风旅馆',
        radius: 0.075
      }
    ],
    hotspots: [
      {
        id: 'inn_counter',
        workstationId: 'front_desk',
        name: '旅馆登记柜台',
        prompt: '查看旅馆登记簿',
        x: 0.25,
        y: 0.70,
        radius: 0.09,
        text: '柜台后的铜铃擦拭得很亮。登记簿上写着最近几位避雾旅客的名字，旁边还夹着一张手写菜单：柑橘面包、香草浓汤和今日烤鱼。老板娘玛拉暂时外出采购，柜台留着一张写有营业时间的便笺。'
      },
      {
        id: 'inn_bed',
        name: '客房床铺',
        prompt: '在客房休息',
        x: 0.77,
        y: 0.74,
        radius: 0.10,
        rest: true,
        text: '柔软的羽绒被带着阳光晒过的气息。你在床边坐下，听着窗外的海风休息了一会儿，旅途的疲惫逐渐消散。'
      },
      {
        id: 'inn_guestbook',
        name: '旅人留言簿',
        prompt: '翻阅旅人留言簿',
        x: 0.50,
        y: 0.46,
        radius: 0.075,
        text: '留言簿里有一页被海水浸皱了。有人写道：“雾墙出现以前，灯塔的光每晚都能照到外海的白帆。最近几天，光好像被什么东西吞掉了。”页脚还有一行新添的字迹：“旧港的老船长知道得更多。”'
      }
    ]
  },
  blacksmith_interior: {
    id: 'blacksmith_interior',
    name: '铁匠铺',
    type: 'interior',
    buildingId: 'blacksmith_shop',
    exteriorSceneId: 'inn_street',
    bgKey: 'bg_blacksmith_interior',
    surfaceDefault: 'stone',
    minimapColor: '#81786d',
    spawnDefault: { x: 0.50, y: 0.86 },
    walkablePoly: [
      { x: 0.10, y: 0.95 }, { x: 0.10, y: 0.45 }, { x: 0.18, y: 0.40 },
      { x: 0.82, y: 0.40 }, { x: 0.90, y: 0.45 }, { x: 0.90, y: 0.95 }
    ],
    dirtPoly: [],
    obstacles: [
      [
        { x: 0.12, y: 0.50 }, { x: 0.34, y: 0.50 },
        { x: 0.34, y: 0.64 }, { x: 0.12, y: 0.64 }
      ],
      [
        { x: 0.68, y: 0.46 }, { x: 0.88, y: 0.46 },
        { x: 0.88, y: 0.64 }, { x: 0.68, y: 0.64 }
      ]
    ],
    shadeZones: [],
    waterZones: [],
    sunbeams: [],
    nightLights: [
      { x: 0.23, y: 0.55, r: 0.075, color: '255,112,48', lantern: true },
      { x: 0.50, y: 0.48, r: 0.045, color: '255,180,92' },
      { x: 0.78, y: 0.55, r: 0.05, color: '255,190,118', lantern: true }
    ],
    pois: {
      forge_hearth: { id: 'forge_hearth', label: '锻炉', x: 0.23, y: 0.72, tags: ['craft', 'metalwork'] },
      blacksmith_anvil: { id: 'blacksmith_anvil', label: '铁砧', x: 0.50, y: 0.75, tags: ['craft', 'metalwork'] },
      tool_bench: { id: 'tool_bench', label: '维修工作台', x: 0.77, y: 0.75, tags: ['repair', 'craft'] }
    },
    portals: [
      {
        id: 'exit_blacksmith',
        kind: 'exit',
        x: 0.50,
        y: 0.94,
        targetScene: 'inn_street',
        targetSpawn: { x: 0.80, y: 0.82 },
        prompt: '离开铁匠铺',
        radius: 0.075
      }
    ],
    hotspots: [
      {
        id: 'forge_hearth',
        workstationId: 'forge',
        name: '锻炉',
        prompt: '检查锻炉',
        x: 0.23,
        y: 0.72,
        radius: 0.09
      },
      {
        id: 'blacksmith_anvil',
        workstationId: 'anvil',
        name: '铁砧',
        prompt: '检查铁砧',
        x: 0.50,
        y: 0.75,
        radius: 0.09
      },
      {
        id: 'blacksmith_bench',
        workstationId: 'tool_bench',
        name: '维修工作台',
        prompt: '检查维修工作台',
        x: 0.77,
        y: 0.75,
        radius: 0.09
      }
    ]
  },
  fish_market_interior: {
    id: 'fish_market_interior',
    name: '旧港鱼市',
    type: 'interior',
    buildingId: 'fish_market',
    exteriorSceneId: 'old_pier',
    bgKey: 'bg_fish_market_interior',
    surfaceDefault: 'wood',
    minimapColor: '#6d9ba0',
    spawnDefault: { x: 0.50, y: 0.86 },
    walkablePoly: [
      { x: 0.10, y: 0.95 }, { x: 0.10, y: 0.45 }, { x: 0.18, y: 0.40 },
      { x: 0.82, y: 0.40 }, { x: 0.90, y: 0.45 }, { x: 0.90, y: 0.95 }
    ],
    dirtPoly: [],
    obstacles: [
      [
        { x: 0.12, y: 0.50 }, { x: 0.34, y: 0.50 },
        { x: 0.34, y: 0.64 }, { x: 0.12, y: 0.64 }
      ],
      [
        { x: 0.68, y: 0.46 }, { x: 0.88, y: 0.46 },
        { x: 0.88, y: 0.64 }, { x: 0.68, y: 0.64 }
      ]
    ],
    shadeZones: [],
    waterZones: [],
    sunbeams: [],
    nightLights: [
      { x: 0.23, y: 0.54, r: 0.055, color: '125,205,220', lantern: true },
      { x: 0.77, y: 0.54, r: 0.055, color: '255,205,130', lantern: true }
    ],
    pois: {
      fish_counter: { id: 'fish_counter', label: '鱼市柜台', x: 0.23, y: 0.72, tags: ['trade', 'food'] },
      sorting_table: { id: 'sorting_table', label: '渔获分拣台', x: 0.50, y: 0.75, tags: ['work', 'process'] },
      ice_storage: { id: 'ice_storage', label: '冰鲜储藏柜', x: 0.77, y: 0.75, tags: ['store', 'preserve'] }
    },
    portals: [
      {
        id: 'exit_fish_market',
        kind: 'exit',
        x: 0.50,
        y: 0.94,
        targetScene: 'old_pier',
        targetSpawn: { x: 0.36, y: 0.86 },
        prompt: '离开旧港鱼市',
        radius: 0.075
      }
    ],
    hotspots: [
      { id: 'fish_counter', workstationId: 'fish_counter', name: '鱼市柜台', prompt: '查看鱼市柜台', x: 0.23, y: 0.72, radius: 0.09 },
      { id: 'sorting_table', workstationId: 'sorting_table', name: '渔获分拣台', prompt: '检查渔获分拣台', x: 0.50, y: 0.75, radius: 0.09 },
      { id: 'ice_storage', workstationId: 'ice_storage', name: '冰鲜储藏柜', prompt: '检查冰鲜储藏柜', x: 0.77, y: 0.75, radius: 0.09 }
    ]
  },
  windmill_mill_interior: {
    id: 'windmill_mill_interior',
    name: '风车磨坊内部',
    type: 'interior',
    buildingId: 'windmill_mill',
    exteriorSceneId: 'windmill_hill',
    bgKey: 'bg_windmill_mill_interior',
    surfaceDefault: 'wood',
    minimapColor: '#a68a60',
    spawnDefault: { x: 0.50, y: 0.86 },
    walkablePoly: [
      { x: 0.10, y: 0.95 }, { x: 0.10, y: 0.45 }, { x: 0.18, y: 0.40 },
      { x: 0.82, y: 0.40 }, { x: 0.90, y: 0.45 }, { x: 0.90, y: 0.95 }
    ],
    dirtPoly: [],
    obstacles: [
      [
        { x: 0.12, y: 0.50 }, { x: 0.34, y: 0.50 },
        { x: 0.34, y: 0.64 }, { x: 0.12, y: 0.64 }
      ],
      [
        { x: 0.68, y: 0.46 }, { x: 0.88, y: 0.46 },
        { x: 0.88, y: 0.64 }, { x: 0.68, y: 0.64 }
      ]
    ],
    shadeZones: [],
    waterZones: [],
    sunbeams: [],
    nightLights: [
      { x: 0.23, y: 0.54, r: 0.05, color: '255,210,135', lantern: true },
      { x: 0.77, y: 0.54, r: 0.05, color: '255,210,135', lantern: true }
    ],
    pois: {
      grain_hopper: { id: 'grain_hopper', label: '谷物料斗', x: 0.23, y: 0.72, tags: ['store', 'process'] },
      millstone: { id: 'millstone', label: '石磨', x: 0.50, y: 0.75, tags: ['work', 'process'] },
      flour_station: { id: 'flour_station', label: '面粉装袋台', x: 0.77, y: 0.75, tags: ['store', 'work'] }
    },
    portals: [
      {
        id: 'exit_windmill_mill',
        kind: 'exit',
        x: 0.50,
        y: 0.94,
        targetScene: 'windmill_hill',
        targetSpawn: { x: 0.72, y: 0.86 },
        prompt: '离开风车磨坊',
        radius: 0.075
      }
    ],
    hotspots: [
      { id: 'grain_hopper', workstationId: 'grain_hopper', name: '谷物料斗', prompt: '检查谷物料斗', x: 0.23, y: 0.72, radius: 0.09 },
      { id: 'millstone', workstationId: 'millstone', name: '石磨', prompt: '检查石磨', x: 0.50, y: 0.75, radius: 0.09 },
      { id: 'flour_station', workstationId: 'flour_station', name: '面粉装袋台', prompt: '检查面粉装袋台', x: 0.77, y: 0.75, radius: 0.09 }
    ]
  },
  herb_greenhouse_interior: {
    id: 'herb_greenhouse_interior',
    name: '草药温室',
    type: 'interior',
    buildingId: 'herb_greenhouse',
    exteriorSceneId: 'windmill_hill',
    bgKey: 'bg_herb_greenhouse_interior',
    surfaceDefault: 'dirt',
    minimapColor: '#83a66b',
    spawnDefault: { x: 0.50, y: 0.86 },
    walkablePoly: [
      { x: 0.10, y: 0.95 }, { x: 0.10, y: 0.45 }, { x: 0.18, y: 0.40 },
      { x: 0.82, y: 0.40 }, { x: 0.90, y: 0.45 }, { x: 0.90, y: 0.95 }
    ],
    dirtPoly: [],
    obstacles: [
      [
        { x: 0.12, y: 0.50 }, { x: 0.34, y: 0.50 },
        { x: 0.34, y: 0.64 }, { x: 0.12, y: 0.64 }
      ],
      [
        { x: 0.68, y: 0.46 }, { x: 0.88, y: 0.46 },
        { x: 0.88, y: 0.64 }, { x: 0.68, y: 0.64 }
      ]
    ],
    shadeZones: [],
    waterZones: [],
    sunbeams: [
      { x: 0.22, w: 0.18, alpha: 0.08 },
      { x: 0.50, w: 0.18, alpha: 0.07 },
      { x: 0.78, w: 0.16, alpha: 0.06 }
    ],
    nightLights: [
      { x: 0.22, y: 0.54, r: 0.045, color: '190,230,160' },
      { x: 0.78, y: 0.54, r: 0.045, color: '190,230,160' }
    ],
    pois: {
      seed_bench: { id: 'seed_bench', label: '育苗台', x: 0.23, y: 0.72, tags: ['grow', 'seed'] },
      potting_table: { id: 'potting_table', label: '分盆工作台', x: 0.50, y: 0.75, tags: ['work', 'grow'] },
      herb_beds: { id: 'herb_beds', label: '草药种植床', x: 0.77, y: 0.75, tags: ['grow', 'gather'] }
    },
    portals: [
      {
        id: 'exit_herb_greenhouse',
        kind: 'exit',
        x: 0.50,
        y: 0.94,
        targetScene: 'windmill_hill',
        targetSpawn: { x: 0.30, y: 0.86 },
        prompt: '离开草药温室',
        radius: 0.075
      }
    ],
    hotspots: [
      { id: 'seed_bench', workstationId: 'seed_bench', name: '育苗台', prompt: '检查育苗台', x: 0.23, y: 0.72, radius: 0.09 },
      { id: 'potting_table', workstationId: 'potting_table', name: '分盆工作台', prompt: '检查分盆工作台', x: 0.50, y: 0.75, radius: 0.09 },
      { id: 'herb_beds', workstationId: 'herb_beds', name: '草药种植床', prompt: '查看草药种植床', x: 0.77, y: 0.75, radius: 0.09 }
    ]
  }
};

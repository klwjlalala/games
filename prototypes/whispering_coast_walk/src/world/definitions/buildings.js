export const BUILDINGS = {
  seabreeze_inn: {
    id: 'seabreeze_inn',
    name: '海风旅馆',
    type: 'inn',
    exteriorSceneId: 'inn_street',
    entrancePortalId: 'enter_inn',
    exteriorPoiId: 'inn_front',
    interiorSceneId: 'inn_interior',
    storageWorkstationId: 'front_desk',
    operator: { residentId: 'mara', name: '玛拉' },
    opening: {
      openModes: ['morning', 'sunset', 'night'],
      closedMessage: '海风旅馆暂时停止接待。'
    },
    services: [
      { id: 'rest', status: 'available' },
      { id: 'food', status: 'available' }
    ],
    workstations: [
      {
        id: 'front_desk',
        hotspotId: 'inn_counter',
        name: '旅馆登记柜台',
        status: 'inspectable',
        description: '登记簿记录着近期旅客和客房安排。老板娘玛拉负责接待、住宿登记与餐食安排；她会去鱼市和磨坊采购，再把鲜鱼和面粉带回柜台做热餐。'
      }
    ]
  },
  blacksmith_shop: {
    id: 'blacksmith_shop',
    name: '铁匠铺',
    type: 'workshop',
    exteriorSceneId: 'inn_street',
    entrancePortalId: 'enter_blacksmith',
    exteriorPoiId: 'blacksmith_front',
    interiorSceneId: 'blacksmith_interior',
    storageWorkstationId: 'tool_bench',
    operator: { residentId: 'garrick', name: '加里克' },
    opening: {
      openModes: ['morning', 'sunset'],
      closedMessage: '铁匠铺已经打烊。炉火熄了，明天清晨再来吧。'
    },
    services: [
      { id: 'repair', status: 'planned' },
      { id: 'metalworking', status: 'available' }
    ],
    workstations: [
      {
        id: 'forge',
        hotspotId: 'forge_hearth',
        name: '锻炉',
        status: 'inspectable',
        description: '锻炉里留着暗红色的余烬。加里克把铁矿石和木料运回铁匠铺，再到铁砧打制维修工具。'
      },
      {
        id: 'anvil',
        hotspotId: 'blacksmith_anvil',
        name: '铁砧',
        status: 'inspectable',
        description: '加里克在铁砧消耗一份铁矿石和一份木料，耗时四十个游戏分钟打制一套维修工具。'
      },
      {
        id: 'tool_bench',
        hotspotId: 'blacksmith_bench',
        name: '维修工作台',
        status: 'inspectable',
        description: '工作台可捐入原料和购买成品。磨坊缺少备用维修工具时，奥林会到这里采购，并亲自带回磨坊。'
      }
    ]
  },
  fish_market: {
    id: 'fish_market',
    name: '旧港鱼市',
    type: 'market',
    exteriorSceneId: 'old_pier',
    entrancePortalId: 'enter_fish_market',
    exteriorPoiId: 'fish_market',
    interiorSceneId: 'fish_market_interior',
    storageWorkstationId: 'ice_storage',
    operator: { residentId: 'finn', name: '芬恩' },
    opening: {
      openModes: ['morning', 'sunset'],
      closedMessage: '鱼市已经收摊。新鲜渔获要等明天清晨才会送来。'
    },
    services: [
      { id: 'trade', status: 'available' },
      { id: 'cold_storage', status: 'planned' }
    ],
    workstations: [
      {
        id: 'fish_counter',
        hotspotId: 'fish_counter',
        name: '鱼市柜台',
        status: 'inspectable',
        description: '柜台上挂着今日渔获牌。芬恩把捕到的鱼送到鱼市，玛拉会在营业时到柜台采购旅馆需要的鲜鱼。'
      },
      {
        id: 'sorting_table',
        hotspotId: 'sorting_table',
        name: '渔获分拣台',
        status: 'inspectable',
        description: '分拣台按鱼种、鲜度和重量整理渔获。后续这里会连接渔获质量、保存时间和加工配方。'
      },
      {
        id: 'ice_storage',
        hotspotId: 'ice_storage',
        name: '冰鲜储藏柜',
        status: 'inspectable',
        description: '厚木柜里铺着碎冰和海盐。芬恩把捕到的鲜鱼送到这里入库。'
      }
    ]
  },
  windmill_mill: {
    id: 'windmill_mill',
    name: '八十年风车磨坊',
    type: 'production',
    exteriorSceneId: 'windmill_hill',
    entrancePortalId: 'enter_windmill_mill',
    exteriorPoiId: 'windmill_yard',
    interiorSceneId: 'windmill_mill_interior',
    storageWorkstationId: 'grain_hopper',
    operator: { residentId: 'orin', name: '奥林' },
    opening: {
      openModes: ['morning', 'sunset'],
      closedMessage: '磨坊已经停工。夜间风力不稳，磨盘会在明天清晨重新启动。'
    },
    services: [
      { id: 'grain_processing', status: 'available' }
    ],
    workstations: [
      {
        id: 'grain_hopper',
        hotspotId: 'grain_hopper',
        name: '谷物料斗',
        status: 'inspectable',
        description: '奥林从麦田收割后，把背包里的小麦倒进这里。料斗接收麦粒，石磨从同一份库存取料。'
      },
      {
        id: 'millstone',
        hotspotId: 'millstone',
        name: '石磨',
        status: 'inspectable',
        description: '上下两块磨石由风车轴带动。将两份小麦存入磨坊谷物料斗后，可由奥林或玩家启动磨粉；加工需要三十个游戏分钟，完成后面粉进入磨坊库存。'
      },
      {
        id: 'flour_station',
        hotspotId: 'flour_station',
        name: '面粉装袋台',
        status: 'inspectable',
        description: '石磨产出的面粉会在这里称重、装袋。玛拉到装袋台采购后，把面粉带回旅馆。'
      }
    ]
   },
  herb_greenhouse: {
    id: 'herb_greenhouse',
    name: '草药温室',
    type: 'production',
    exteriorSceneId: 'windmill_hill',
    entrancePortalId: 'enter_herb_greenhouse',
    exteriorPoiId: 'herb_greenhouse',
    interiorSceneId: 'herb_greenhouse_interior',
    storageWorkstationId: 'herb_beds',
    operator: { residentId: 'lina', name: '莉娜' },
    opening: {
      openModes: ['morning', 'sunset'],
      closedMessage: '温室已经结束今天的整理工作。玻璃门已锁好，明天清晨再来。'
    },
    services: [
      { id: 'seedling', status: 'planned' },
      { id: 'herb_cultivation', status: 'available' }
    ],
    workstations: [
      {
        id: 'seed_bench',
        hotspotId: 'seed_bench',
        name: '育苗台',
        status: 'inspectable',
        description: '育苗台上摆着不同阶段的风铃草幼苗。种子、土壤和生长周期将在资源与种植系统接入后统一管理。'
      },
      {
        id: 'potting_table',
        hotspotId: 'potting_table',
        name: '分盆工作台',
        status: 'inspectable',
        description: '这里用于给长出真叶的幼苗分盆、换土和记录生长状态，莉娜每次使用一株风铃草和一只空药瓶，熬制药水需要四十五个游戏分钟。'
      },
      {
        id: 'herb_beds',
        hotspotId: 'herb_beds',
        name: '草药种植床',
        status: 'inspectable',
        description: '种植床按光照和湿度分区。莉娜会在这里收获风铃草，再使用运来的玻璃瓶为杂货摊制药。也可在此捐入草药或购买药水。'
      }
    ]
   },
  horn_shop: {
    id: 'horn_shop',
    name: '霍恩杂货摊',
    type: 'shop',
    exteriorOnly: true,
    exteriorSceneId: 'town',
    entrancePortalId: null,
    exteriorPoiId: 'market_stall',
    interiorSceneId: null,
    operator: { residentId: 'horn', name: '霍恩' },
    opening: {
      openModes: ['morning'],
      closedMessage: '霍恩已经收起杂货摊，正在旧港清点补给。明天清晨再来吧。'
    },
    services: [
      { id: 'trade', status: 'available' },
      { id: 'orders', status: 'planned' }
    ],
    workstations: []
  },
  port_warehouse: {
    id: 'port_warehouse',
    name: '旧港补给仓',
    type: 'warehouse',
    exteriorOnly: true,
    exteriorSceneId: 'old_pier',
    entrancePortalId: null,
    exteriorPoiId: 'warehouse_door',
    interiorSceneId: null,
    operator: { residentId: 'barton', name: '巴顿' },
    opening: {
      openModes: ['morning', 'sunset'],
      closedMessage: '旧港补给仓已封仓，天亮后再来。'
    },
    services: [{ id: 'trade', status: 'available' }],
    workstations: []
  }
};

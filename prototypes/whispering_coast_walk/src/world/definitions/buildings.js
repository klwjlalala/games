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
        description: '登记簿记录着近期旅客和客房安排。老板娘玛拉负责接待、住宿登记与餐食安排；她会采购鲜鱼和面粉，在柜台制作热餐。'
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
      { id: 'metalworking', status: 'planned' }
    ],
    workstations: [
      {
        id: 'forge',
        hotspotId: 'forge_hearth',
        name: '锻炉',
        status: 'inspectable',
        description: '锻炉里留着暗红色的余烬。炉温、燃料和金属坯料都会影响后续锻造；目前先完成工位与建筑的连接，生产规则将在物品和配方系统接入后启用。'
      },
      {
        id: 'anvil',
        hotspotId: 'blacksmith_anvil',
        name: '铁砧',
        status: 'inspectable',
        description: '铁砧表面布满细密的锤痕。这里将承担金属整形与工具锻造，目前尚未开放消耗材料的制作操作。'
      },
      {
        id: 'tool_bench',
        hotspotId: 'blacksmith_bench',
        name: '维修工作台',
        status: 'inspectable',
        description: '工作台上摆着钳子、锉刀和几件待修工具。这里可存取铁料与木料；维修服务仍待物品耐久系统接入。'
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
      { id: 'trade', status: 'planned' },
      { id: 'cold_storage', status: 'planned' }
    ],
    workstations: [
      {
        id: 'fish_counter',
        hotspotId: 'fish_counter',
        name: '鱼市柜台',
        status: 'inspectable',
        description: '柜台上挂着今日渔获牌。海雾影响近海捕捞，鱼价和库存会随船队到港情况变化；交易库存将在统一物品与经济系统接入后启用。'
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
        description: '厚木柜里铺着碎冰和海盐。这里可存取鱼获；冷藏与保鲜规则将在世界时间系统接入后启用。'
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
        description: '料斗负责接收麦粒并控制进入磨盘的流量。当前可存取谷物；磨粉生产规则将在配方系统接入后启用。'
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
        description: '加工后的面粉会在这里称重、装袋并入库。实际产出与库存记录将在生产系统接入后开放。'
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
      { id: 'herb_cultivation', status: 'planned' }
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
        description: '这里用于给长出真叶的幼苗分盆、换土和记录生长状态，目前开放查看，尚未启用材料消耗。'
      },
      {
        id: 'herb_beds',
        hotspotId: 'herb_beds',
        name: '草药种植床',
        status: 'inspectable',
        description: '种植床按光照和湿度分区。这里可存取草药；成熟时间、产量和环境偏好仍由后续种植模拟负责。'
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
      { id: 'trade', status: 'planned' },
      { id: 'orders', status: 'planned' }
    ],
    workstations: []
  }
};

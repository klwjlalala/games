export const BUILDINGS = {
  seabreeze_inn: {
    id: 'seabreeze_inn',
    name: '海风旅馆',
    type: 'inn',
    exteriorSceneId: 'inn_street',
    entrancePortalId: 'enter_inn',
    exteriorPoiId: 'inn_front',
    interiorSceneId: 'inn_interior',
    operator: { residentId: null, name: '玛拉' },
    opening: {
      openModes: ['morning', 'sunset', 'night'],
      closedMessage: '海风旅馆暂时停止接待。'
    },
    services: [
      { id: 'rest', status: 'available' },
      { id: 'food', status: 'planned' }
    ],
    workstations: [
      {
        id: 'front_desk',
        hotspotId: 'inn_counter',
        name: '旅馆登记柜台',
        status: 'inspectable',
        description: '登记簿记录着近期旅客和客房安排。老板娘玛拉负责接待、住宿登记与餐食安排。'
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
    operator: { residentId: null, name: '铁匠师傅' },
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
        description: '工作台上摆着钳子、锉刀和几件待修工具。维修服务会在统一物品耐久与库存系统接入后开放。'
      }
    ]
  }
};

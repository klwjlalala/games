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
      { x: 0.10, y: 0.95 }, { x: 0.10, y: 0.43 }, { x: 0.18, y: 0.29 },
      { x: 0.82, y: 0.29 }, { x: 0.90, y: 0.43 }, { x: 0.90, y: 0.95 }
    ],
    dirtPoly: [],
    obstacles: [
      [
        { x: 0.12, y: 0.52 }, { x: 0.37, y: 0.52 },
        { x: 0.37, y: 0.65 }, { x: 0.12, y: 0.65 }
      ],
      [
        { x: 0.66, y: 0.39 }, { x: 0.88, y: 0.39 },
        { x: 0.88, y: 0.56 }, { x: 0.66, y: 0.56 }
      ],
      [
        { x: 0.43, y: 0.28 }, { x: 0.57, y: 0.28 },
        { x: 0.57, y: 0.36 }, { x: 0.43, y: 0.36 }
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
      guest_room_bed: { id: 'guest_room_bed', label: '客房床铺', x: 0.77, y: 0.63, tags: ['rest', 'home'] },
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
        y: 0.63,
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
  }
};

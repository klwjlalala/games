export const RESIDENT_DEFS = [
  {
    id: 'lina',
    name: '草药师 莉娜',
    shortName: '莉娜',
    role: 'herbalist',
    tier: 1,
    assetKey: 'npc_herbalist',
    radius: 0.095,
    homeScene: 'coast',
    homePoi: 'lina_meadow',
    persona: {
      traits: ['温柔', '细心', '热爱植物'],
      bio: '常年在风吟海岸采集发光风铃草熬制药水的年轻草药师，早晨在浅滩边发现并照料了因海雾搁浅的旅人 ASTRA。',
      favoriteTopics: ['风铃草', '海雾', '草药', '天气', '史莱姆']
    },
    schedule: {
      rain: {
        sceneId: 'town',
        poiId: 'rain_shelter',
        activity: '避雨整理药篮',
        barks: ['雨下大了，得把风铃草收进干布袋里…', '这阵海岸骤雨来得真急，幸好广场有屋檐。']
      },
      morning: {
        sceneId: 'coast',
        poiIds: ['lina_meadow', 'west_flowers', 'road_cross'],
        activity: '采摘风铃草',
        barks: ['清晨的海风带着咸味，风铃草开得正好。', '刚醒来别太勉强自己，慢慢逛逛就好。', '草地上的史莱姆今天好像格外活泼呢。']
      },
      sunset: {
        sceneId: 'herb_greenhouse_interior',
        poiIds: ['seed_bench', 'potting_table', 'herb_beds'],
        activity: '傍晚在草药温室整理草药与育苗',
        barks: ['温室里的风铃草幼苗长得不错，明天就能分盆了。', '站在玻璃屋顶下看日落，能看见整片旧港的灯火。']
      },
      night: {
        sceneId: 'town',
        poiIds: ['well_side', 'rain_shelter'],
        activity: '在广场乘凉听风',
        barks: ['星夜的许愿石井边很安静呢。', '不知道远海的白雾什么时候才会彻底散开。']
      }
    }
  },
  {
    id: 'horn',
    name: '商会掌柜 霍恩',
    shortName: '霍恩',
    role: 'merchant',
    tier: 1,
    assetKey: 'npc_merchant',
    radius: 0.095,
    homeScene: 'town',
    homePoi: 'market_stall',
    persona: {
      traits: ['爽朗', '健谈', '消息灵通'],
      bio: '经营风车广场杂货摊的商会掌柜，熟悉海湾八十年的风车历史与往来商船消息，热情招待每一位路过的旅人。',
      favoriteTopics: ['风车', '海雾', '商船', '小镇', '药水', '柑橘']
    },
    schedule: {
      rain: {
        sceneId: 'town',
        poiId: 'rain_shelter',
        activity: '收拢货摊避雨',
        barks: ['哎呀，先把柑橘筐挪到雨棚底下！', '下雨天最适合喝杯热姜茶聊聊闲天。']
      },
      morning: {
        sceneId: 'town',
        poiIds: ['market_stall', 'plaza_center'],
        activity: '看顾集市杂货摊',
        barks: ['早安！新鲜的海湾柑橘刚摆出来！', '海雾还没散，这两天商船都停在旧港歇着呢。']
      },
      sunset: {
        sceneId: 'old_pier',
        poiIds: ['fish_market', 'warehouse_door', 'pier_gate'],
        activity: '傍晚前往旧港清点渔获与补给',
        barks: ['海雾没散，今天的渔获比平时少了不少。', '仓库里的铁料还没到，得催一催码头的船队。']
      },
      night: {
        sceneId: 'town',
        poiIds: ['well_side', 'plaza_center'],
        activity: '在广场吹海风乘凉',
        barks: ['晚上的暖灯一亮，整个广场就热闹又安心。', '睡不着的话，随时来广场找我聊两句！']
      }
    }
  }
];

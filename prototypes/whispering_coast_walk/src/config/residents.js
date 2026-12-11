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
    workScene: 'herb_greenhouse_interior',
    workPoi: 'herb_beds',
    capabilities: ['gather', 'herbalism', 'healing'],
    initialNeeds: { hunger: 25, energy: 82, social: 58, comfort: 84, safety: 92 },
    needsProfile: { hunger: 1.0, energy: 0.9, social: 0.8, comfort: 0.6, safety: 0.7 },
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
    workScene: 'town',
    workPoi: 'market_stall',
    capabilities: ['trade', 'procure', 'store'],
    initialNeeds: { hunger: 22, energy: 86, social: 78, comfort: 82, safety: 90 },
    needsProfile: { hunger: 0.9, energy: 0.7, social: 1.0, comfort: 0.7, safety: 0.6 },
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
  },
  {
    id: 'mara',
    name: '旅馆老板娘 玛拉',
    shortName: '玛拉',
    role: 'innkeeper',
    tier: 1,
    assetKey: 'npc_innkeeper',
    radius: 0.095,
    homeScene: 'inn_interior',
    homePoi: 'guest_room_bed',
    workScene: 'inn_interior',
    workPoi: 'inn_counter',
    capabilities: ['hospitality', 'cook', 'trade'],
    initialNeeds: { hunger: 30, energy: 76, social: 72, comfort: 88, safety: 96 },
    needsProfile: { hunger: 1.0, energy: 0.8, social: 0.9, comfort: 0.9, safety: 0.7 },
    persona: {
      traits: ['热情', '能干', '善于照顾人'],
      bio: '海风旅馆的老板娘，熟悉每位旅人的习惯，擅长烹饪海湾家常菜，也会替晚归的居民留一盏灯。',
      favoriteTopics: ['旅馆', '烤鱼', '菜单', '住宿', '海湾故事']
    },
    schedule: {
      rain: { sceneId: 'inn_interior', poiId: 'inn_counter', activity: '在柜台准备热茶与客房用品', barks: ['雨天就该喝一杯热茶，旅馆里暖和着呢。'] },
      morning: { sceneId: 'inn_interior', poiId: 'inn_counter', activity: '准备早餐并登记住客', barks: ['早晨的第一炉面包快好了。', '旅人们醒来前，我得先把餐桌收拾好。'] },
      sunset: { sceneId: 'inn_interior', poiId: 'inn_counter', activity: '经营晚餐与旅馆柜台', barks: ['烤鱼和柑橘面包是今晚的招牌。', '外面风大，晚归的人都可以来旅馆歇脚。'] },
      night: { sceneId: 'inn_interior', poiId: 'guest_room_bed', activity: '回客房休息', barks: ['打烊啦，终于能坐下来歇一会儿。'] }
    }
  },
  {
    id: 'garrick',
    name: '铁匠 加里克',
    shortName: '加里克',
    role: 'blacksmith',
    tier: 1,
    assetKey: 'npc_blacksmith',
    radius: 0.095,
    homeScene: 'inn_street',
    homePoi: 'residential_lane',
    workScene: 'blacksmith_interior',
    workPoi: 'blacksmith_anvil',
    capabilities: ['craft', 'repair', 'metalwork'],
    initialNeeds: { hunger: 21, energy: 88, social: 36, comfort: 70, safety: 96 },
    needsProfile: { hunger: 1.0, energy: 1.0, social: 0.45, comfort: 0.55, safety: 0.85 },
    persona: {
      traits: ['沉稳', '寡言', '讲究手艺'],
      bio: '旅馆街铁匠铺的主人，做事认真，不喜欢夸口。他相信一件好工具应该经得起海风、盐雾和几十年的使用。',
      favoriteTopics: ['锻造', '铁锭', '工具', '维修', '旧港补给']
    },
    schedule: {
      rain: { sceneId: 'blacksmith_interior', poiId: 'forge_hearth', activity: '在锻炉旁整理工具与燃料', barks: ['下雨天不适合搬运铁料，先把炉火看稳。'] },
      morning: { sceneId: 'blacksmith_interior', poiId: 'forge_hearth', activity: '点燃锻炉准备开工', barks: ['炉温还差一点，再等一会儿。', '工具要趁手，不能只图快。'] },
      sunset: { sceneId: 'blacksmith_interior', poiId: 'blacksmith_anvil', activity: '锻造与维修工具', barks: ['今天这把钳子还能再用很多年。'] },
      night: { sceneId: 'inn_street', poiId: 'residential_lane', activity: '回居民小巷休息', barks: ['炉火熄了，明天再继续。'] }
    }
  },
  {
    id: 'barton',
    name: '老船长 巴顿',
    shortName: '巴顿',
    role: 'retired_captain',
    tier: 1,
    assetKey: 'npc_captain',
    radius: 0.095,
    homeScene: 'old_pier',
    homePoi: 'lighthouse_base',
    workScene: 'old_pier',
    workPoi: 'lighthouse_base',
    capabilities: ['navigation', 'weather_observation', 'harbor_service'],
    initialNeeds: { hunger: 27, energy: 68, social: 52, comfort: 72, safety: 98 },
    needsProfile: { hunger: 0.9, energy: 0.7, social: 0.75, comfort: 0.8, safety: 1.0 },
    persona: {
      traits: ['睿智', '谨慎', '怀旧'],
      bio: '退休老船长，住在海角灯塔旁的小屋。他仍每天观察潮汐、风向和远海雾墙，是旧港最熟悉航路的人。',
      favoriteTopics: ['海况', '灯塔', '航海', '潮汐', '商船']
    },
    schedule: {
      rain: { sceneId: 'inn_interior', poiId: 'guest_room_bed', activity: '避风整理航海日志', barks: ['雾雨天看不清远海，今天先不出去了。'] },
      morning: { sceneId: 'old_pier', poiId: 'lighthouse_base', activity: '观察海况与潮汐', barks: ['今天的潮线比昨天高了半尺。', '看云脚和浪头，就知道风从哪里来。'] },
      sunset: { sceneId: 'old_pier', poiId: 'pier_gate', activity: '巡视旧港栈桥', barks: ['栈桥木板得再检查一遍。'] },
      night: { sceneId: 'old_pier', poiId: 'lighthouse_base', activity: '回灯塔旁的小屋休息', barks: ['灯塔亮着，夜航的船就知道港口还在。'] }
    }
  },
  {
    id: 'finn',
    name: '渔夫 芬恩',
    shortName: '芬恩',
    role: 'fisher',
    tier: 1,
    assetKey: 'npc_fisher',
    radius: 0.095,
    homeScene: 'old_pier',
    homePoi: 'fisher_hut',
    workScene: 'old_pier',
    workPoi: 'fishing_spot_west',
    capabilities: ['fish', 'gather', 'trade'],
    initialNeeds: { hunger: 34, energy: 86, social: 62, comfort: 72, safety: 88 },
    needsProfile: { hunger: 1.0, energy: 1.0, social: 0.8, comfort: 0.8, safety: 0.9 },
    persona: {
      traits: ['开朗', '好奇', '行动派'],
      bio: '年轻渔夫，熟悉旧港近海的鱼群和渔笼。他希望有一天能驾驶自己的小船，越过外海雾墙。',
      favoriteTopics: ['捕鱼', '鲜鱼', '渔笼', '海鸥', '出海']
    },
    schedule: {
      rain: { sceneId: 'fish_market_interior', poiId: 'fish_counter', activity: '在鱼市整理渔获', barks: ['海面起风了，今天先在鱼市帮忙。'] },
      morning: { sceneId: 'old_pier', poiId: 'fishing_spot_west', activity: '检查渔笼并收取鲜鱼', barks: ['清晨鱼群最活跃，得早点去看看。', '昨天那只渔笼好像有动静。'] },
      sunset: { sceneId: 'fish_market_interior', poiId: 'sorting_table', activity: '分拣并整理当天渔获', barks: ['这批鱼要趁新鲜分好类。'] },
      night: { sceneId: 'old_pier', poiId: 'fisher_hut', activity: '回渔夫小屋休息', barks: ['明天风向合适的话，我想再往外走一点。'] }
    }
  },
  {
    id: 'orin',
    name: '磨坊老人 奥林',
    shortName: '奥林',
    role: 'miller',
    tier: 1,
    assetKey: 'npc_miller',
    radius: 0.095,
    homeScene: 'windmill_hill',
    homePoi: 'windmill_yard',
    workScene: 'windmill_mill_interior',
    workPoi: 'millstone',
    capabilities: ['mill', 'process', 'farm'],
    initialNeeds: { hunger: 25, energy: 70, social: 44, comfort: 82, safety: 95 },
    needsProfile: { hunger: 0.95, energy: 0.75, social: 0.65, comfort: 0.8, safety: 0.85 },
    persona: {
      traits: ['耐心', '传统', '喜欢讲故事'],
      bio: '风车磨坊的守磨老人，记得小镇每一代人的收成。他相信只要风车不停，风车港就永远有面包香。',
      favoriteTopics: ['小麦', '面粉', '风车', '收成', '磨坊']
    },
    schedule: {
      rain: { sceneId: 'windmill_mill_interior', poiId: 'grain_hopper', activity: '在磨坊内检查谷物', barks: ['雨水会影响麦穗，先检查仓里的干粮。'] },
      morning: { sceneId: 'windmill_hill', poiId: 'wheat_field', activity: '查看麦田与谷物成熟情况', barks: ['今年的麦穗长得还算齐整。', '风车转得稳，磨出来的粉才细。'] },
      sunset: { sceneId: 'windmill_mill_interior', poiId: 'millstone', activity: '操作石磨加工谷物', barks: ['磨盘的声音，就是高地的老钟声。'] },
      night: { sceneId: 'windmill_hill', poiId: 'windmill_yard', activity: '回高地住宅休息', barks: ['夜里风车慢些转，明天还有活。'] }
    }
  },
  {
    id: 'nia',
    name: '牧羊少年 妮娅',
    shortName: '妮娅',
    role: 'shepherd',
    tier: 1,
    assetKey: 'npc_shepherd',
    radius: 0.095,
    homeScene: 'windmill_hill',
    homePoi: 'sheep_pasture',
    workScene: 'windmill_hill',
    workPoi: 'sheep_pasture',
    capabilities: ['herd', 'farm', 'gather'],
    initialNeeds: { hunger: 31, energy: 90, social: 68, comfort: 76, safety: 90 },
    needsProfile: { hunger: 1.0, energy: 1.0, social: 0.9, comfort: 0.75, safety: 0.9 },
    persona: {
      traits: ['活泼', '勇敢', '富有同情心'],
      bio: '住在风车高地的牧羊少年，照看坡地上的羊群，也会帮忙巡视麦田。她对海湾里的每一种小动物都很感兴趣。',
      favoriteTopics: ['羊群', '牧场', '麦田', '动物', '海鸥']
    },
    schedule: {
      rain: { sceneId: 'windmill_mill_interior', poiId: 'grain_hopper', activity: '在磨坊屋檐下帮忙整理农具', barks: ['羊群都躲好了，我来帮奥林整理工具。'] },
      morning: { sceneId: 'windmill_hill', poiId: 'sheep_pasture', activity: '放牧并照看羊群', barks: ['今天要把羊带到背风的草坡。', '小羊总喜欢跟着风车影子跑。'] },
      sunset: { sceneId: 'windmill_hill', poiId: 'wheat_field', activity: '巡视麦田与农场边界', barks: ['麦田边的篱笆得修一修。'] },
      night: { sceneId: 'windmill_hill', poiId: 'sheep_pasture', activity: '回农舍休息', barks: ['羊群睡着了，我也该回家啦。'] }
    }
  }
];
export const ITEMS = {
  windflower: {
    id: 'windflower',
    name: '风铃草',
    category: 'material',
    maxStack: 99,
    weight: 0.1,
    baseValue: 4
  },
  windflower_potion: {
    id: 'windflower_potion',
    name: '风铃草药水',
    category: 'consumable',
    maxStack: 99,
    weight: 0.25,
    baseValue: 15,
    effect: { type: 'heal', amount: 45 }
  },
  fish_raw: {
    id: 'fish_raw',
    name: '鲜鱼',
    category: 'food',
    maxStack: 50,
    weight: 0.6,
    baseValue: 8
  },
  prepared_meal: {
    id: 'prepared_meal',
    name: '旅馆热餐',
    category: 'food',
    maxStack: 30,
    weight: 0.7,
    baseValue: 14,
    effect: { type: 'satiety', amount: 65 }
  },
  wheat_grain: {
    id: 'wheat_grain',
    name: '小麦',
    category: 'material',
    maxStack: 99,
    weight: 0.2,
    baseValue: 3
  },
  flour: {
    id: 'flour',
    name: '面粉',
    category: 'material',
    maxStack: 99,
    weight: 0.2,
    baseValue: 5
  },
  iron_ore: {
    id: 'iron_ore',
    name: '铁矿石',
    category: 'material',
    maxStack: 99,
    weight: 1.2,
    baseValue: 10
  },
  iron_ingot: {
    id: 'iron_ingot',
    name: '铁锭',
    category: 'material',
    maxStack: 99,
    weight: 1.0,
    baseValue: 18
  },
  timber: {
    id: 'timber',
    name: '木料',
    category: 'material',
    maxStack: 99,
    weight: 0.8,
    baseValue: 6
  }
};

export const ASSET_MANIFEST = [
  // Scenes (Backgrounds & Foreground Occlusion Layers)
  { key: 'bg',              path: './assets/scenes/bg.webp',               label: '海岸主背景',      kind: 'bg' },
  { key: 'bg_town',         path: './assets/scenes/bg_town.webp',          label: '小镇主背景',      kind: 'bg' },
  { key: 'fg_signpost',     path: './assets/scenes/fg_signpost.webp',      label: '海岸·木路标',     kind: 'fg' },
  { key: 'fg_fence',        path: './assets/scenes/fg_fence.webp',         label: '海岸·木栅栏',     kind: 'fg' },
  { key: 'fg_bush',         path: './assets/scenes/fg_bush.webp',          label: '海岸·右下灌木',   kind: 'fg' },
  { key: 'fg_town_well',    path: './assets/scenes/fg_town_well.webp',     label: '小镇·石井与石墙', kind: 'fg' },

  // Astra (Player 8-dir Walk + Idle + Combat + Life Actions + Portrait)
  { key: 'walk_side',           path: './assets/character/walk_side.webp',       label: '主角侧面行走',    kind: 'char_walk',   charId: 'astra', dir: 'side',       frames: 6 },
  { key: 'walk_front',          path: './assets/character/walk_front.webp',      label: '主角正面行走',    kind: 'char_walk',   charId: 'astra', dir: 'front',      frames: 6 },
  { key: 'walk_back',           path: './assets/character/walk_back.webp',       label: '主角背面行走',    kind: 'char_walk',   charId: 'astra', dir: 'back',       frames: 6 },
  { key: 'walk_diag_front',     path: './assets/character/walk_diag_front.webp', label: '主角斜前行走',    kind: 'char_walk',   charId: 'astra', dir: 'diag_front', frames: 6 },
  { key: 'walk_diag_back',      path: './assets/character/walk_diag_back.webp',  label: '主角斜后行走',    kind: 'char_walk',   charId: 'astra', dir: 'diag_back',  frames: 6 },
  { key: 'attack_side',         path: './assets/character/attack_side.webp',     label: '主角挥剑攻击',    kind: 'char_action', charId: 'astra', actionName: 'attack', frames: 6 },
  { key: 'idle_sheet',          path: './assets/character/idle_sheet.webp',      label: '主角待机四视图',  kind: 'char_idle',   charId: 'astra', frames: 4 },
  { key: 'portrait_astra',      path: './assets/character/portrait_astra.webp',  label: '主角对话立绘',    kind: 'portrait' },
  { key: 'astra_action_gather', path: './assets/character/action_gather.webp',   label: '主角采集动作',    kind: 'char_action', charId: 'astra', actionName: 'gather', frames: 4, optional: true },
  { key: 'astra_action_drink',  path: './assets/character/action_drink.webp',    label: '主角饮药动作',    kind: 'char_action', charId: 'astra', actionName: 'drink',  frames: 4, optional: true },
  { key: 'astra_action_jump',   path: './assets/character/action_jump.webp',     label: '主角跳跃动作',    kind: 'char_action', charId: 'astra', actionName: 'jump',   frames: 4, optional: true },

  // Lina (Herbalist 8-dir Walk + Idle + Gather + Talk + Portrait Fallback)
  { key: 'npc_herbalist',        path: './assets/entities/npc_herbalist.webp',        label: '草药师莉娜',      kind: 'npc',         charId: 'lina' },
  { key: 'lina_walk_side',       path: './assets/entities/lina/walk_side.webp',       label: '莉娜侧面行走',    kind: 'char_walk',   charId: 'lina', dir: 'side',       frames: 6, optional: true },
  { key: 'lina_walk_front',      path: './assets/entities/lina/walk_front.webp',      label: '莉娜正面行走',    kind: 'char_walk',   charId: 'lina', dir: 'front',      frames: 6, optional: true },
  { key: 'lina_walk_back',       path: './assets/entities/lina/walk_back.webp',       label: '莉娜背面行走',    kind: 'char_walk',   charId: 'lina', dir: 'back',       frames: 6, optional: true },
  { key: 'lina_walk_diag_front', path: './assets/entities/lina/walk_diag_front.webp', label: '莉娜斜前行走',    kind: 'char_walk',   charId: 'lina', dir: 'diag_front', frames: 6, optional: true },
  { key: 'lina_walk_diag_back',  path: './assets/entities/lina/walk_diag_back.webp',  label: '莉娜斜后行走',    kind: 'char_walk',   charId: 'lina', dir: 'diag_back',  frames: 6, optional: true },
  { key: 'lina_idle_sheet',      path: './assets/entities/lina/idle_sheet.webp',      label: '莉娜待机四视图',  kind: 'char_idle',   charId: 'lina', frames: 4, optional: true },
  { key: 'lina_action_gather',   path: './assets/entities/lina/action_gather.webp',   label: '莉娜采药动作',    kind: 'char_action', charId: 'lina', actionName: 'gather', frames: 6, optional: true },
  { key: 'lina_action_talk',     path: './assets/entities/lina/action_talk.webp',     label: '莉娜攀谈动作',    kind: 'char_action', charId: 'lina', actionName: 'talk',   frames: 4, optional: true },

  // Horn (Merchant 8-dir Walk + Idle + Tend + Talk + Portrait Fallback)
  { key: 'npc_merchant',         path: './assets/entities/npc_merchant.webp',         label: '商会掌柜霍恩',    kind: 'npc',         charId: 'horn' },
  { key: 'horn_walk_side',       path: './assets/entities/horn/walk_side.webp',       label: '霍恩侧面行走',    kind: 'char_walk',   charId: 'horn', dir: 'side',       frames: 6, optional: true },
  { key: 'horn_walk_front',      path: './assets/entities/horn/walk_front.webp',      label: '霍恩正面行走',    kind: 'char_walk',   charId: 'horn', dir: 'front',      frames: 6, optional: true },
  { key: 'horn_walk_back',       path: './assets/entities/horn/walk_back.webp',       label: '霍恩背面行走',    kind: 'char_walk',   charId: 'horn', dir: 'back',       frames: 6, optional: true },
  { key: 'horn_walk_diag_front', path: './assets/entities/horn/walk_diag_front.webp', label: '霍恩斜前行走',    kind: 'char_walk',   charId: 'horn', dir: 'diag_front', frames: 6, optional: true },
  { key: 'horn_walk_diag_back',  path: './assets/entities/horn/walk_diag_back.webp',  label: '霍恩斜后行走',    kind: 'char_walk',   charId: 'horn', dir: 'diag_back',  frames: 6, optional: true },
  { key: 'horn_idle_sheet',      path: './assets/entities/horn/idle_sheet.webp',      label: '霍恩待机四视图',  kind: 'char_idle',   charId: 'horn', frames: 4, optional: true },
  { key: 'horn_action_tend',     path: './assets/entities/horn/action_tend.webp',     label: '霍恩理货动作',    kind: 'char_action', charId: 'horn', actionName: 'tend',   frames: 6, optional: true },
  { key: 'horn_action_talk',     path: './assets/entities/horn/action_talk.webp',     label: '霍恩攀谈动作',    kind: 'char_action', charId: 'horn', actionName: 'talk',   frames: 4, optional: true },

  // Enemies & Items
  { key: 'slime_sheet',     path: './assets/entities/slime_sheet.webp',  label: '海风史莱姆', kind: 'slime', frames: 4 },
  { key: 'item_windflower', path: './assets/items/item_windflower.webp', label: '发光风铃草', kind: 'item' },
  { key: 'item_potion',     path: './assets/items/item_potion.webp',     label: '风铃草药水', kind: 'potion' }
];

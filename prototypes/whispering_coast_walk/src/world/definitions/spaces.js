export const WORLD_ID = 'windmill_harbor';
export const WORLD_DEFINITION_VERSION = '1.0.0';

export const OUTDOOR_SPACES = [
  {
    id: 'coast',
    name: '风吟海岸',
    type: 'outdoor',
    status: 'playable',
    legacySceneId: 'coast',
    backgroundKey: 'bg',
    surface: 'grass',
    mapPosition: { x: 0.220, y: 0.729 },
    spawn: { x: 0.49, y: 0.85 },
    poiIds: ['lina_meadow', 'west_flowers', 'road_cross', 'east_arch', 'town_trail'],
    portalIds: ['to_town', 'to_old_pier']
  },
  {
    id: 'town',
    name: '风车广场',
    type: 'outdoor',
    status: 'playable',
    legacySceneId: 'town',
    backgroundKey: 'bg_town',
    surface: 'stone',
    mapPosition: { x: 0.503, y: 0.579 },
    spawn: { x: 0.22, y: 0.88 },
    poiIds: ['market_stall', 'rain_shelter', 'plaza_center', 'well_side', 'windmill_steps'],
    portalIds: ['to_coast', 'to_inn_street', 'to_old_pier', 'to_windmill_hill']
  },
  {
    id: 'inn_street',
    name: '旅馆与铁匠街',
    type: 'outdoor',
    status: 'playable',
    legacySceneId: 'inn_street',
    backgroundKey: 'bg_inn_street',
    surface: 'stone',
    mapPosition: { x: 0.321, y: 0.311 },
    spawn: { x: 0.5, y: 0.91 },
    poiIds: [
      'inn_front', 'tavern_common', 'blacksmith_front',
      'carpenter_workbench', 'residential_lane', 'iron_ore_crate', 'blacksmith_timber_stack'
    ],
    portalIds: ['to_town', 'enter_inn', 'to_windmill_hill', 'enter_blacksmith']
  },
  {
    id: 'old_pier',
    name: '旧港码头',
    type: 'outdoor',
    status: 'playable',
    legacySceneId: 'old_pier',
    backgroundKey: 'bg_old_pier',
    surface: 'wood',
    mapPosition: { x: 0.758, y: 0.672 },
    spawn: { x: 0.5, y: 0.91 },
    poiIds: [
      'pier_gate', 'fish_market', 'fishing_spot_west',
      'warehouse_door', 'lighthouse_base', 'fisher_hut'
    ],
    portalIds: ['to_town', 'to_coast', 'enter_fish_market']
  },
  {
    id: 'windmill_hill',
    name: '风车高地',
    type: 'outdoor',
    status: 'playable',
    legacySceneId: 'windmill_hill',
    backgroundKey: 'bg_windmill_hill',
    surface: 'grass',
    mapPosition: { x: 0.620, y: 0.280 },
    spawn: { x: 0.5, y: 0.91 },
    poiIds: [
      'windmill_yard', 'mill_workbench', 'wheat_field',
      'herb_greenhouse', 'sheep_pasture', 'starlookout'
    ],
    portalIds: ['to_town', 'to_inn_street', 'enter_windmill_mill', 'enter_herb_greenhouse']
  }
];

export const OUTDOOR_SPACE_BY_ID = Object.fromEntries(
  OUTDOOR_SPACES.map(space => [space.id, space])
);

export function getOutdoorSpace(spaceId) {
  return OUTDOOR_SPACE_BY_ID[spaceId] || null;
}

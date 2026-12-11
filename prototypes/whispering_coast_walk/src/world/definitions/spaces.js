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
    mapPosition: { x: 0.38, y: 0.76 },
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
    mapPosition: { x: 0.54, y: 0.56 },
    spawn: { x: 0.22, y: 0.88 },
    poiIds: ['market_stall', 'rain_shelter', 'plaza_center', 'well_side', 'windmill_steps'],
    portalIds: ['to_coast', 'to_inn_street', 'to_old_pier', 'to_windmill_hill']
  },
  {
    id: 'inn_street',
    name: '旅馆与铁匠街',
    type: 'outdoor',
    status: 'greybox',
    legacySceneId: null,
    backgroundKey: 'bg_inn_street',
    surface: 'stone',
    mapPosition: { x: 0.32, y: 0.39 },
    spawn: { x: 0.5, y: 0.88 },
    poiIds: [
      'inn_front', 'inn_counter', 'tavern_common',
      'blacksmith_front', 'blacksmith_forge',
      'carpenter_workbench', 'residential_lane'
    ],
    portalIds: ['to_town', 'to_windmill_hill']
  },
  {
    id: 'old_pier',
    name: '旧港码头',
    type: 'outdoor',
    status: 'greybox',
    legacySceneId: null,
    backgroundKey: 'bg_old_pier',
    surface: 'wood',
    mapPosition: { x: 0.78, y: 0.65 },
    spawn: { x: 0.5, y: 0.88 },
    poiIds: [
      'pier_gate', 'fish_market', 'fishing_spot_west',
      'warehouse_door', 'lighthouse_base', 'fisher_hut'
    ],
    portalIds: ['to_town', 'to_coast']
  },
  {
    id: 'windmill_hill',
    name: '风车高地',
    type: 'outdoor',
    status: 'greybox',
    legacySceneId: null,
    backgroundKey: 'bg_windmill_hill',
    surface: 'grass',
    mapPosition: { x: 0.57, y: 0.23 },
    spawn: { x: 0.5, y: 0.9 },
    poiIds: [
      'windmill_yard', 'mill_workbench', 'wheat_field',
      'herb_greenhouse', 'sheep_pasture', 'starlookout'
    ],
    portalIds: ['to_town', 'to_inn_street']
  }
];

export const OUTDOOR_SPACE_BY_ID = Object.fromEntries(
  OUTDOOR_SPACES.map(space => [space.id, space])
);

export function getOutdoorSpace(spaceId) {
  return OUTDOOR_SPACE_BY_ID[spaceId] || null;
}

import { SCENES, TIME_MODES } from '../src/config/scenes.js';
import { RESIDENT_DEFS } from '../src/config/residents.js';
import { BUILDINGS } from '../src/world/definitions/buildings.js';
import { RESIDENT_WORK_LINES } from '../src/world/definitions/resident-work.js';
import { ITEMS } from '../src/world/definitions/items.js';
import { RESOURCE_DEFS } from '../src/world/definitions/resources.js';
import { RESOURCE_SPAWNS } from '../src/world/definitions/resource-spawns.js';
import { addItem, createInventory, createInventoryRegistry, getItemCount, transferItems } from '../src/world/entities/inventory.js';
import { createResourceNode, harvestResourceNode, updateResourceNodes } from '../src/world/entities/resource-nodes.js';
import { createWorldEntityStore } from '../src/world/entities/world-entity-store.js';
import { advanceWorldClock, createWorldClock, formatWorldTime, getTimeModeIndex } from '../src/world/simulation/world-clock.js';
import { advanceWeather, createWeatherState, getResourceGrowthRate, getResourceYield, isAdverseWeather } from '../src/world/simulation/weather.js';
import { advanceResidentNeeds, chooseResidentNeedAction } from '../src/world/simulation/resident-needs.js';
import { advanceRelationship, applyRelationshipEvent, createRelationshipState } from '../src/world/simulation/resident-relationships.js';
import { advanceProductionJobs, PRODUCTION_RECIPES, startProductionJob } from '../src/world/simulation/production.js';
import { performResidentWork, planResidentWork } from '../src/world/simulation/resident-work.js';
import { createEconomyState, executeTrade, getWalletBalance, restoreEconomy, serializeEconomy } from '../src/world/simulation/economy.js';
import { INTERIOR_SCENES } from '../src/world/definitions/interior-scenes.js';
import { OUTDOOR_SPACES } from '../src/world/definitions/spaces.js';
import { SPACE_CONNECTIONS } from '../src/world/definitions/connections.js';
import { findSpaceRoute } from '../src/world/queries/space-graph.js';
import { findSceneRoute } from '../src/world/queries/scene-graph.js';
import { validateWorldDefinition } from '../src/world/validation/validate-world.js';

function pointInPolygon(point, polygon) {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const a = polygon[i], b = polygon[j];
    const crosses = (a.y > point.y) !== (b.y > point.y)
      && point.x < ((b.x - a.x) * (point.y - a.y)) / ((b.y - a.y) || 1e-9) + a.x;
    if (crosses) inside = !inside;
  }
  return inside;
}

function isWalkable(point, scene) {
  if (!point || !Number.isFinite(point.x) || !Number.isFinite(point.y)) return false;
  if (point.x < 0.01 || point.x > 0.99 || point.y < 0.01 || point.y > 0.99) return false;
  if (!pointInPolygon(point, scene.walkablePoly)) return false;
  return !(scene.obstacles || []).some(obstacle => pointInPolygon(point, obstacle));
}

function findReachableTargets(scene, targets) {
  const columns = 64, rows = 36;
  const grid = Array.from({ length: rows }, (_, row) =>
    Array.from({ length: columns }, (_, column) =>
      isWalkable({ x: (column + 0.5) / columns, y: (row + 0.5) / rows }, scene)
    )
  );
  const toCell = point => ({
    column: Math.max(0, Math.min(columns - 1, Math.floor(point.x * columns))),
    row: Math.max(0, Math.min(rows - 1, Math.floor(point.y * rows)))
  });
  const nearestWalkable = (point, maxDistance = 0.04) => {
    const origin = toCell(point);
    let best = null, bestDistance = Infinity;
    const maxRadius = Math.ceil(maxDistance * Math.max(columns, rows)) + 1;
    for (let radius = 0; radius <= maxRadius; radius++) {
      for (let dy = -radius; dy <= radius; dy++) {
        for (let dx = -radius; dx <= radius; dx++) {
          if (radius > 0 && Math.abs(dx) !== radius && Math.abs(dy) !== radius) continue;
          const column = origin.column + dx, row = origin.row + dy;
          if (column < 0 || column >= columns || row < 0 || row >= rows || !grid[row][column]) continue;
          const distance = Math.hypot(
            (column + 0.5) / columns - point.x,
            (row + 0.5) / rows - point.y
          );
          if (distance <= maxDistance && distance < bestDistance) {
            best = { column, row };
            bestDistance = distance;
          }
        }
      }
    }
    return best;
  };

  const start = nearestWalkable(scene.spawnDefault, 0.05);
  if (!start) return targets.map(target => target.id);
  const queue = [start];
  const visited = new Set([start.row * columns + start.column]);
  const directions = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
  for (let index = 0; index < queue.length; index++) {
    const current = queue[index];
    for (const [dx, dy] of directions) {
      const column = current.column + dx, row = current.row + dy;
      if (column < 0 || column >= columns || row < 0 || row >= rows || !grid[row][column]) continue;
      if (dx && dy && (!grid[current.row][column] || !grid[row][current.column])) continue;
      const key = row * columns + column;
      if (visited.has(key)) continue;
      visited.add(key);
      queue.push({ column, row });
    }
  }

  return targets.filter(target => {
    const cell = nearestWalkable(target, target.radius || 0.035);
    return !cell || !visited.has(cell.row * columns + cell.column);
  }).map(target => target.id);
}

function sameIds(actual, expected) {
  return [...actual].sort().join('|') === [...expected].sort().join('|');
}

const errors = [];
const warnings = [];
const topology = validateWorldDefinition(OUTDOOR_SPACES, SPACE_CONNECTIONS);
errors.push(...topology.errors);
warnings.push(...topology.warnings);

for (const space of OUTDOOR_SPACES) {
  const scene = SCENES[space.id];
  if (!scene) {
    errors.push(`Missing runtime scene: ${space.id}`);
    continue;
  }

  if (scene.bgKey !== space.backgroundKey) {
    errors.push(`Background key mismatch for ${space.id}: ${scene.bgKey} / ${space.backgroundKey}`);
  }
  if (!isWalkable(scene.spawnDefault, scene)) {
    errors.push(`Spawn point is blocked or outside walkable ground: ${space.id}`);
  }
  if (!isWalkable(space.spawn, scene)) {
    errors.push(`World registry spawn is blocked or outside walkable ground: ${space.id}`);
  }
  if (space.spawn.x !== scene.spawnDefault.x || space.spawn.y !== scene.spawnDefault.y) {
    errors.push(`World registry spawn differs from runtime scene spawn: ${space.id}`);
  }

  const poiIds = Object.keys(scene.pois || {});
  const portalIds = (scene.portals || []).map(portal => portal.id);
  if (!sameIds(poiIds, space.poiIds)) {
    errors.push(`POI registry mismatch for ${space.id}`);
  }
  if (!sameIds(portalIds, space.portalIds)) {
    errors.push(`Portal registry mismatch for ${space.id}`);
  }

  for (const poi of Object.values(scene.pois || {})) {
    if (!isWalkable(poi, scene)) errors.push(`POI is not walkable: ${space.id}/${poi.id}`);
  }

  const unreachable = findReachableTargets(scene, [
    ...Object.values(scene.pois || {}),
    ...(scene.portals || []),
    ...(scene.hotspots || [])
  ]);
  for (const id of unreachable) errors.push(`POI or portal is unreachable from spawn: ${space.id}/${id}`);

  for (const portal of scene.portals || []) {
    if (!isWalkable(portal, scene)) {
      errors.push(`Portal is not walkable: ${space.id}/${portal.id}`);
    }
    const target = SCENES[portal.targetScene];
    if (!target) {
      errors.push(`Portal target scene does not exist: ${space.id}/${portal.id}`);
      continue;
    }
    if (!isWalkable(portal.targetSpawn, target)) {
      errors.push(`Portal arrival point is not walkable: ${space.id}/${portal.id} -> ${portal.targetScene}`);
    }
  }
}

for (const [sceneId, scene] of Object.entries(INTERIOR_SCENES)) {
  if (SCENES[sceneId] !== scene) errors.push(`Interior scene is not registered in SCENES: ${sceneId}`);
  if (scene.type !== 'interior') errors.push(`Interior scene has wrong type: ${sceneId}`);
  if (!SCENES[scene.exteriorSceneId]) {
    errors.push(`Interior scene references missing exterior: ${sceneId}`);
    continue;
  }
  if (!isWalkable(scene.spawnDefault, scene)) {
    errors.push(`Interior spawn is blocked or outside walkable ground: ${sceneId}`);
  }

  for (const poi of Object.values(scene.pois || {})) {
    if (!isWalkable(poi, scene)) errors.push(`Interior POI is not walkable: ${sceneId}/${poi.id}`);
  }
  for (const hotspot of scene.hotspots || []) {
    if (!isWalkable(hotspot, scene)) errors.push(`Interior hotspot is not walkable: ${sceneId}/${hotspot.id}`);
  }

  const unreachable = findReachableTargets(scene, [
    ...Object.values(scene.pois || {}),
    ...(scene.portals || []),
    ...(scene.hotspots || [])
  ]);
  for (const id of unreachable) errors.push(`Interior point is unreachable from spawn: ${sceneId}/${id}`);

  const exits = (scene.portals || []).filter(portal => portal.kind === 'exit');
  if (exits.length !== 1) errors.push(`Interior must define exactly one exit portal: ${sceneId}`);
  for (const portal of exits) {
    if (portal.targetScene !== scene.exteriorSceneId) {
      errors.push(`Interior exit targets the wrong exterior: ${sceneId}/${portal.id}`);
    }
    const exterior = SCENES[portal.targetScene];
    if (!exterior || !isWalkable(portal.targetSpawn, exterior)) {
      errors.push(`Interior exit arrival is not walkable: ${sceneId}/${portal.id}`);
    }
  }

  const exterior = SCENES[scene.exteriorSceneId];
  const entrance = exterior.portals.find(portal => portal.targetScene === sceneId && portal.kind === 'door');
  if (!entrance) {
    errors.push(`Exterior scene has no matching building entrance: ${sceneId}`);
  } else if (!isWalkable(entrance.targetSpawn, scene)) {
    errors.push(`Building entrance arrival is not walkable: ${sceneId}`);
  }
}

for (const connection of SPACE_CONNECTIONS) {
  const fromScene = SCENES[connection.from.spaceId];
  const toScene = SCENES[connection.to.spaceId];
  const fromPortal = fromScene?.portals.find(portal => portal.id === connection.from.portalId);
  const toPortal = toScene?.portals.find(portal => portal.id === connection.to.portalId);

  if (!fromPortal || fromPortal.targetScene !== connection.to.spaceId) {
    errors.push(`Connection source portal mismatch: ${connection.id}`);
  }
  if (connection.bidirectional && (!toPortal || toPortal.targetScene !== connection.from.spaceId)) {
    errors.push(`Connection reverse portal mismatch: ${connection.id}`);
  }
}

for (const start of OUTDOOR_SPACES) {
  for (const target of OUTDOOR_SPACES) {
    if (start.id === target.id) continue;
    if (!findSpaceRoute(OUTDOOR_SPACES, SPACE_CONNECTIONS, start.id, target.id)) {
      errors.push(`No world route from ${start.id} to ${target.id}`);
    }
  }
}

for (const startSceneId of Object.keys(SCENES)) {
  for (const targetSceneId of Object.keys(SCENES)) {
    if (startSceneId === targetSceneId) continue;
    const route = findSceneRoute(SCENES, startSceneId, targetSceneId);
    if (!route) {
      errors.push(`No resident route from ${startSceneId} to ${targetSceneId}`);
      continue;
    }
    for (const step of route) {
      const source = SCENES[step.fromSceneId];
      const portal = source.portals.find(item => item.id === step.portalId);
      if (!portal || portal.targetScene !== step.toSceneId) {
        errors.push(`Resident route contains invalid portal: ${step.fromSceneId}/${step.portalId}`);
      }
    }
  }
}

for (const [resourceId, resource] of Object.entries(RESOURCE_DEFS)) {
  if (resource.id !== resourceId) errors.push(`Resource id does not match its registry key: ${resourceId}`);
  if (!ITEMS[resource.itemId]) errors.push(`Resource yields an unknown item: ${resourceId}/${resource.itemId}`);
  if (!Number.isInteger(resource.yield) || resource.yield < 1) {
    errors.push(`Resource has an invalid yield: ${resourceId}`);
  }
  if (resource.regrowSeconds !== null && (!Number.isFinite(resource.regrowSeconds) || resource.regrowSeconds <= 0)) {
    errors.push(`Resource has an invalid regrowth duration: ${resourceId}`);
  }
}

const resourceSpawnIds = new Set();
for (const spawn of RESOURCE_SPAWNS) {
  if (resourceSpawnIds.has(spawn.id)) errors.push(`Duplicate resource node id: ${spawn.id}`);
  resourceSpawnIds.add(spawn.id);
  if (!RESOURCE_DEFS[spawn.resourceId]) { errors.push(`Resource node uses an unknown definition: ${spawn.id}/${spawn.resourceId}`); continue; }
  const scene = SCENES[spawn.sceneId];
  if (!scene) { errors.push(`Resource node scene does not exist: ${spawn.id}/${spawn.sceneId}`); continue; }
  if (!isWalkable(spawn, scene)) errors.push(`Resource node is not on walkable ground: ${spawn.sceneId}/${spawn.id}`);
}

const transferSource = createInventory('validation:source', 2);
const transferTarget = createInventory('validation:target', 2);
addItem(transferSource, 'fish_raw', 2);
if (transferItems(transferSource, transferTarget, 'fish_raw', 2) !== 2 || getItemCount(transferSource, 'fish_raw') !== 0 || getItemCount(transferTarget, 'fish_raw') !== 2) errors.push('Inventory transfer did not move a complete item stack.');
const fishSpawn = RESOURCE_SPAWNS.find(spawn => spawn.resourceId === 'fish_trap');
const fishNode = createResourceNode(fishSpawn.resourceId, fishSpawn);
const fishInventory = createInventory('validation:fish', 2);
if (harvestResourceNode(fishNode, fishInventory) !== RESOURCE_DEFS.fish_trap.yield || !fishNode.collected) errors.push('Renewable fish resource did not harvest into inventory.');
updateResourceNodes([fishNode], RESOURCE_DEFS.fish_trap.regrowSeconds);
if (fishNode.collected || fishNode.regrowRemaining !== null) errors.push('Renewable resource did not regrow after its configured interval.');
const ironSpawn = RESOURCE_SPAWNS.find(spawn => spawn.resourceId === 'iron_ore_cache');
const ironNode = createResourceNode(ironSpawn.resourceId, ironSpawn);
const ironInventory = createInventory('validation:iron', 2);
harvestResourceNode(ironNode, ironInventory);
updateResourceNodes([ironNode], 24 * 60 * 60);
if (!ironNode.collected) errors.push('Finite iron supply unexpectedly regenerated.');

const clock = createWorldClock({ dayIndex: 3, minuteOfDay: 1430, timeScale: 1, season: 'summer' });
advanceWorldClock(clock, 20);
if (clock.dayIndex !== 4 || Math.abs(clock.minuteOfDay - 10) > 1e-6 || getTimeModeIndex(clock) !== 2 || formatWorldTime(clock) !== '00:10') {
  errors.push('World clock did not advance across midnight consistently.');
}

const weather = createWeatherState({ type: 'clear', intensity: 0, remainingMinutes: 1 });
if (!advanceWeather(weather, 1, () => 0.01) || weather.type !== 'cloudy' || weather.remainingMinutes <= 0) {
  errors.push('Weather did not transition after its configured duration.');
}
if (getResourceYield('fish_trap', 2, { type: 'windy', intensity: 1 }) !== 1
  || getResourceGrowthRate('wheat_plot', { type: 'rain', intensity: 1 }) <= 1
  || !isAdverseWeather('fog')) {
  errors.push('Weather did not affect resource yield, growth or outdoor behavior.');
}

const needProfile = { hunger: 1, energy: 1, social: 1, comfort: 1, safety: 1 };
if (chooseResidentNeedAction(
  { hunger: 85, energy: 80, social: 20, comfort: 80, safety: 90 },
  needProfile,
  { foodStock: 1 }
) !== 'eat') errors.push('Resident Utility AI did not choose an available meal for high hunger.');
if (chooseResidentNeedAction(
  { hunger: 20, energy: 35, social: 20, comfort: 80, safety: 90 },
  needProfile
) !== 'rest') errors.push('Resident Utility AI did not choose rest when energy is depleted.');
if (chooseResidentNeedAction(
  { hunger: 95, energy: 10, social: 90, comfort: 20, safety: 20 },
  needProfile,
  { foodStock: 1, adverseWeather: true }
) !== 'shelter') errors.push('Resident Utility AI did not prioritize shelter in unsafe weather.');
const needState = { hunger: 20, energy: 35, social: 60, comfort: 50, safety: 50 };
advanceResidentNeeds(needState, needProfile, { gameMinutes: 60, resting: true, indoor: true, socializing: true });
if (needState.energy <= 35 || needState.social >= 60 || needState.comfort <= 50 || needState.safety <= 50) {
  errors.push('Resident needs did not respond to rest, shelter and social contact.');
}
if (!ITEMS.prepared_meal || ITEMS.prepared_meal.category !== 'food') errors.push('Prepared meal is missing from the item catalog.');

const relationship = createRelationshipState();
advanceRelationship(relationship, 60, { socializing: true });
applyRelationshipEvent(relationship, 'trade_completed');
if (relationship.familiarity <= 0 || relationship.affinity <= 0 || relationship.trust <= 0 || relationship.commercialCredit <= 0) {
  errors.push('Resident relationship dimensions did not respond to real interaction events.');
}
applyRelationshipEvent(relationship, 'trade_failed', 10);
if (Object.values(relationship).some(value => value < 0 || value > 100)) {
  errors.push('Resident relationship values escaped their normalized range.');
}

const productionInventory = createInventory('building:windmill_mill');
addItem(productionInventory, 'wheat_grain', 2);
const productionJobs = [];
const productionJob = startProductionJob(productionJobs, 'windmill_flour', productionInventory, 'validator-mill-job');
if (!productionJob || getItemCount(productionInventory, 'wheat_grain') !== 0) {
  errors.push('Mill production did not atomically consume its wheat inputs.');
}
const completedProduction = advanceProductionJobs(productionJobs, { windmill_mill: productionInventory }, 30);
if (completedProduction.length !== 1 || getItemCount(productionInventory, 'flour') !== 1 || productionJobs.length !== 0) {
  errors.push('Mill production did not produce and store flour after its game-time duration.');
}

const innProductionInventory = createInventory('building:seabreeze_inn');
addItem(innProductionInventory, 'fish_raw', 1);
addItem(innProductionInventory, 'flour', 1);
const innProductionJobs = [];
if (!startProductionJob(innProductionJobs, 'inn_meal', innProductionInventory, 'validator-inn-job')) {
  errors.push('Inn meal production did not accept available fish and flour.');
}
const completedMeals = advanceProductionJobs(innProductionJobs, { seabreeze_inn: innProductionInventory }, 20);
if (completedMeals.length !== 1 || getItemCount(innProductionInventory, 'prepared_meal') !== 2) {
  errors.push('Inn meal production did not turn fish and flour into two meals.');
}

const economy = createEconomyState();
const buyerInventory = createInventory('player');
const sellerInventory = createInventory('building:fish_market');
addItem(sellerInventory, 'fish_raw', 2);
const trade = executeTrade(economy, {
  buyerWalletId: 'player',
  sellerWalletId: 'building:fish_market',
  buyerInventory,
  sellerInventory,
  itemId: 'fish_raw',
  quantity: 1,
  unitPrice: 12,
  context: { dayIndex: 0, minuteOfDay: 540 }
});
if (!trade || getItemCount(buyerInventory, 'fish_raw') !== 1 || getItemCount(sellerInventory, 'fish_raw') !== 1
  || getWalletBalance(economy, 'player') !== 68 || getWalletBalance(economy, 'building:fish_market') !== 142) {
  errors.push('Atomic fish market trade did not update both inventories and wallets.');
}
const failedTrade = executeTrade(economy, {
  buyerWalletId: 'player',
  sellerWalletId: 'building:fish_market',
  buyerInventory,
  sellerInventory,
  itemId: 'fish_raw',
  quantity: 1,
  unitPrice: 100,
  context: { dayIndex: 0, minuteOfDay: 541 }
});
if (failedTrade || getItemCount(buyerInventory, 'fish_raw') !== 1 || getItemCount(sellerInventory, 'fish_raw') !== 1
  || getWalletBalance(economy, 'player') !== 68) {
  errors.push('Failed trade changed inventory or wallet state.');
}
const restoredEconomy = createEconomyState();
restoreEconomy(restoredEconomy, serializeEconomy(economy));
if (restoredEconomy.ledger.length !== 1 || getWalletBalance(restoredEconomy, 'player') !== 68) {
  errors.push('Economy ledger or wallets did not survive serialization.');
}

const supplyWorld = {
  inventories: createInventoryRegistry({ residentIds: ['finn', 'orin', 'mara'], buildingIds: Object.keys(BUILDINGS) }),
  economy: createEconomyState(),
  resourceNodes: RESOURCE_SPAWNS.map(spawn => createResourceNode(spawn.resourceId, spawn)),
  weatherState: { type: 'rain' },
  worldClock: createWorldClock(),
  productionJobs: [],
  nextProductionJobId: 1
};
const finnCargo = supplyWorld.inventories.residents.finn;
const supplyMarket = supplyWorld.inventories.buildings.fish_market;
if (planResidentWork(supplyWorld, 'finn', 'morning') || planResidentWork(supplyWorld, 'orin', 'morning')) {
  errors.push('Weather did not suspend outdoor supply actions.');
}
supplyWorld.weatherState.type = 'clear';
const fishingWork = planResidentWork(supplyWorld, 'finn', 'morning');
const atWork = (id, action) => ({
  x: SCENES[action.sceneId].pois[action.poiId].x, y: SCENES[action.sceneId].pois[action.poiId].y,
  id, workId: action.id, sceneId: action.sceneId, currentPoiId: action.poiId,
  targetSceneId: action.sceneId, targetPoiId: action.poiId, isMoving: false
});
const finnFishing = atWork('finn', fishingWork);
if (!performResidentWork(supplyWorld, finnFishing, 'morning')
  || getItemCount(finnCargo, 'fish_raw') !== 2 || getItemCount(supplyMarket, 'fish_raw') !== 0
  || supplyWorld.economy.ledger.length !== 0 || performResidentWork(supplyWorld, finnFishing, 'morning')) {
  errors.push('Fishing bypassed the cargo inventory or a stale fishing action repeated.');
}
const fishDelivery = planResidentWork(supplyWorld, 'finn', 'morning');
const finnDelivering = atWork('finn', fishDelivery);
if (performResidentWork(supplyWorld, { ...finnDelivering, x: finnDelivering.x - 0.20 }, 'morning')
  || performResidentWork(supplyWorld, finnDelivering, 'night') || supplyWorld.economy.ledger.length !== 0) {
  errors.push('Fish delivery settled before physical arrival or after the market closed.');
}
supplyWorld.economy.wallets['building:fish_market'].balance = 0;
if (performResidentWork(supplyWorld, finnDelivering, 'morning') || getItemCount(finnCargo, 'fish_raw') !== 2) {
  errors.push('Insufficient funds changed the cargo instead of delaying delivery.');
}
supplyWorld.economy.wallets['building:fish_market'].balance = 7;
if (!performResidentWork(supplyWorld, finnDelivering, 'morning') ||
  getItemCount(finnCargo, 'fish_raw') !== 1 || getItemCount(supplyMarket, 'fish_raw') !== 1 ||
  supplyWorld.economy.ledger[0]?.poiId !== 'ice_storage') {
  errors.push('Fish market did not settle one unit at the storage workstation.');
}

transferItems(finnCargo, supplyWorld.inventories.player, 'fish_raw', 1);
supplyWorld.economy.wallets['building:fish_market'].balance = 50;
updateResourceNodes(supplyWorld.resourceNodes, 900);
if (planResidentWork(supplyWorld, 'finn', 'morning')?.kind !== 'harvest') {
  errors.push('Fish market with one unit of stock did not plan to refill toward its target.');
}
addItem(supplyMarket, 'fish_raw', 5);
if (planResidentWork(supplyWorld, 'finn', 'morning')) {
  errors.push('Fish market planned to keep stocking after reaching its target.');
}

const innWallet = supplyWorld.economy.wallets['building:seabreeze_inn'];
const supplyMill = supplyWorld.inventories.buildings.windmill_mill;
addItem(supplyMill, 'flour', 1);
innWallet.balance = 13;
if (planResidentWork(supplyWorld, 'mara', 'morning')) {
  errors.push('Inn planned a raw ingredient purchase without funds for the full missing batch.');
}
innWallet.balance = 14;
const fishPurchase = planResidentWork(supplyWorld, 'mara', 'morning');
if (fishPurchase?.kind !== 'buy' || fishPurchase.itemId !== 'fish_raw'
  || performResidentWork(supplyWorld, atWork('mara', fishPurchase), 'night')) {
  errors.push('Funded inn purchase did not plan correctly or could settle when the seller was closed.');
}

for (const [residentId, lines] of Object.entries(RESIDENT_WORK_LINES)) {
  if (!RESIDENT_DEFS.some(resident => resident.id === residentId)) errors.push('Unknown worker: ' + residentId);
  for (const line of lines) {
    const building = BUILDINGS[line.buildingId];
    const interior = SCENES[building?.interiorSceneId || building?.exteriorSceneId];
    if (!interior?.pois[line.deliveryPoiId] || !ITEMS[line.itemId] ||
        !Number.isInteger(line.stockTarget) || line.stockTarget <= 0) {
      errors.push('Invalid work stock target: ' + residentId + '/' + line.buildingId + '/' + line.itemId);
      continue;
    }
    const recipe = PRODUCTION_RECIPES[line.recipeId];
    if (line.recipeId) {
      const station = building.workstations.find(candidate => candidate.id === recipe?.workstationId);
      if (recipe?.buildingId !== building.id || !interior.pois[station?.hotspotId] || !recipe.outputs[line.itemId]) {
        errors.push('Invalid work recipe location or output: ' + line.recipeId);
      }
    }
    const inputs = Object.keys(recipe?.inputs ?? { [line.itemId]: 1 });
    if (inputs.length !== Object.keys(line.sources).length || inputs.some(itemId => !line.sources[itemId])) {
      errors.push('Work sources do not match the required inputs: ' + residentId + '/' + line.itemId);
    }
    for (const [itemId, source] of Object.entries(line.sources)) {
      if (source.harvest) {
        const node = RESOURCE_SPAWNS.find(candidate => candidate.id === source.harvest.nodeId);
        const poi = SCENES[node?.sceneId]?.pois[source.harvest.poiId];
        if (!poi || RESOURCE_DEFS[node.resourceId]?.itemId !== itemId ||
            Math.hypot(node.x - poi.x, node.y - poi.y) + 0.026 > node.radius) {
          errors.push('Work harvest cannot collect the configured item at its POI: ' + residentId + '/' + itemId);
        }
      } else {
        const purchase = source.purchase;
        const seller = BUILDINGS[purchase?.buildingId];
        if (!SCENES[seller?.interiorSceneId || seller?.exteriorSceneId]?.pois[purchase?.poiId] || seller.id === building.id ||
            !Number.isInteger(purchase.unitPrice) || purchase.unitPrice < 0) {
          errors.push('Invalid work purchase: ' + residentId + '/' + itemId);
        }
      }
    }
  }
}

const entityStore = createWorldEntityStore();
const validationSlime = { id: 'validation:slime', entityType: 'creature', speciesId: 'slime', sceneId: 'coast' };
entityStore.replace(() => false, [fishNode, validationSlime]);
if (entityStore.list(entity => entity.entityType === 'resource-node').length !== 1
  || entityStore.list(entity => entity.entityType === 'creature' && entity.speciesId === 'slime').length !== 1) {
  errors.push('World entity store did not expose typed resource and creature views.');
}
entityStore.replace(entity => entity.entityType === 'resource-node', [{ ...fishNode, id: 'validation:fish-replacement' }]);
if (entityStore.get(validationSlime.id) !== validationSlime || entityStore.list().length !== 2) {
  errors.push('Replacing one world entity type removed an unrelated entity.');
}

for (const [itemId, item] of Object.entries(ITEMS)) {
  if (item.id !== itemId) errors.push(`Item id does not match its registry key: ${itemId}`);
  if (!Number.isInteger(item.maxStack) || item.maxStack < 1) {
    errors.push(`Item has an invalid stack limit: ${itemId}`);
  }
  if (!Number.isFinite(item.weight) || item.weight < 0) {
    errors.push(`Item has an invalid weight: ${itemId}`);
  }
  if (!Number.isFinite(item.baseValue) || item.baseValue < 0) {
    errors.push(`Item has an invalid base value: ${itemId}`);
  }
  if (item.effect?.type === 'heal' && (!Number.isFinite(item.effect.amount) || item.effect.amount <= 0)) {
    errors.push(`Healing item has an invalid effect amount: ${itemId}`);
  }
}

for (const building of Object.values(BUILDINGS)) {
  const exterior = SCENES[building.exteriorSceneId];
  const interior = building.interiorSceneId ? SCENES[building.interiorSceneId] : null;

  if (!exterior) errors.push(`Building exterior scene does not exist: ${building.id}/${building.exteriorSceneId}`);
  if (!exterior?.pois?.[building.exteriorPoiId]) {
    errors.push(`Building exterior POI does not exist: ${building.id}/${building.exteriorPoiId}`);
  }

  if (building.exteriorOnly) {
    if (building.interiorSceneId || building.entrancePortalId) {
      errors.push(`Exterior-only building must not define an interior or entrance: ${building.id}`);
    }
  } else {
    const entrance = exterior?.portals.find(portal => portal.id === building.entrancePortalId);
    const exit = interior?.portals.find(portal =>
      portal.kind === 'exit' && portal.targetScene === building.exteriorSceneId
    );
    if (!interior) errors.push(`Building interior scene does not exist: ${building.id}/${building.interiorSceneId}`);
    if (!entrance || entrance.targetScene !== building.interiorSceneId || entrance.buildingId !== building.id) {
      errors.push(`Building entrance does not match its definition: ${building.id}/${building.entrancePortalId}`);
    }
    if (interior && (interior.buildingId !== building.id || interior.exteriorSceneId !== building.exteriorSceneId)) {
      errors.push(`Building interior ownership does not match: ${building.id}/${building.interiorSceneId}`);
    }
    if (!exit) errors.push(`Building interior has no return exit: ${building.id}/${building.interiorSceneId}`);
  }

  for (const modeId of building.opening.openModes) {
    if (!TIME_MODES.some(mode => mode.id === modeId)) {
      errors.push(`Building uses an unknown opening mode: ${building.id}/${modeId}`);
    }
  }

  for (const service of building.services) {
    if (!['available', 'planned'].includes(service.status)) {
      errors.push(`Building service has an invalid status: ${building.id}/${service.id}`);
    }
  }

  for (const workstation of building.workstations) {
    const hotspot = interior?.hotspots.find(item => item.id === workstation.hotspotId);
    if (!hotspot || hotspot.workstationId !== workstation.id) {
      errors.push(`Building workstation hotspot does not match: ${building.id}/${workstation.id}`);
    }
    if (workstation.status !== 'inspectable') {
      errors.push(`Building workstation has an unsupported runtime status: ${building.id}/${workstation.id}`);
    }
  }
  if (building.storageWorkstationId && !building.workstations.some(item => item.id === building.storageWorkstationId)) {
    errors.push(`Building storage workstation is not registered: ${building.id}/${building.storageWorkstationId}`);
  }
}

for (const scene of Object.values(SCENES)) {
  for (const hotspot of scene.hotspots || []) {
    if (hotspot.buildingId) {
      const building = BUILDINGS[hotspot.buildingId];
      if (!building || building.exteriorSceneId !== scene.id || building.exteriorPoiId !== hotspot.id) {
        errors.push(`Building exterior hotspot does not match its definition: ${scene.id}/${hotspot.id}`);
      }
    }
    if (!hotspot.workstationId) continue;
    const building = Object.values(BUILDINGS).find(item => item.interiorSceneId === scene.id);
    const workstation = building?.workstations.find(item =>
      item.id === hotspot.workstationId && item.hotspotId === hotspot.id
    );
    if (!workstation) errors.push(`Unregistered workstation hotspot: ${scene.id}/${hotspot.id}`);
  }
}

for (const resident of RESIDENT_DEFS) {
  const homeScene = SCENES[resident.homeScene];
  if (!homeScene) {
    errors.push(`Resident home scene does not exist: ${resident.id}/${resident.homeScene}`);
    continue;
  }
  if (!homeScene.pois?.[resident.homePoi]) {
    errors.push(`Resident home POI does not exist: ${resident.id}/${resident.homePoi}`);
  }
  const workScene = SCENES[resident.workScene];
  if (!workScene || !workScene.pois?.[resident.workPoi]) {
    errors.push(`Resident work location does not exist: ${resident.id}/${resident.workScene}/${resident.workPoi}`);
  }
  if (!resident.initialNeeds || ['hunger', 'energy', 'social', 'comfort', 'safety'].some(key => !Number.isFinite(resident.initialNeeds[key]) || resident.initialNeeds[key] < 0 || resident.initialNeeds[key] > 100)) {
    errors.push(`Resident initial needs are invalid: ${resident.id}`);
  }
  for (const [scheduleId, schedule] of Object.entries(resident.schedule)) {
    const targetScene = SCENES[schedule.sceneId];
    if (!targetScene) {
      errors.push(`Resident schedule scene does not exist: ${resident.id}/${scheduleId}/${schedule.sceneId}`);
      continue;
    }
    const poiIds = schedule.poiIds || (schedule.poiId ? [schedule.poiId] : []);
    for (const poiId of poiIds) {
      if (!targetScene.pois?.[poiId]) {
        errors.push(`Resident schedule POI does not exist: ${resident.id}/${scheduleId}/${poiId}`);
      }
    }
    if (!findSceneRoute(SCENES, resident.homeScene, schedule.sceneId)) {
      errors.push(`Resident cannot route from home to schedule: ${resident.id}/${scheduleId}`);
    }
  }
}

const requiredResidentIds = ['lina', 'horn', 'mara', 'garrick', 'barton', 'finn', 'orin', 'nia'];
const registeredResidentIds = RESIDENT_DEFS.map(resident => resident.id);
if (registeredResidentIds.length !== requiredResidentIds.length || requiredResidentIds.some(id => !registeredResidentIds.includes(id))) {
  errors.push('The first eight core residents are not fully registered.');
}

for (const warning of warnings) console.warn(`[world warning] ${warning}`);
for (const error of errors) console.error(`[world error] ${error}`);

if (errors.length) {
  console.error(`World runtime validation failed with ${errors.length} error(s).`);
  process.exitCode = 1;
} else {
  console.log(
    `World runtime valid: ${OUTDOOR_SPACES.length} outdoor scenes, ${Object.keys(INTERIOR_SCENES).length} interiors, ${Object.keys(BUILDINGS).length} buildings, ${Object.keys(ITEMS).length} items, ${Object.keys(RESOURCE_DEFS).length} resource definitions, ${RESOURCE_SPAWNS.length} resource nodes, ${SPACE_CONNECTIONS.length} outdoor connections; all resource nodes, POIs, building links and resident routes reachable.`
  );
}

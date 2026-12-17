import { SCENES } from '../../config/scenes.js';
import { BUILDINGS } from '../definitions/buildings.js';
import { ITEMS } from '../definitions/items.js';
import { RESIDENT_WORK_LINES } from '../definitions/resident-work.js';
import { RESOURCE_DEFS } from '../definitions/resources.js';
import { canAddItems, getItemCount, transferItems } from '../entities/inventory.js';
import { harvestResourceNode } from '../entities/resource-nodes.js';
import { isBuildingOpen } from '../queries/buildings.js';
import { executeTrade, getWalletBalance } from './economy.js';
import { awaitingTraveler } from './commissions.js';
import { getProductionRecipe, isProductionStationBusy, startProductionJob } from './production.js';
import { getHarborManifest, receiveHarborManifest, recordSupplyContribution } from './town-life.js';
import { getResourceYield, isAdverseWeather } from './weather.js';

function createWork(line, kind, itemId, sceneId, poiId, details) {
  const { buildingId, recipeId } = line;
  return {
    id: [buildingId, recipeId || line.itemId, kind, itemId].join(':'),
    kind, buildingId, itemId, sceneId, poiId, ...details
  };
}

function planDelivery(world, residentId, line, cargo, timeMode) {
  const building = BUILDINGS[line.buildingId];
  if (!isBuildingOpen(building, timeMode)) return null;
  const inventory = world.inventories.buildings[building.id];
  for (const [itemId, source] of Object.entries(line.sources)) {
    const carried = getItemCount(cargo, itemId);
    if (!carried) continue;
    const forSale = source.salePrice !== undefined;
    const quantity = forSale ? 1 : carried;
    if (!canAddItems(inventory, itemId, quantity)) continue;
    if (forSale && (getItemCount(inventory, itemId) >= line.stockTarget ||
        getWalletBalance(world.economy, inventory.id) < source.salePrice)) continue;
    const name = ITEMS[itemId].name;
    const kind = forSale ? 'sell' : 'unload';
    return createWork(line, kind, itemId, building.interiorSceneId || building.exteriorSceneId, line.deliveryPoiId, {
      quantity,
      buyer: inventory.id, seller: 'resident:' + residentId, unitPrice: source.salePrice,
      activity: '把' + name + '送往' + building.name
    });
  }
  return null;
}

function planAcquisition(world, line, itemId, source, cargo, timeMode) {
  if (awaitingTraveler(world, line.buildingId, itemId)) return null;
  const destination = world.inventories.buildings[line.buildingId];
  const name = ITEMS[itemId].name;
  if (source.harvest) {
    const node = world.resourceNodes.find(resource => resource.id === source.harvest.nodeId);
    if (node && !node.collected && (SCENES[node.sceneId].type === 'interior' || !isAdverseWeather(world.weatherState.type))) {
      const definition = RESOURCE_DEFS[node.resourceId];
      const quantity = getResourceYield(definition.id, definition.yield, world.weatherState);
      const fits = canAddItems(cargo, itemId, quantity)
        && canAddItems(destination, itemId, source.salePrice === undefined ? quantity : 1);
      const funded = source.salePrice === undefined || getWalletBalance(world.economy, destination.id) >= source.salePrice;
      if (fits && funded) return createWork(line, 'harvest', itemId, node.sceneId, source.harvest.poiId, {
        node, activity: '去采集' + name
      });
    }
  }

  if (!source.purchase) return null;
  const { buildingId, poiId, unitPrice } = source.purchase;
  const seller = BUILDINGS[buildingId];
  const stock = world.inventories.buildings[buildingId];
  if (!isBuildingOpen(seller, timeMode) || getItemCount(stock, itemId) < 1 ||
      getWalletBalance(world.economy, destination.id) < unitPrice ||
      !canAddItems(cargo, itemId, 1) || !canAddItems(destination, itemId, 1)) return null;
  return createWork(line, 'buy', itemId, seller.interiorSceneId || seller.exteriorSceneId, poiId, {
    buyer: destination.id, seller: stock.id, sellerBuildingId: buildingId,
    supplier: seller.operator?.residentId, quantity: 1, unitPrice,
    activity: '去' + seller.name + '采购' + name
  });
}

function planRestock(world, line, cargo, timeMode) {
  const building = BUILDINGS[line.buildingId];
  const inventory = world.inventories.buildings[building.id];
  if (!isBuildingOpen(building, timeMode) || getItemCount(inventory, line.itemId) >= line.stockTarget) return [];
  if (Object.keys(line.sources).some(itemId => getItemCount(cargo, itemId) > 0)) return [];

  const recipe = line.recipeId ? getProductionRecipe(line.recipeId) : null;
  if (recipe && isProductionStationBusy(world.productionJobs, recipe)) return [];
  const missing = recipe
    ? Object.entries(recipe.inputs)
      .map(([itemId, quantity]) => ({ itemId, quantity: quantity - getItemCount(inventory, itemId) }))
      .filter(input => input.quantity > 0)
    : [{ itemId: line.itemId, quantity: 1 }];

  if (recipe && !missing.length) {
    const station = building.workstations.find(candidate => candidate.id === recipe.workstationId);
    return [createWork(line, 'produce', line.itemId, building.interiorSceneId, station.hotspotId, {
      recipe, activity: recipe.name
    })];
  }

  // Check the cost of all missing ingredients before buying any of them.
  const batchCost = missing.reduce((total, { itemId, quantity }) =>
    total + quantity * (line.sources[itemId].harvest ? 0 : line.sources[itemId].purchase?.unitPrice ?? 0), 0);
  if (batchCost > 0 && getWalletBalance(world.economy, inventory.id) < batchCost) return [];
  return missing.map(({ itemId }) =>
    planAcquisition(world, line, itemId, line.sources[itemId], cargo, timeMode)
  ).filter(Boolean);
}

export function hasResidentWorkCargo(world, residentId) {
  const lines = RESIDENT_WORK_LINES[residentId];
  if (!lines) return false;
  const cargo = world.inventories.residents[residentId];
  return lines.some(line => Object.keys(line.sources).some(itemId => getItemCount(cargo, itemId) > 0));
}

export function planResidentWorkOptions(world, residentId, timeMode) {
  if (residentId === 'barton') {
    const manifest = getHarborManifest(world, timeMode);
    return manifest ? [{
      id: 'port:receive', kind: 'receive', sceneId: 'old_pier', poiId: 'warehouse_door',
      activity: '到港口仓库验收商船货物', manifest
    }] : [];
  }
  const lines = RESIDENT_WORK_LINES[residentId];
  if (!lines) return [];
  const cargo = world.inventories.residents[residentId];
  const deliveries = lines.map(line => planDelivery(world, residentId, line, cargo, timeMode)).filter(Boolean);
  if (deliveries.length) return deliveries;
  return lines.flatMap(line => planRestock(world, line, cargo, timeMode));
}

export function planResidentWork(world, residentId, timeMode) {
  return planResidentWorkOptions(world, residentId, timeMode)[0] || null;
}

export function performResidentWork(world, resident, timeMode) {
  if (!resident.workId || resident.isMoving || resident.sceneId !== resident.targetSceneId ||
      resident.currentPoiId !== resident.targetPoiId) return null;
  const poi = SCENES[resident.sceneId].pois?.[resident.currentPoiId];
  if (!poi || Math.hypot(poi.x - resident.x, poi.y - resident.y) > 0.026) return null;
  const action = planResidentWorkOptions(world, resident.id, timeMode).find(option => option.id === resident.workId);
  if (!action || action.sceneId !== resident.sceneId ||
      action.poiId !== resident.currentPoiId) return null;

  if (action.kind === 'receive') {
    receiveHarborManifest(world, action.manifest);
    return { message: '核对了海峡商船货单，补给已验收入仓。' };
  }

  const { itemId, quantity } = action;
  const name = ITEMS[itemId].name;
  const { buildings, residents } = world.inventories;
  const cargo = residents[resident.id];
  const destination = buildings[action.buildingId];

  if (action.kind === 'harvest') {
    const { node } = action;
    if (Math.hypot(node.x - resident.x, node.y - resident.y) > node.radius) return null;
    const harvested = harvestResourceNode(node, cargo, world.weatherState);
    return harvested ? { message: '收获了 ' + harvested + ' 份' + name + '，已装入随身背包。' } : null;
  }
  if (action.kind === 'unload') {
    const delivered = transferItems(cargo, destination, itemId, quantity);
    return delivered ? { message: '把 ' + delivered + ' 份' + name + '运入了' + BUILDINGS[action.buildingId].name + '库存。' } : null;
  }
  if (action.kind === 'produce') {
    const { recipe } = action;
    const job = startProductionJob(world.productionJobs, recipe.id, destination, recipe.id + '-' + world.nextProductionJobId);
    if (!job) return null;
    world.nextProductionJobId += 1;
    return { message: '开始' + recipe.name + '，原料已从工作站库存扣除。' };
  }

  const selling = action.kind === 'sell';
  const trade = executeTrade(world.economy, {
    buyerWalletId: action.buyer,
    sellerWalletId: action.seller,
    buyerInventory: selling ? destination : cargo,
    sellerInventory: selling ? cargo : buildings[action.sellerBuildingId],
    itemId, quantity, unitPrice: action.unitPrice,
    context: {
      dayIndex: world.worldClock.dayIndex, minuteOfDay: world.worldClock.minuteOfDay,
      residentId: resident.id, sceneId: resident.sceneId, poiId: resident.currentPoiId
    }
  });
  if (!trade) return null;
  recordSupplyContribution(world, trade);
  return selling
    ? { message: '交付了 ' + quantity + ' 份' + name + '，收到 ' + trade.total + ' 风贝。' }
    : { message: '买到 ' + quantity + ' 份' + name + '，已装入随身背包。', supplier: action.supplier };
}

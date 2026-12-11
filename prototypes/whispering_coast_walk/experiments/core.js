export const ITEM_DEFS = {
  fish_raw: { id: 'fish_raw', name: '鲜鱼', maxStack: 99, baseValue: 4 },
  wheat: { id: 'wheat', name: '小麦', maxStack: 99, baseValue: 2 },
  flour: { id: 'flour', name: '面粉', maxStack: 99, baseValue: 4 },
  bread: { id: 'bread', name: '面包', maxStack: 99, baseValue: 7 },
  herb: { id: 'herb', name: '风铃草', maxStack: 99, baseValue: 3 },
  wood: { id: 'wood', name: '木料', maxStack: 99, baseValue: 3 }
};
export const RECIPES = {
  mill_flour: { id: 'mill_flour', name: '磨制面粉', building: 'windmill', inputs: { wheat: 3 }, outputs: { flour: 2 }, duration: 30 },
  bake_bread: { id: 'bake_bread', name: '烘焙面包', building: 'inn', inputs: { flour: 2 }, outputs: { bread: 3 }, duration: 20 }
};
const copy = value => JSON.parse(JSON.stringify(value));
const own = (record, key) => Object.hasOwn(record, key) ? record[key] : undefined;
const isRecord = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

export function createInventory(id, capacity = 40, items = {}) {
  return { id, capacity, items: copy(items) };
}
export function inventoryCount(inventory, itemId) { return own(inventory.items, itemId) ?? 0; }
export function inventoryUsed(inventory) { return Object.values(inventory.items).reduce((sum, n) => sum + n, 0); }
export function addItem(inventory, itemId, quantity) {
  if (!Number.isInteger(quantity) || quantity <= 0) return { ok: false, reason: 'quantity-must-be-positive-integer', moved: 0 };
  if (!own(ITEM_DEFS, itemId)) return { ok: false, reason: 'unknown-item', moved: 0 };
  if (inventoryUsed(inventory) + quantity > inventory.capacity) return { ok: false, reason: 'inventory-capacity-exceeded', moved: 0 };
  if (inventoryCount(inventory, itemId) + quantity > ITEM_DEFS[itemId].maxStack) return { ok: false, reason: 'stack-limit-exceeded', moved: 0 };
  inventory.items[itemId] = inventoryCount(inventory, itemId) + quantity;
  return { ok: true, moved: quantity };
}
export function removeItem(inventory, itemId, quantity) {
  if (!Number.isInteger(quantity) || quantity <= 0) return { ok: false, reason: 'quantity-must-be-positive-integer', moved: 0 };
  if (inventoryCount(inventory, itemId) < quantity) return { ok: false, reason: 'insufficient-items', moved: 0 };
  inventory.items[itemId] -= quantity;
  if (inventory.items[itemId] === 0) delete inventory.items[itemId];
  return { ok: true, moved: quantity };
}
export function transferItems(source, target, itemId, quantity) {
  if (source === target) return { ok: false, reason: 'same-inventory', moved: 0 };
  const targetCopy = copy(target);
  const add = addItem(targetCopy, itemId, quantity);
  if (!add.ok) return add;
  const remove = removeItem(source, itemId, quantity);
  if (!remove.ok) return remove;
  target.items = targetCopy.items;
  return { ok: true, moved: quantity };
}

export function createWorld() {
  const resident = (id, name, role, personality, location, money, items, needs) => ({
    id,
    profile: { name, role, personality, background: '', skills: [], values: [], home: location, workplace: location },
    state: {
      location, money, inventory: createInventory(id + ':inventory', 40, items),
      needs: { hunger: 25, energy: 80, social: 35, ...needs },
      currentActivityId: null, currentGoal: 'live-a-stable-life'
    },
    memory: []
  });
  return {
    schemaVersion: 1, revision: 0,
    clock: { day: 1, minute: 480, elapsedMinutes: 0, season: 'summer', timeScale: 1 },
    weather: { type: 'clear', intensity: 0 },
    worldInfo: {
      name: '风车港', premise: '依靠海港、农田和磨坊生活的沿海小镇',
      laws: ['交易必须双方同意', '物品不能凭空产生', '居民只能知道自己观察或获知的信息']
    },
    spaces: {
      coast: { id: 'coast', position: { x: 65, y: 165 }, name: '风吟海岸', links: ['town'], tags: ['outdoor', 'gathering'] },
      harbor: { id: 'harbor', position: { x: 100, y: 205 }, name: '旧港码头', links: ['market', 'town'], tags: ['outdoor', 'fishing'] },
      market: { id: 'market', position: { x: 225, y: 195 }, name: '鱼市', links: ['harbor', 'town'], tags: ['outdoor', 'trade'] },
      town: { id: 'town', position: { x: 285, y: 140 }, name: '风车广场', links: ['coast', 'harbor', 'market', 'farm', 'inn'], tags: ['outdoor', 'social'] },
      farm: { id: 'farm', position: { x: 420, y: 85 }, name: '风车高地农田', links: ['town', 'mill'], tags: ['outdoor', 'farming'] },
      mill: { id: 'mill', position: { x: 545, y: 92 }, name: '风车磨坊', links: ['farm', 'inn'], tags: ['indoor', 'production'] },
      inn: { id: 'inn', position: { x: 485, y: 185 }, name: '海风旅馆', links: ['town', 'mill'], tags: ['indoor', 'food', 'rest'] }
    },
    residents: {
      fisher: resident('fisher', '老约翰', '渔民', '勤劳、谨慎、不善言辞', 'harbor', 32, { fish_raw: 4 }, { hunger: 30, energy: 75 }),
      merchant: resident('merchant', '玛拉', '商人', '精明、健谈、重视信用', 'market', 100, { wheat: 2, flour: 1 }, { hunger: 20, energy: 85 }),
      farmer: resident('farmer', '巴顿', '农夫', '踏实、乐观、愿意合作', 'farm', 45, { wheat: 8 }, { hunger: 35, energy: 70 }),
      innkeeper: resident('innkeeper', '妮娅', '旅馆老板', '热情、务实、善于倾听', 'inn', 75, { bread: 4 }, { hunger: 20, energy: 90 })
    },
    buildings: {
      windmill: { id: 'windmill', name: '风车磨坊', location: 'mill', inventory: createInventory('windmill:stock', 100, { wheat: 6 }), open: true, ownerId: 'farmer' },
      inn: { id: 'inn', name: '海风旅馆', location: 'inn', inventory: createInventory('inn:stock', 100, { flour: 2, bread: 4 }), open: true, ownerId: 'innkeeper' },
      fish_market: { id: 'fish_market', name: '旧港鱼市', location: 'market', inventory: createInventory('fish_market:stock', 100, { fish_raw: 5 }), open: true, ownerId: 'merchant' }
    },
    resources: {
      fish_spot: { id: 'fish_spot', itemId: 'fish_raw', location: 'harbor', stock: 8, maxStock: 8, regrowMinutes: 60, remainingMinutes: null },
      wheat_field: { id: 'wheat_field', itemId: 'wheat', location: 'farm', stock: 12, maxStock: 12, regrowMinutes: 120, remainingMinutes: null },
      herb_patch: { id: 'herb_patch', itemId: 'herb', location: 'coast', stock: 6, maxStock: 6, regrowMinutes: 30, remainingMinutes: null }
    },
    activities: {}, relationships: {}, conversations: {}, tradeOffers: {}, purchaseOrders: {},
    messages: [], events: [], eventSeq: 0, activitySeq: 0
  };
}

const relationshipEventTypes = {
  'residents-met': 'met',
  'conversation-completed': 'conversation',
  'trade-completed': 'trade_completed',
  'trade-failed': 'trade_failed'
};

export function publishEvent(world, type, payload = {}) {
  const event = {
    id: 'event-' + (++world.eventSeq), type,
    day: world.clock.day, minute: world.clock.minute, payload: copy(payload)
  };
  world.events.push(event);
  if (world.events.length > 300) world.events.shift();
  world.revision += 1;
  const relationshipType = own(relationshipEventTypes, type);
  if (relationshipType) {
    const [from, to] = payload.participants ?? [payload.sellerId, payload.buyerId];
    applyRelationshipEvent(world, from, to, relationshipType, 1, event.id);
  }
  return event;
}

export function createEventBus() {
  const listeners = new Map();
  const history = [];
  const failures = [];
  return {
    on(type, handler) {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type).add(handler);
      return () => listeners.get(type)?.delete(handler);
    },
    emit(type, payload = {}) {
      const event = { id: 'bus-' + (history.length + 1), type, payload: copy(payload) };
      history.push(event);
      const handlers = [...(listeners.get(type) ?? [])];
      if (type !== '*') handlers.push(...(listeners.get('*') ?? []));
      for (const handler of handlers) {
        try {
          handler(copy(event));
        } catch (error) {
          failures.push({ eventId: event.id, message: error instanceof Error ? error.message : String(error) });
        }
      }
      return event;
    },
    history: () => copy(history),
    failures: () => copy(failures)
  };
}
export function advanceClock(clock, minutes) {
  if (!Number.isFinite(minutes) || minutes < 0 || clock.elapsedMinutes + minutes > Number.MAX_SAFE_INTEGER - 1440) {
    throw new Error('minutes must be a non-negative duration within the supported clock range');
  }
  clock.elapsedMinutes += minutes;
  const absolute = clock.minute + minutes;
  clock.day += Math.floor(absolute / 1440);
  clock.minute = absolute % 1440;
  return clock;
}
export function formatClock(clock) {
  const hours = Math.floor(clock.minute / 60);
  const minutes = Math.floor(clock.minute % 60);
  return 'Day ' + clock.day + ' ' + String(hours).padStart(2, '0') + ':' + String(minutes).padStart(2, '0');
}
export function findSpacePath(spaces, startId, targetId) {
  if (!own(spaces, startId) || !own(spaces, targetId)) return null;
  const queue = [[startId]];
  const visited = new Set([startId]);
  while (queue.length) {
    const path = queue.shift();
    const current = path[path.length - 1];
    if (current === targetId) return path;
    for (const next of spaces[current].links || []) {
      if (!own(spaces, next) || visited.has(next)) continue;
      visited.add(next);
      queue.push([...path, next]);
    }
  }
  return null;
}
export function moveResident(world, residentId, targetLocation) {
  const actor = own(world.residents, residentId);
  if (!actor) return { ok: false, reason: 'unknown-resident' };
  if (!own(world.spaces, targetLocation)) return { ok: false, reason: 'unknown-location' };
  if (actor.state.currentActivityId) return { ok: false, reason: 'resident-is-busy' };
  const path = findSpacePath(world.spaces, actor.state.location, targetLocation);
  if (!path) return { ok: false, reason: 'destination-unreachable' };
  const from = actor.state.location;
  if (from === targetLocation) return { ok: true, path, location: targetLocation };
  actor.state.location = targetLocation;
  publishEvent(world, 'resident-moved', { residentId, from, to: targetLocation, path });
  return { ok: true, path, location: targetLocation };
}
export function observeWorld(world, residentId) {
  const actor = own(world.residents, residentId);
  if (!actor) throw new Error('unknown resident: ' + residentId);
  const location = actor.state.location;
  return {
    observer: { id: actor.id, name: actor.profile.name, role: actor.profile.role, location },
    time: formatClock(world.clock), weather: copy(world.weather),
    nearbyResidents: Object.values(world.residents)
      .filter(other => other.id !== actor.id && other.state.location === location)
      .map(other => ({ id: other.id, name: other.profile.name, role: other.profile.role, activity: other.state.currentActivityId ? 'working' : 'available' })),
    localBuildings: Object.values(world.buildings)
      .filter(building => building.location === location)
      .map(building => ({ id: building.id, name: building.name, open: building.open })),
    localResources: Object.values(world.resources)
      .filter(resource => resource.location === location)
      .map(resource => ({ id: resource.id, itemId: resource.itemId, available: resource.stock })),
    localTags: copy(world.spaces[location].tags || [])
  };
}
export function harvestResource(world, residentId, resourceId, quantity = 1) {
  const actor = own(world.residents, residentId);
  const node = own(world.resources, resourceId);
  if (!actor || !node) return { ok: false, reason: 'unknown-actor-or-resource' };
  if (actor.state.location !== node.location) return { ok: false, reason: 'not-at-resource-location' };
  if (!Number.isInteger(quantity) || quantity < 1) return { ok: false, reason: 'invalid-quantity' };
  const amount = Math.min(quantity, node.stock);
  if (!amount) return { ok: false, reason: 'resource-depleted' };
  const added = addItem(actor.state.inventory, node.itemId, amount);
  if (!added.ok) return added;
  node.stock -= amount;
  if (node.regrowMinutes !== null && node.remainingMinutes === null) node.remainingMinutes = node.regrowMinutes;
  publishEvent(world, 'resource-harvested', { residentId, resourceId, itemId: node.itemId, quantity: amount });
  return { ok: true, quantity: amount };
}
function queueActivity(world, actor, type, location, duration, options) {
  const id = 'activity-' + (++world.activitySeq);
  world.activities[id] = {
    id, residentId: actor.id, type, location, status: 'running',
    startedAt: world.clock.elapsedMinutes, duration, remainingMinutes: duration, options: copy(options)
  };
  actor.state.currentActivityId = id;
  publishEvent(world, 'activity-started', { activityId: id, residentId: actor.id, type, location });
  return { ok: true, activityId: id, status: 'running' };
}

export function startActivity(world, residentId, type, location, options = {}) {
  const actor = own(world.residents, residentId);
  if (!actor) return { ok: false, reason: 'unknown-resident' };
  if (!own(world.spaces, location)) return { ok: false, reason: 'unknown-location' };
  if (actor.state.location !== location) return { ok: false, reason: 'resident-not-at-location' };
  if (actor.state.currentActivityId) return { ok: false, reason: 'resident-already-busy' };
  if (!['fishing', 'rest', 'foraging'].includes(type)) return { ok: false, reason: 'unsupported-activity-type' };
  if (options.quantity !== undefined && (!Number.isSafeInteger(options.quantity) || options.quantity <= 0)) return { ok: false, reason: 'invalid-quantity' };
  const duration = options.duration ?? (type === 'fishing' ? 20 : 10);
  if (!Number.isFinite(duration) || duration <= 0) return { ok: false, reason: 'invalid-duration' };
  if (type === 'rest') {
    const energyGain = options.energyGain ?? 35;
    if (!Number.isFinite(energyGain) || energyGain < 0 || energyGain > 100) return { ok: false, reason: 'invalid-energy-gain' };
    return queueActivity(world, actor, type, location, duration, { energyGain });
  }
  const node = type === 'fishing'
    ? own(world.resources, options.resourceId ?? 'fish_spot')
    : options.resourceId === undefined
      ? Object.values(world.resources).find(resource => resource.location === location && resource.itemId === (options.itemId ?? 'herb'))
      : own(world.resources, options.resourceId);
  const expectedItem = type === 'fishing' ? 'fish_raw' : options.itemId ?? 'herb';
  if (!node || node.location !== location || node.itemId !== expectedItem || node.stock <= 0) {
    return { ok: false, reason: type === 'fishing' ? 'no-fishing-resource' : 'no-foraging-resource' };
  }
  const quantity = options.quantity ?? (type === 'fishing' ? 3 : 1);
  return queueActivity(world, actor, type, location, duration, { resourceId: node.id, itemId: expectedItem, quantity });
}

export function cancelActivity(world, activityId, reason = 'cancelled') {
  const activity = own(world.activities, activityId);
  if (!activity || activity.status !== 'running') return { ok: false, reason: 'activity-not-running' };
  activity.status = 'cancelled';
  activity.cancelReason = reason;
  const actor = world.residents[activity.residentId];
  if (actor?.state.currentActivityId === activityId) actor.state.currentActivityId = null;
  publishEvent(world, 'activity-cancelled', { activityId, residentId: activity.residentId, reason });
  return { ok: true, activityId };
}
export function completeActivity(world, activityId) {
  const activity = own(world.activities, activityId);
  if (!activity || activity.status !== 'running') return { ok: false, reason: 'activity-not-running' };
  if (activity.remainingMinutes > 0) return { ok: false, reason: 'activity-not-due' };
  const actor = own(world.residents, activity.residentId);
  let outcome;
  if (!actor || actor.state.location !== activity.location) {
    outcome = { ok: false, reason: 'worker-not-at-activity-location' };
  } else if (activity.type === 'rest') {
    actor.state.needs.energy = clamp(actor.state.needs.energy + (activity.options.energyGain ?? 35), 0, 100);
    outcome = { ok: true, energy: actor.state.needs.energy };
  } else if (activity.type === 'production') {
    outcome = finishProduction(world, activity);
  } else {
    const resourceId = activity.options.resourceId ?? (activity.type === 'fishing' ? 'fish_spot' :
      Object.values(world.resources).find(node => node.location === activity.location && node.itemId === (activity.options.itemId ?? 'herb'))?.id);
    const node = own(world.resources, resourceId);
    const itemId = activity.type === 'fishing' ? 'fish_raw' : activity.options.itemId ?? 'herb';
    if (node?.itemId === itemId) {
      const harvested = harvestResource(world, actor.id, resourceId, activity.options.quantity ?? (activity.type === 'fishing' ? 3 : 1));
      outcome = harvested.ok ? { ...harvested, itemId } : harvested;
    } else {
      outcome = { ok: false, reason: 'invalid-activity-resource' };
    }
  }
  activity.status = outcome.ok ? 'completed' : 'failed';
  activity.finishedAt = world.clock.elapsedMinutes;
  if (actor?.state.currentActivityId === activityId) actor.state.currentActivityId = null;
  if (!outcome.ok) {
    activity.failure = outcome.reason;
    publishEvent(world, 'activity-failed', { activityId, residentId: activity.residentId, type: activity.type, reason: outcome.reason });
    return outcome;
  }
  const { ok, ...result } = outcome;
  activity.result = result;
  publishEvent(world, 'activity-completed', { activityId, residentId: actor.id, type: activity.type, result });
  return { ok, result };
}

function productionInventory(actor, building, recipe) {
  if (!actor || !building || !recipe) return { ok: false, reason: 'unknown-actor-building-or-recipe' };
  if (building.id !== recipe.building) return { ok: false, reason: 'wrong-production-building' };
  if (!building.open) return { ok: false, reason: 'building-closed' };
  if (actor.state.location !== building.location) return { ok: false, reason: 'worker-not-at-building' };
  const inventory = copy(building.inventory);
  for (const [itemId, quantity] of Object.entries(recipe.inputs)) {
    if (!removeItem(inventory, itemId, quantity).ok) return { ok: false, reason: 'missing-input:' + itemId };
  }
  for (const [itemId, quantity] of Object.entries(recipe.outputs)) {
    const added = addItem(inventory, itemId, quantity);
    if (!added.ok) return added;
  }
  return { ok: true, inventory };
}

function finishProduction(world, activity) {
  const { buildingId, recipeId } = activity.options;
  const building = own(world.buildings, buildingId);
  const recipe = own(RECIPES, recipeId);
  const change = productionInventory(own(world.residents, activity.residentId), building, recipe);
  if (!change.ok) return change;
  building.inventory.items = change.inventory.items;
  publishEvent(world, 'production-completed', {
    activityId: activity.id, residentId: activity.residentId, buildingId, recipeId,
    inputs: recipe.inputs, outputs: recipe.outputs
  });
  return { ok: true, inputs: copy(recipe.inputs), outputs: copy(recipe.outputs) };
}

export function produceRecipe(world, residentId, buildingId, recipeId) {
  const actor = own(world.residents, residentId);
  const building = own(world.buildings, buildingId);
  const recipe = own(RECIPES, recipeId);
  const check = productionInventory(actor, building, recipe);
  if (!check.ok) return check;
  if (actor.state.currentActivityId) return { ok: false, reason: 'resident-already-busy' };
  if (Object.values(world.activities).some(activity =>
    activity.status === 'running' && activity.type === 'production' && activity.options.buildingId === buildingId)) {
    return { ok: false, reason: 'building-already-producing' };
  }
  const job = queueActivity(world, actor, 'production', building.location, recipe.duration, { buildingId, recipeId });
  return { ...job, duration: recipe.duration };
}

export function validTradeTerms(itemId, quantity, pricePerUnit) {
  return Boolean(own(ITEM_DEFS, itemId)) && Number.isSafeInteger(quantity) && quantity > 0 &&
    Number.isSafeInteger(pricePerUnit) && pricePerUnit >= 0 && Number.isSafeInteger(quantity * pricePerUnit);
}

export function createPurchaseOrder(world, { buyerId, itemId, quantity, maxTotal }) {
  if (!own(world.residents, buyerId) || !validTradeTerms(itemId, quantity, 0) ||
      !Number.isSafeInteger(maxTotal) || maxTotal < 0) return { ok: false, reason: 'invalid-purchase-order' };
  const id = 'purchase-order-' + (Object.keys(world.purchaseOrders).length + 1);
  const order = { id, buyerId, itemId, quantity, maxTotal, settlement: null };
  world.purchaseOrders[id] = order;
  publishEvent(world, 'purchase-order-opened', { purchaseOrderId: id, buyerId, itemId, quantity, maxTotal });
  return { ok: true, order: copy(order) };
}

export function checkTradeQuote(world, sellerId, buyerId, itemId, quantity, pricePerUnit, purchaseOrderId) {
  const seller = own(world.residents, sellerId);
  const buyer = own(world.residents, buyerId);
  if (!seller || !buyer || sellerId === buyerId) return { ok: false, reason: 'invalid-participants' };
  if (seller.state.location !== buyer.state.location) return { ok: false, reason: 'participants-not-co-located' };
  if (!validTradeTerms(itemId, quantity, pricePerUnit)) return { ok: false, reason: 'invalid-trade-terms' };
  const total = quantity * pricePerUnit;
  if (purchaseOrderId !== undefined) {
    const order = own(world.purchaseOrders, purchaseOrderId);
    if (!order || order.buyerId !== buyerId || order.itemId !== itemId || order.quantity !== quantity) {
      return { ok: false, reason: 'purchase-order-terms-mismatch' };
    }
    if (order.settlement) return { ok: false, reason: 'purchase-order-already-settled' };
    if (total > order.maxTotal) {
      return { ok: false, reason: 'purchase-budget-exceeded', total, maxTotal: order.maxTotal };
    }
  }
  return { ok: true, total };
}

export function executeTrade(world, sellerId, buyerId, itemId, quantity, pricePerUnit, { purchaseOrderId, offerId } = {}) {
  const quote = checkTradeQuote(world, sellerId, buyerId, itemId, quantity, pricePerUnit, purchaseOrderId);
  if (!quote.ok) return quote;
  const { total } = quote;
  const seller = world.residents[sellerId];
  const buyer = world.residents[buyerId];
  if (!Number.isSafeInteger(seller.state.money + total)) return { ok: false, reason: 'seller-balance-limit' };
  const fail = reason => {
    publishEvent(world, 'trade-failed', { sellerId, buyerId, itemId, quantity, pricePerUnit, purchaseOrderId, offerId, reason });
    return { ok: false, reason };
  };
  if (inventoryCount(seller.state.inventory, itemId) < quantity) return fail('seller-insufficient-items');
  if (buyer.state.money < total) return fail('buyer-insufficient-funds');
  const transfer = transferItems(seller.state.inventory, buyer.state.inventory, itemId, quantity);
  if (!transfer.ok) return fail(transfer.reason);
  seller.state.money += total;
  buyer.state.money -= total;
  const event = publishEvent(world, 'trade-completed', {
    sellerId, buyerId, itemId, quantity, pricePerUnit, total, purchaseOrderId, offerId
  });
  const receipt = { eventId: event.id, sellerId, buyerId, itemId, quantity, pricePerUnit, total };
  if (offerId !== undefined) receipt.offerId = offerId;
  if (purchaseOrderId !== undefined) {
    receipt.purchaseOrderId = purchaseOrderId;
    world.purchaseOrders[purchaseOrderId].settlement = copy(receipt);
  }
  return { ok: true, ...receipt };
}

export function advanceWorld(world, minutes) {
  const target = { ...world.clock };
  advanceClock(target, minutes);
  let remaining = minutes;
  const resources = Object.values(world.resources);
  do {
    const running = Object.values(world.activities).filter(activity => activity.status === 'running');
    let step = remaining;
    for (const node of resources) {
      if (node.remainingMinutes !== null) step = Math.min(step, Math.max(0, node.remainingMinutes));
    }
    for (const activity of running) step = Math.min(step, Math.max(0, activity.remainingMinutes));

    advanceClock(world.clock, step);
    for (const actor of Object.values(world.residents)) {
      actor.state.needs.hunger = clamp(actor.state.needs.hunger + step * 0.04, 0, 100);
      if (actor.state.currentActivityId) actor.state.needs.energy = clamp(actor.state.needs.energy - step * 0.025, 0, 100);
    }
    for (const node of resources) {
      if (node.remainingMinutes === null) continue;
      node.remainingMinutes -= step;
      if (node.remainingMinutes <= 0) {
        node.stock = node.maxStock;
        node.remainingMinutes = null;
        publishEvent(world, 'resource-regenerated', { resourceId: node.id, stock: node.stock });
      }
    }
    for (const activity of running) {
      activity.remainingMinutes = Math.max(0, activity.remainingMinutes - step);
      if (activity.remainingMinutes === 0) completeActivity(world, activity.id);
    }
    remaining -= step;
  } while (remaining > 0);
  return world;
}

export function saveWorld(world) { return JSON.stringify({ savedAt: Date.now(), world: copy(world) }); }
export function loadWorld(serialized) {
  const parsed = typeof serialized === 'string' ? JSON.parse(serialized) : copy(serialized);
  if (parsed?.world?.schemaVersion !== 1) throw new Error('unsupported-world-save');
  if (!Object.hasOwn(parsed.world, 'conversations')) parsed.world.conversations = {};
  if (!Object.hasOwn(parsed.world, 'tradeOffers')) parsed.world.tradeOffers = {};
  if (!Object.hasOwn(parsed.world, 'purchaseOrders')) parsed.world.purchaseOrders = {};
  const errors = validateWorld(parsed.world);
  if (errors.length) throw new Error('invalid-world-save: ' + errors.join(', '));
  return parsed.world;
}
export function advanceOffline(world, elapsedMinutes) {
  if (!Number.isFinite(elapsedMinutes) || elapsedMinutes < 0) throw new Error('invalid-offline-duration');
  advanceWorld(world, elapsedMinutes);
  publishEvent(world, 'offline-simulation-completed', { elapsedMinutes });
  return world;
}
export function applyRelationshipEvent(world, aId, bId, eventType, magnitude = 1, sourceEventId) {
  if (aId === bId || !own(world.residents, aId) || !own(world.residents, bId)) return null;
  const ids = [aId, bId].sort();
  const key = ids.join(':');
  const relation = world.relationships[key] || { familiarity: 0, trust: 0, affinity: 0, respect: 0, commercialCredit: 0 };
  const deltas = {
    met: { familiarity: 8, affinity: 1 }, conversation: { familiarity: 2, affinity: 2 },
    helped: { trust: 8, affinity: 5, respect: 3 }, trade_completed: { trust: 3, commercialCredit: 8, respect: 1 },
    trade_failed: { trust: -4, commercialCredit: -8 }, conflict: { trust: -10, affinity: -6, respect: -3 }
  };
  for (const [keyName, delta] of Object.entries(deltas[eventType] || {})) relation[keyName] = clamp(relation[keyName] + delta * magnitude, 0, 100);
  world.relationships[key] = relation;
  publishEvent(world, 'relationship-changed', { aId, bId, eventType, sourceEventId, relation: copy(relation) });
  return relation;
}

export function sendMessage(world, from, to, text, conversationId) {
  if (!own(world.residents, from)) return { ok: false, reason: 'unknown-sender' };
  if (!own(world.residents, to) || from === to) return { ok: false, reason: 'unknown-recipient' };
  if (typeof text !== 'string' || !text.trim() || text.length > 1000) return { ok: false, reason: 'invalid-message-text' };
  if (conversationId !== undefined) {
    const conversation = own(world.conversations, conversationId);
    if (conversation?.status !== 'active' || !conversation.participants.includes(from) || !conversation.participants.includes(to)) {
      return { ok: false, reason: 'conversation-not-active-for-participants' };
    }
  }
  const message = { id: 'message-' + (world.messages.length + 1), from, to, text, day: world.clock.day, minute: world.clock.minute };
  if (conversationId !== undefined) message.conversationId = conversationId;
  world.messages.push(message);
  publishEvent(world, 'message-sent', { messageId: message.id, from, to, conversationId });
  return { ok: true, message: copy(message) };
}

export function startConversation(world, from, to) {
  const first = own(world.residents, from);
  const second = own(world.residents, to);
  if (!first || !second || from === to || first.state.location !== second.state.location) {
    return { ok: false, reason: 'invalid-conversation-participants' };
  }
  const participants = [from, to];
  const existing = Object.values(world.conversations).find(
    item => item.status === 'active' && participants.every(id => item.participants.includes(id))
  );
  if (existing) return { ok: false, reason: 'conversation-already-active' };
  const id = 'conversation-' + (Object.keys(world.conversations).length + 1);
  const location = first.state.location;
  const relationshipKey = [...participants].sort().join(':');
  if (!own(world.relationships, relationshipKey)) publishEvent(world, 'residents-met', { participants, location });
  world.conversations[id] = { id, participants, location, status: 'active' };
  publishEvent(world, 'conversation-started', { conversationId: id, participants, location });
  return { ok: true, conversationId: id };
}

export function endConversation(world, id, reason, completed = true) {
  const conversation = own(world.conversations, id);
  if (conversation?.status !== 'active') return { ok: false, reason: 'conversation-not-active' };
  conversation.status = 'ended';
  conversation.endReason = reason;
  publishEvent(world, completed ? 'conversation-completed' : 'conversation-aborted', {
    conversationId: id, participants: conversation.participants, reason
  });
  return { ok: true, conversation: copy(conversation) };
}

function validateInventory(inventory, owner, errors) {
  if (!isRecord(inventory) || typeof inventory.id !== 'string' || !Number.isSafeInteger(inventory.capacity) ||
      inventory.capacity < 0 || !isRecord(inventory.items)) {
    errors.push('inventory-invalid:' + owner);
    return;
  }
  let used = 0;
  for (const [id, quantity] of Object.entries(inventory.items)) {
    const definition = own(ITEM_DEFS, id);
    if (!definition || !Number.isSafeInteger(quantity) || quantity < 1 || quantity > definition.maxStack) {
      errors.push('inventory-item-invalid:' + owner + ':' + id);
    } else {
      used += quantity;
    }
  }
  if (used > inventory.capacity) errors.push('inventory-over-capacity:' + owner);
}

export function validateWorld(world) {
  const collections = ['spaces', 'residents', 'buildings', 'resources', 'activities', 'relationships', 'conversations', 'tradeOffers', 'purchaseOrders'];
  if (!isRecord(world)) return ['world-invalid'];
  const errors = collections.filter(key => !isRecord(world[key])).map(key => 'world-collection-invalid:' + key);
  if (errors.length) return errors;
  const { clock } = world;
  if (world.schemaVersion !== 1 || !isRecord(clock) || !Number.isSafeInteger(clock.day) || clock.day < 1 ||
      !Number.isFinite(clock.minute) || clock.minute < 0 || clock.minute >= 1440 ||
      !Number.isFinite(clock.elapsedMinutes) || clock.elapsedMinutes < 0 || !Array.isArray(world.events) ||
      !Array.isArray(world.messages) || !['eventSeq', 'activitySeq', 'revision'].every(key => Number.isSafeInteger(world[key]) && world[key] >= 0)) {
    errors.push('world-metadata-invalid');
  }
  for (const [id, space] of Object.entries(world.spaces)) {
    if (space?.id !== id || !Array.isArray(space.links)) {
      errors.push('space-id-or-links-invalid:' + id);
      continue;
    }
    for (const linked of space.links) {
      const neighbor = own(world.spaces, linked);
      if (!Array.isArray(neighbor?.links) || !neighbor.links.includes(id)) {
        errors.push('non-bidirectional-link:' + id + ':' + linked);
      }
    }
  }
  for (const [id, actor] of Object.entries(world.residents)) {
    if (actor?.id !== id || !isRecord(actor.state) || !isRecord(actor.profile)) {
      errors.push('resident-id-or-shape-invalid:' + id);
      continue;
    }
    if (!own(world.spaces, actor.state.location) || !own(world.spaces, actor.profile.home) || !own(world.spaces, actor.profile.workplace)) {
      errors.push('resident-location-invalid:' + id);
    }
    if (!Number.isSafeInteger(actor.state.money) || actor.state.money < 0) errors.push('resident-money-invalid:' + id);
    if (!isRecord(actor.state.needs) || !['hunger', 'energy', 'social'].every(key => {
      const value = actor.state.needs[key];
      return Number.isFinite(value) && value >= 0 && value <= 100;
    })) errors.push('resident-needs-invalid:' + id);
    validateInventory(actor.state.inventory, id, errors);
    const activityId = actor.state.currentActivityId;
    if (activityId !== null) {
      const activity = own(world.activities, activityId);
      if (activity?.residentId !== id || activity.status !== 'running') errors.push('resident-activity-invalid:' + id);
    }
  }
  for (const [id, building] of Object.entries(world.buildings)) {
    if (building?.id !== id || !own(world.spaces, building.location) || !own(world.residents, building.ownerId) ||
        typeof building.open !== 'boolean') errors.push('building-invalid:' + id);
    validateInventory(building?.inventory, id, errors);
  }
  for (const [id, node] of Object.entries(world.resources)) {
    if (node?.id !== id || !own(ITEM_DEFS, node.itemId) || !own(world.spaces, node.location)) {
      errors.push('resource-invalid:' + id);
      continue;
    }
    if (!Number.isSafeInteger(node.stock) || !Number.isSafeInteger(node.maxStock) || node.stock < 0 || node.stock > node.maxStock) {
      errors.push('resource-stock-invalid:' + id);
    }
    if ((node.regrowMinutes !== null && (!Number.isFinite(node.regrowMinutes) || node.regrowMinutes <= 0)) ||
        (node.remainingMinutes !== null && (node.regrowMinutes === null || !Number.isFinite(node.remainingMinutes) ||
          node.remainingMinutes < 0 || node.remainingMinutes > node.regrowMinutes))) errors.push('resource-timer-invalid:' + id);
  }
  for (const [id, activity] of Object.entries(world.activities)) {
    const actor = own(world.residents, activity?.residentId);
    if (activity?.id !== id || !actor?.state || !own(world.spaces, activity.location) ||
        !['fishing', 'foraging', 'rest', 'production'].includes(activity.type) ||
        !['running', 'completed', 'cancelled', 'failed'].includes(activity.status) || !isRecord(activity.options) ||
        !Number.isFinite(activity.duration) || activity.duration <= 0 ||
        !Number.isFinite(activity.remainingMinutes) || activity.remainingMinutes > activity.duration ||
        (activity.status === 'running' && actor.state.currentActivityId !== id)) errors.push('activity-invalid:' + id);
  }
  for (const message of Array.isArray(world.messages) ? world.messages : []) {
    if (!own(world.residents, message?.from) || !own(world.residents, message?.to) ||
        typeof message.text !== 'string' || !message.text.trim()) errors.push('message-invalid:' + (message?.id ?? '?'));
  }
  for (const [id, conversation] of Object.entries(world.conversations)) {
    if (conversation?.id !== id || !Array.isArray(conversation.participants) ||
        new Set(conversation.participants).size !== 2 || conversation.participants.length !== 2 ||
        !conversation.participants.every(participant => own(world.residents, participant)) ||
        !own(world.spaces, conversation.location) || !['active', 'ended'].includes(conversation.status)) {
      errors.push('conversation-invalid:' + id);
    }
  }
  for (const [id, offer] of Object.entries(world.tradeOffers)) {
    if (offer?.id !== id || offer.from === offer.to ||
        !own(world.residents, offer.from) || !own(world.residents, offer.to) ||
        new Set([offer.from, offer.to, offer.sellerId, offer.buyerId]).size !== 2 || offer.sellerId === offer.buyerId ||
        !validTradeTerms(offer.itemId, offer.quantity, offer.pricePerUnit) ||
        (offer.total !== undefined && offer.total !== offer.pricePerUnit * offer.quantity) ||
        !['pending', 'rejected', 'completed', 'failed', 'cancelled'].includes(offer.status)) errors.push('trade-offer-invalid:' + id);
    if (offer?.purchaseOrderId !== undefined) {
      const order = own(world.purchaseOrders, offer.purchaseOrderId);
      if (!order || order.buyerId !== offer.buyerId || order.itemId !== offer.itemId || order.quantity !== offer.quantity ||
          (offer.status === 'completed' && order.settlement?.offerId !== id)) errors.push('trade-offer-order-invalid:' + id);
    }
  }
  for (const [id, order] of Object.entries(world.purchaseOrders)) {
    if (order?.id !== id || !own(world.residents, order.buyerId) || !validTradeTerms(order.itemId, order.quantity, 0) ||
        !Number.isSafeInteger(order.maxTotal) || order.maxTotal < 0) {
      errors.push('purchase-order-invalid:' + id);
      continue;
    }
    const receipt = order.settlement;
    if (receipt !== null && (!isRecord(receipt) || receipt.purchaseOrderId !== id || receipt.buyerId !== order.buyerId ||
        !own(world.residents, receipt.sellerId) || receipt.sellerId === order.buyerId ||
        receipt.itemId !== order.itemId || receipt.quantity !== order.quantity || typeof receipt.eventId !== 'string' ||
        !validTradeTerms(receipt.itemId, receipt.quantity, receipt.pricePerUnit) ||
        receipt.total !== receipt.pricePerUnit * receipt.quantity || receipt.total > order.maxTotal)) {
      errors.push('purchase-order-receipt-invalid:' + id);
    }
  }
  return errors;
}

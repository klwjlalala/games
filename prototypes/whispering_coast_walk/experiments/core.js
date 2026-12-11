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
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

export function createInventory(id, capacity = 40, items = {}) {
  return { id, capacity, items: copy(items) };
}
export function inventoryCount(inventory, itemId) { return inventory.items[itemId] || 0; }
export function inventoryUsed(inventory) { return Object.values(inventory.items).reduce((sum, n) => sum + n, 0); }
export function addItem(inventory, itemId, quantity) {
  if (!Number.isInteger(quantity) || quantity <= 0) return { ok: false, reason: 'quantity-must-be-positive-integer', moved: 0 };
  if (!ITEM_DEFS[itemId]) return { ok: false, reason: 'unknown-item', moved: 0 };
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
      coast: { id: 'coast', name: '风吟海岸', links: ['town'], tags: ['outdoor', 'gathering'] },
      harbor: { id: 'harbor', name: '旧港码头', links: ['market', 'town'], tags: ['outdoor', 'fishing'] },
      market: { id: 'market', name: '鱼市', links: ['harbor', 'town'], tags: ['outdoor', 'trade'] },
      town: { id: 'town', name: '风车广场', links: ['coast', 'harbor', 'market', 'farm', 'inn'], tags: ['outdoor', 'social'] },
      farm: { id: 'farm', name: '风车高地农田', links: ['town', 'mill'], tags: ['outdoor', 'farming'] },
      mill: { id: 'mill', name: '风车磨坊', links: ['farm', 'inn'], tags: ['indoor', 'production'] },
      inn: { id: 'inn', name: '海风旅馆', links: ['town', 'mill'], tags: ['indoor', 'food', 'rest'] }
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
    activities: {}, relationships: {}, messages: [], events: [], eventSeq: 0, activitySeq: 0
  };
}

export function publishEvent(world, type, payload = {}) {
  const event = {
    id: 'event-' + (++world.eventSeq), type,
    day: world.clock.day, minute: world.clock.minute, payload: copy(payload)
  };
  world.events.push(event);
  if (world.events.length > 300) world.events.shift();
  world.revision += 1;
  return event;
}
export function createEventBus() {
  const listeners = new Map();
  const history = [];
  return {
    on(type, handler) {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type).add(handler);
      return () => listeners.get(type)?.delete(handler);
    },
    emit(type, payload = {}) {
      const event = { id: 'bus-' + (history.length + 1), type, payload: copy(payload) };
      history.push(event);
      for (const handler of listeners.get(type) || []) handler(copy(event));
      for (const handler of listeners.get('*') || []) handler(copy(event));
      return event;
    },
    history: () => copy(history)
  };
}
export function advanceClock(clock, minutes) {
  if (!Number.isFinite(minutes) || minutes < 0) throw new Error('minutes must be a non-negative number');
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
  if (!spaces[startId] || !spaces[targetId]) return null;
  const queue = [[startId]];
  const visited = new Set([startId]);
  while (queue.length) {
    const path = queue.shift();
    const current = path[path.length - 1];
    if (current === targetId) return path;
    for (const next of spaces[current].links || []) {
      if (!spaces[next] || visited.has(next)) continue;
      visited.add(next);
      queue.push([...path, next]);
    }
  }
  return null;
}
export function moveResident(world, residentId, targetLocation) {
  const actor = world.residents[residentId];
  if (!actor) return { ok: false, reason: 'unknown-resident' };
  if (!world.spaces[targetLocation]) return { ok: false, reason: 'unknown-location' };
  if (actor.state.currentActivityId) return { ok: false, reason: 'resident-is-busy' };
  const path = findSpacePath(world.spaces, actor.state.location, targetLocation);
  if (!path) return { ok: false, reason: 'destination-unreachable' };
  const from = actor.state.location;
  actor.state.location = targetLocation;
  publishEvent(world, 'resident-moved', { residentId, from, to: targetLocation, path });
  return { ok: true, path, location: targetLocation };
}
export function observeWorld(world, residentId) {
  const actor = world.residents[residentId];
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
  const actor = world.residents[residentId];
  const node = world.resources[resourceId];
  if (!actor || !node) return { ok: false, reason: 'unknown-actor-or-resource' };
  if (actor.state.location !== node.location) return { ok: false, reason: 'not-at-resource-location' };
  if (!Number.isInteger(quantity) || quantity < 1) return { ok: false, reason: 'invalid-quantity' };
  const amount = Math.min(quantity, node.stock);
  if (!amount) return { ok: false, reason: 'resource-depleted' };
  const added = addItem(actor.state.inventory, node.itemId, amount);
  if (!added.ok) return added;
  node.stock -= amount;
  if (node.stock < node.maxStock && node.regrowMinutes !== null && node.remainingMinutes === null) node.remainingMinutes = node.regrowMinutes;
  publishEvent(world, 'resource-harvested', { residentId, resourceId, itemId: node.itemId, quantity: amount });
  return { ok: true, quantity: amount };
}
export function startActivity(world, residentId, type, location, options = {}) {
  const actor = world.residents[residentId];
  if (!actor) return { ok: false, reason: 'unknown-resident' };
  if (!world.spaces[location]) return { ok: false, reason: 'unknown-location' };
  if (actor.state.location !== location) return { ok: false, reason: 'resident-not-at-location' };
  if (actor.state.currentActivityId) return { ok: false, reason: 'resident-already-busy' };
  if (!['fishing', 'rest', 'foraging'].includes(type)) return { ok: false, reason: 'unsupported-activity-type' };
  if (options.quantity !== undefined && (!Number.isInteger(options.quantity) || options.quantity <= 0)) return { ok: false, reason: 'invalid-quantity' };
  const duration = Number(options.duration ?? (type === 'fishing' ? 20 : 10));
  if (!Number.isFinite(duration) || duration <= 0) return { ok: false, reason: 'invalid-duration' };
  if (type === 'fishing') {
    const node = world.resources[options.resourceId || 'fish_spot'];
    if (!node || node.location !== location || node.stock <= 0) return { ok: false, reason: 'no-fishing-resource' };
  }
  const id = 'activity-' + (++world.activitySeq);
  world.activities[id] = {
    id, residentId, type, location, status: 'running',
    startedAt: world.clock.elapsedMinutes, duration, remainingMinutes: duration, options: copy(options)
  };
  actor.state.currentActivityId = id;
  publishEvent(world, 'activity-started', { activityId: id, residentId, type, location });
  return { ok: true, activityId: id, status: 'running' };
}
export function cancelActivity(world, activityId, reason = 'cancelled') {
  const activity = world.activities[activityId];
  if (!activity || activity.status !== 'running') return { ok: false, reason: 'activity-not-running' };
  activity.status = 'cancelled';
  activity.cancelReason = reason;
  const actor = world.residents[activity.residentId];
  if (actor?.state.currentActivityId === activityId) actor.state.currentActivityId = null;
  publishEvent(world, 'activity-cancelled', { activityId, residentId: activity.residentId, reason });
  return { ok: true, activityId };
}
export function completeActivity(world, activityId) {
  const activity = world.activities[activityId];
  if (!activity || activity.status !== 'running') return { ok: false, reason: 'activity-not-running' };
  const actor = world.residents[activity.residentId];
  let result = {};
  if (activity.type === 'fishing') {
    const node = world.resources[activity.options.resourceId || 'fish_spot'];
    const amount = Math.min(node?.stock || 0, Number(activity.options.quantity || 3));
    if (amount > 0) {
      const added = addItem(actor.state.inventory, node.itemId, amount);
      if (!added.ok) return added;
      node.stock -= amount;
      if (node.stock < node.maxStock && node.regrowMinutes !== null && node.remainingMinutes === null) node.remainingMinutes = node.regrowMinutes;
    }
    result = { itemId: node?.itemId || null, quantity: amount };
  } else if (activity.type === 'rest') {
    actor.state.needs.energy = clamp(actor.state.needs.energy + Number(activity.options.energyGain || 35), 0, 100);
    result = { energy: actor.state.needs.energy };
  } else if (activity.type === 'foraging') {
    const itemId = activity.options.itemId || 'herb';
    const amount = Number(activity.options.quantity || 1);
    const node = Object.values(world.resources).find(item => item.location === activity.location && item.itemId === itemId && item.stock >= amount);
    if (!node) return { ok: false, reason: 'resource-depleted' };
    const added = addItem(actor.state.inventory, itemId, amount);
    if (!added.ok) return added;
    node.stock -= amount;
    result = { itemId, quantity: amount };
  }
  activity.status = 'completed';
  activity.result = result;
  actor.state.currentActivityId = null;
  publishEvent(world, 'activity-completed', { activityId, residentId: actor.id, type: activity.type, result });
  return { ok: true, result };
}
export function produceRecipe(world, residentId, buildingId, recipeId) {
  const actor = world.residents[residentId];
  const building = world.buildings[buildingId];
  const recipe = RECIPES[recipeId];
  if (!actor || !building || !recipe) return { ok: false, reason: 'unknown-actor-building-or-recipe' };
  if (building.id !== recipe.building) return { ok: false, reason: 'wrong-production-building' };
  if (!building.open) return { ok: false, reason: 'building-closed' };
  if (actor.state.location !== building.location) return { ok: false, reason: 'worker-not-at-building' };
  for (const [itemId, quantity] of Object.entries(recipe.inputs)) {
    if (inventoryCount(building.inventory, itemId) < quantity) return { ok: false, reason: 'missing-input:' + itemId };
  }
  const outputCopy = copy(building.inventory);
  for (const [itemId, quantity] of Object.entries(recipe.inputs)) removeItem(outputCopy, itemId, quantity);
  for (const [itemId, quantity] of Object.entries(recipe.outputs)) {
    const added = addItem(outputCopy, itemId, quantity);
    if (!added.ok) return added;
  }
  building.inventory.items = outputCopy.items;
  publishEvent(world, 'production-completed', { residentId, buildingId, recipeId, inputs: recipe.inputs, outputs: recipe.outputs });
  return { ok: true, inputs: copy(recipe.inputs), outputs: copy(recipe.outputs) };
}
export function executeTrade(world, sellerId, buyerId, itemId, quantity, pricePerUnit) {
  const seller = world.residents[sellerId];
  const buyer = world.residents[buyerId];
  if (!seller || !buyer || sellerId === buyerId) return { ok: false, reason: 'invalid-participants' };
  if (seller.state.location !== buyer.state.location) return { ok: false, reason: 'participants-not-co-located' };
  if (!Number.isInteger(quantity) || quantity < 1 || !Number.isFinite(pricePerUnit) || pricePerUnit < 0) return { ok: false, reason: 'invalid-trade-terms' };
  const total = quantity * pricePerUnit;
  if (inventoryCount(seller.state.inventory, itemId) < quantity) return { ok: false, reason: 'seller-insufficient-items' };
  if (buyer.state.money < total) return { ok: false, reason: 'buyer-insufficient-funds' };
  const targetCopy = copy(buyer.state.inventory);
  const capacityCheck = addItem(targetCopy, itemId, quantity);
  if (!capacityCheck.ok) return capacityCheck;
  removeItem(seller.state.inventory, itemId, quantity);
  buyer.state.inventory.items = targetCopy.items;
  seller.state.money += total;
  buyer.state.money -= total;
  publishEvent(world, 'trade-completed', { sellerId, buyerId, itemId, quantity, pricePerUnit, total });
  return { ok: true, total, quantity, itemId };
}
export function advanceWorld(world, minutes) {
  advanceClock(world.clock, minutes);
  for (const node of Object.values(world.resources)) {
    if (node.remainingMinutes === null || node.remainingMinutes === undefined) continue;
    node.remainingMinutes -= minutes;
    if (node.remainingMinutes <= 0) {
      node.stock = node.maxStock;
      node.remainingMinutes = null;
      publishEvent(world, 'resource-regenerated', { resourceId: node.id, stock: node.stock });
    }
  }
  for (const activity of Object.values(world.activities)) {
    if (activity.status !== 'running') continue;
    activity.remainingMinutes -= minutes;
    if (activity.remainingMinutes <= 0) completeActivity(world, activity.id);
  }
  for (const actor of Object.values(world.residents)) {
    actor.state.needs.hunger = clamp(actor.state.needs.hunger + minutes * 0.04, 0, 100);
    if (actor.state.currentActivityId) actor.state.needs.energy = clamp(actor.state.needs.energy - minutes * 0.025, 0, 100);
  }
  return world;
}
export function saveWorld(world) { return JSON.stringify({ savedAt: Date.now(), world: copy(world) }); }
export function loadWorld(serialized) {
  const parsed = typeof serialized === 'string' ? JSON.parse(serialized) : copy(serialized);
  if (!parsed.world || parsed.world.schemaVersion !== 1) throw new Error('unsupported-world-save');
  return parsed.world;
}
export function advanceOffline(world, elapsedMinutes) {
  if (!Number.isFinite(elapsedMinutes) || elapsedMinutes < 0) throw new Error('invalid-offline-duration');
  advanceWorld(world, elapsedMinutes);
  publishEvent(world, 'offline-simulation-completed', { elapsedMinutes });
  return world;
}
export function applyRelationshipEvent(world, aId, bId, eventType, magnitude = 1) {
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
  publishEvent(world, 'relationship-changed', { aId, bId, eventType, relation: copy(relation) });
  return relation;
}
export function validateWorld(world) {
  const errors = [];
  for (const [id, space] of Object.entries(world.spaces)) {
    if (space.id !== id) errors.push('space-id-mismatch:' + id);
    for (const linked of space.links || []) {
      if (!world.spaces[linked] || !(world.spaces[linked].links || []).includes(id)) errors.push('non-bidirectional-link:' + id + ':' + linked);
    }
  }
  const ids = new Set();
  for (const [id, actor] of Object.entries(world.residents)) {
    if (actor.id !== id || ids.has(actor.id)) errors.push('resident-id-invalid:' + id);
    ids.add(actor.id);
    if (!world.spaces[actor.state.location]) errors.push('resident-location-invalid:' + id);
    if (inventoryUsed(actor.state.inventory) > actor.state.inventory.capacity) errors.push('resident-inventory-over-capacity:' + id);
  }
  for (const [id, building] of Object.entries(world.buildings)) if (building.id !== id || !world.spaces[building.location]) errors.push('building-invalid:' + id);
  for (const [id, node] of Object.entries(world.resources)) {
    if (node.id !== id || !ITEM_DEFS[node.itemId] || !world.spaces[node.location]) errors.push('resource-invalid:' + id);
    if (node.stock < 0 || node.stock > node.maxStock) errors.push('resource-stock-invalid:' + id);
  }
  return errors;
}

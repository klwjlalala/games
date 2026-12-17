import { addItem, canAddItems, removeItem } from '../entities/inventory.js';
import { isAdverseWeather } from './weather.js';
import { executePayment, executeTrade, getWalletBalance } from './economy.js';

export const RESIDENT_MEAL_PRICE = 8;
export const HERBAL_RETAIL_PRICE = 15;
const FUND = 'town:cooperative';
const SHIFT_MINUTES = 18;

export function createTownLife() {
  return { shifts: {}, millRuns: 0, maintenance: 0, imports: [], nextCargoDay: 2 };
}

export function restoreTownLife(saved) {
  const life = createTownLife();
  if (!saved || typeof saved !== 'object') return life;
  for (const [id, shift] of Object.entries(saved.shifts ?? {})) {
    if (Number.isInteger(shift?.day) && Number.isFinite(shift.minutes) && shift.minutes >= 0) {
      life.shifts[id] = { day: shift.day, minutes: Math.min(SHIFT_MINUTES, shift.minutes), paid: Boolean(shift.paid) };
    }
  }
  if (Number.isInteger(saved.maintenance) && saved.maintenance >= 0) life.maintenance = saved.maintenance;
  if (Number.isInteger(saved.millRuns) && saved.millRuns >= 0) life.millRuns = saved.millRuns;
  if (Number.isInteger(saved.nextCargoDay) && saved.nextCargoDay >= 1) life.nextCargoDay = saved.nextCargoDay;
  if (Array.isArray(saved.imports)) life.imports = saved.imports.filter(event =>
    Number.isInteger(event?.day) && Number.isFinite(event.minute) && event.manifest
  ).slice(-80);
  return life;
}

export function creditResidentShift(world, residentId, minutes) {
  const clock = world.worldClock;
  const wallet = 'resident:' + residentId;
  let shift = world.townLife.shifts[residentId];
  if (shift?.day !== clock.dayIndex) {
    shift = { day: clock.dayIndex, minutes: 0, paid: false };
    world.townLife.shifts[residentId] = shift;
  }
  shift.minutes = Math.min(SHIFT_MINUTES, shift.minutes + minutes);
  if (shift.paid || shift.minutes < SHIFT_MINUTES || getWalletBalance(world.economy, wallet) >= RESIDENT_MEAL_PRICE) return false;

  const payment = executePayment(world.economy, {
    payerId: FUND, payeeId: wallet, amount: RESIDENT_MEAL_PRICE, reason: '值勤餐补', clock
  });
  if (payment) shift.paid = true;
  return Boolean(payment);
}

export function canResidentBuyMeal(world, residentId) {
  return getWalletBalance(world.economy, 'resident:' + residentId) >= RESIDENT_MEAL_PRICE;
}

function buyAndConsume(world, resident, buildingId, itemId, price) {
  const shop = world.inventories.buildings[buildingId];
  const cargo = world.inventories.residents[resident.id];
  const clock = world.worldClock;
  const trade = executeTrade(world.economy, {
    buyerWalletId: 'resident:' + resident.id, sellerWalletId: shop.id,
    buyerInventory: cargo, sellerInventory: shop, itemId,
    quantity: 1, unitPrice: price,
    context: { dayIndex: clock.dayIndex, minuteOfDay: clock.minuteOfDay,
      residentId: resident.id, sceneId: resident.sceneId, poiId: resident.currentPoiId }
  });
  if (!trade) return false;
  removeItem(cargo, itemId, 1);
  return true;
}

export function intakeAffordableMeal(world, resident) {
  if (!buyAndConsume(world, resident, 'seabreeze_inn', 'prepared_meal', RESIDENT_MEAL_PRICE)) return false;
  remitTownShare(world, 'building:seabreeze_inn', 1, '餐费公摊');
  return true;
}

export function buyHerbalRemedy(world, resident) {
  return buyAndConsume(world, resident, 'horn_shop', 'windflower_potion', HERBAL_RETAIL_PRICE);
}

// A specified part of settled sales funds the town's meal allowances.
export function remitTownShare(world, payerId, amount, reason) {
  return executePayment(world.economy, {
    payerId, payeeId: FUND, amount, reason, clock: world.worldClock
  });
}

export function recordSupplyContribution(world, trade) {
  if (!world.townLife) return;
  if (trade.itemId === 'fish_raw' && trade.sellerWalletId === 'resident:finn') {
    remitTownShare(world, trade.sellerWalletId, 6, '渔货合作份额');
  } else if (trade.itemId === 'fish_raw' && trade.sellerWalletId === 'building:fish_market') {
    remitTownShare(world, trade.sellerWalletId, 1, '鱼市合作份额');
  } else if (trade.itemId === 'flour' && trade.sellerWalletId === 'building:windmill_mill') {
    remitTownShare(world, trade.sellerWalletId, 4, '磨坊合作份额');
  } else if (trade.sellerWalletId === 'building:port_warehouse') {
    remitTownShare(world, trade.sellerWalletId, trade.total, '港口公营货款');
  } else if (trade.itemId === 'repair_tools' && trade.sellerWalletId === 'building:blacksmith_shop') {
    // Keep 12 for the next set of ore and timber.
    remitTownShare(world, trade.sellerWalletId, Math.max(0, trade.total - 12), '维修合作份额');
  }
}

const PORT_CARGO = { iron_ore: 4, timber: 4, glass_bottle: 6 };

export function getHarborManifest(world, timeMode) {
  const life = world.townLife;
  if (!life || world.worldClock.dayIndex < life.nextCargoDay ||
    world.worldClock.minuteOfDay < 480 || timeMode === 'night' || isAdverseWeather(world.weatherState.type)) return null;
  const items = world.inventories.buildings.port_warehouse.items.map(stack => ({ ...stack }));
  const staging = { ...world.inventories.buildings.port_warehouse, items };
  const manifest = {};
  for (const [id, capacity] of Object.entries(PORT_CARGO)) {
    const onHand = items.reduce((sum, stack) => sum + (stack.itemId === id ? stack.quantity : 0), 0);
    const amount = capacity - onHand;
    if (amount > 0 && canAddItems(staging, id, amount)) {
      addItem(staging, id, amount);
      manifest[id] = amount;
    }
  }
  return Object.keys(manifest).length ? manifest : null;
}

export function receiveHarborManifest(world, manifest) {
  const warehouse = world.inventories.buildings.port_warehouse;
  const clock = world.worldClock;
  for (const [id, quantity] of Object.entries(manifest)) addItem(warehouse, id, quantity);
  world.townLife.imports.push({
    day: clock.dayIndex, minute: clock.minuteOfDay, source: '海峡商船', manifest
  });
  if (world.townLife.imports.length > 80) world.townLife.imports.shift();
  world.townLife.nextCargoDay = clock.dayIndex + 2;
}

export function recordMillRun(world) {
  world.townLife.millRuns += 1;
  if (world.townLife.millRuns >= 18 &&
      removeItem(world.inventories.buildings.windmill_mill, 'repair_tools', 1)) {
    world.townLife.millRuns = 0;
    world.townLife.maintenance += 1;
    const mill = 'building:windmill_mill';
    if (getWalletBalance(world.economy, mill) >= 12 + 24) remitTownShare(world, mill, 12, '磨坊检修结余');
    return true;
  }
  return false;
}

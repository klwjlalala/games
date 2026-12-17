import { BUILDINGS } from '../definitions/buildings.js';
import { ITEMS } from '../definitions/items.js';
import { canAddItems, getItemCount } from '../entities/inventory.js';
import { isBuildingOpen } from '../queries/buildings.js';
import { executeTrade, getWalletBalance } from './economy.js';
import { applyRelationshipEvent, createRelationshipState } from './resident-relationships.js';
import { getResourceGrowthRate } from './weather.js';

// One standing offer per shop. Only the shop ID and dates are stored in the save.
// Terms and payout always come from these definitions, never from chat or a saved price.
export const COMMISSIONS = [
  {
    buildingId: 'herb_greenhouse', itemId: 'windflower', quantity: 2, unitPrice: 5, target: 3,
    sources: ['f3', 'f2', 'f1'], title: '海风里的药香',
    request: '想留两株海岸的风铃草，等空药瓶一到就能熬药。',
    thanks: '这两株我留给下一锅药水。谢谢你跑这一趟！'
  },
  {
    buildingId: 'windmill_mill', itemId: 'wheat_grain', quantity: 2, unitPrice: 3, target: 4,
    sources: ['hill_wheat_plot_02', 'hill_wheat_plot_01'], title: '风起前的一袋麦',
    request: '磨一袋面粉要两份小麦。帮我往料斗里添一批吧。',
    thanks: '够磨一袋面粉了。下回经过磨坊，来听听石磨的声音吧。'
  },
  {
    buildingId: 'seabreeze_inn', itemId: 'fish_raw', quantity: 1, unitPrice: 10, target: 2,
    sources: ['pier_fish_trap_01'], title: '今晚添一道鱼',
    request: '我想备条鲜鱼，配上磨坊的面粉，够做两份热餐。',
    thanks: '鱼已经收进厨房了。等下一锅开火，我就用上它。'
  },
  {
    buildingId: 'horn_shop', itemId: 'wool', quantity: 2, unitPrice: 4, target: 3,
    sources: ['pasture_wool_02', 'pasture_wool_01'], title: '羊坡捎来的暖意',
    request: '老街的客人又来问羊毛了。能从羊坡捎两份到摊上吗？',
    thanks: '羊毛收到了。等客人来问，我可有货摆上架了！'
  }
].map(order => {
  const building = BUILDINGS[order.buildingId];
  const desk = building.workstations.find(point => point.id === building.storageWorkstationId);
  return {
    ...order, building, residentId: building.operator.residentId,
    sceneId: building.interiorSceneId || building.exteriorSceneId,
    hotspotId: desk?.hotspotId || building.exteriorPoiId,
    desk: desk?.name || building.name, total: order.quantity * order.unitPrice,
    item: ITEMS[order.itemId].name
  };
});

export function createCommissions() {
  return { active: null, completed: {} };
}

export function restoreCommissions(saved, clock) {
  const book = createCommissions();
  if (saved === undefined) return book;
  const validDay = day => Number.isInteger(day) && day >= 1 && day <= clock.dayIndex;
  const known = id => COMMISSIONS.some(order => order.buildingId === id);
  if (!saved?.completed || typeof saved.completed !== 'object' || Array.isArray(saved.completed)) {
    throw new Error('Invalid commission history.');
  }
  for (const [id, day] of Object.entries(saved.completed)) {
    if (!known(id) || !validDay(day)) throw new Error('Invalid delivery date or shop.');
    book.completed[id] = day;
  }
  if (saved.active !== null) {
    const { buildingId, day, minute } = saved.active || {};
    if (!known(buildingId) || !validDay(day) || book.completed[buildingId] >= day ||
        !Number.isInteger(minute) || minute < 0 || minute >= 1440 ||
        (day === clock.dayIndex && minute > clock.minuteOfDay)) throw new Error('Invalid active commission.');
    book.active = { buildingId, day, minute };
  }
  return book;
}

export function activeCommission(world) {
  const active = world.commissions?.active;
  return active && COMMISSIONS.find(order => order.buildingId === active.buildingId);
}

// Reserved goods stay in the bag. Returning an order releases them immediately.
export function spendableCount(world, itemId) {
  const order = activeCommission(world);
  const held = order?.itemId === itemId ? order.quantity : 0;
  return Math.max(0, getItemCount(world.inventories.player, itemId) - held);
}

export function deliveryBlocker(world, order, mode) {
  if (!order || order !== activeCommission(world)) return '这份委托已结束，请查看委托簿。';
  if (!isBuildingOpen(order.building, mode)) return order.building.opening.closedMessage;
  const missing = order.quantity - getItemCount(world.inventories.player, order.itemId);
  if (missing > 0) return '还缺' + order.item + ' ×' + missing + '，点委托进度前往采集。';
  const stock = world.inventories.buildings[order.buildingId];
  if (!canAddItems(stock, order.itemId, order.quantity)) return order.building.name + '仓库已满，等腾出货位再来。';
  const shortfall = order.total - getWalletBalance(world.economy, stock.id);
  if (shortfall > 0) return order.building.name + '还差 ' + shortfall + ' 风贝，货物仍在你的背包里。';
  return '';
}

export function commissionAvailable(world, order) {
  const stock = world.inventories.buildings[order.buildingId];
  return world.commissions.completed[order.buildingId] !== world.worldClock.dayIndex &&
    getItemCount(stock, order.itemId) < order.target &&
    canAddItems(stock, order.itemId, order.quantity) &&
    getWalletBalance(world.economy, stock.id) >= order.total;
}

export function acceptCommission(world, buildingId) {
  const order = COMMISSIONS.find(candidate => candidate.buildingId === buildingId);
  if (!order || world.commissions.active || !commissionAvailable(world, order)) return false;
  const { dayIndex, minuteOfDay } = world.worldClock;
  world.commissions.active = { buildingId, day: dayIndex, minute: Math.floor(minuteOfDay) };
  return true;
}

// Give the traveler a head start without stalling production indefinitely or on offline catch-up.
export function awaitingTraveler(world, buildingId, itemId) {
  const active = world.commissions?.active;
  if (!active || active.buildingId !== buildingId || activeCommission(world).itemId !== itemId) return false;
  const { dayIndex, minuteOfDay } = world.worldClock;
  return (dayIndex - active.day) * 1440 + minuteOfDay - active.minute < 90;
}

export function commissionProgress(world, order) {
  const count = getItemCount(world.inventories.player, order.itemId);
  if (count >= order.quantity) return { count, ready: true };
  const nodes = order.sources.map(id => world.resourceNodes.find(node => node.id === id));
  const source = nodes.find(node => !node.collected);
  if (source) return { count, source };
  const wait = Math.ceil(Math.min(...nodes.map(node =>
    node.regrowRemaining / (60 * getResourceGrowthRate(node.resourceId, world.weatherState)))));
  return { count, wait };
}

export function deliverCommission(world, buildingId, hotspotId, mode) {
  const order = activeCommission(world);
  if (!order || order.buildingId !== buildingId || order.sceneId !== world.currentSceneId ||
      order.hotspotId !== hotspotId || deliveryBlocker(world, order, mode)) return null;
  const resident = world.residents.find(person => person.id === order.residentId);
  if (!resident) return null;
  const stock = world.inventories.buildings[buildingId];
  const trade = executeTrade(world.economy, {
    buyerWalletId: stock.id, sellerWalletId: 'player',
    buyerInventory: stock, sellerInventory: world.inventories.player,
    itemId: order.itemId, quantity: order.quantity, unitPrice: order.unitPrice,
    context: { ...world.worldClock, residentId: resident.id, sceneId: order.sceneId, poiId: hotspotId }
  });
  if (!trade) return null;
  world.commissions.active = null;
  world.commissions.completed[buildingId] = trade.dayIndex;
  const bond = resident.relationships.player ??= createRelationshipState();
  applyRelationshipEvent(bond, 'help');
  applyRelationshipEvent(bond, 'trade_completed');
  resident.decisionTimer = 0;
  return { trade, resident };
}

export function commissionNews(world, residentId) {
  const order = COMMISSIONS.find(candidate => candidate.residentId === residentId);
  if (!order) return '';
  if (order === activeCommission(world)) {
    const destination = order.building.interiorSceneId ? order.building.name + '的' + order.desk : order.desk;
    return '你接了我的委托，' + order.item + ' ×' + order.quantity + ' 送到' + destination +
      '就好，约好的报酬是 ' + order.total + ' 风贝。';
  }
  const last = world.commissions.completed[order.buildingId];
  if (last && (last === world.worldClock.dayIndex || !commissionAvailable(world, order))) {
    return '第 ' + last + ' 天你送来的' + order.item + '我还记得。' + order.thanks;
  }
  if (commissionAvailable(world, order)) {
    return order.request + ' 报酬是 ' + order.total + ' 风贝。' +
      (activeCommission(world) ? '你还有一单在身，先忙完那趟吧。' : '可以找我接单，也可以在小镇手记里接。');
  }
  return '眼下没挂委托，等要进货了我会写在小镇手记里。';
}

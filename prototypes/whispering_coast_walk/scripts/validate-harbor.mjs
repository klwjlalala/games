import test from 'node:test';
import assert from 'node:assert/strict';
import { createWorldClock } from '../src/world/simulation/world-clock.js';
import { createEconomyState } from '../src/world/simulation/economy.js';
import { createInventoryRegistry, addItem } from '../src/world/entities/inventory.js';
import { COMMISSIONS, createCommissions, acceptCommission, spendableCount, deliveryBlocker, deliverCommission } from '../src/world/simulation/commissions.js';
import { chapter, restoreHarbor, chooseSignal, speakForChapter, harborEvent, harborRumor, useKeepsake } from '../src/world/simulation/harbor.js';
import { district, landscape, doors, distance } from '../src/open/land.js';

function initial() {
  const worldClock = createWorldClock();
  return {
    worldClock, harbor: restoreHarbor(undefined, worldClock), economy: createEconomyState(),
    commissions: createCommissions(), char: { hp: 100, hpTrail: 100, maxHp: 100, stamina: 100 },
    inventories: createInventoryRegistry({ buildingIds: COMMISSIONS.map(c => c.buildingId) }),
    residents: COMMISSIONS.map(c => ({id: c.residentId, relationships: {}}))
  };
}

for (const order of COMMISSIONS) test('reserve, release and settle ' + order.itemId, () => {
  const w = initial(), {itemId, buildingId, quantity, total} = order;
  w.currentSceneId = order.sceneId;
  const stock = w.inventories.buildings[buildingId], wallet = w.economy.wallets[stock.id];
  assert.ok(acceptCommission(w, buildingId));
  assert.match(deliveryBlocker(w, order, 'morning'), /还缺/);
  addItem(w.inventories.player, itemId, quantity);
  assert.equal(spendableCount(w, itemId), 0);
  w.commissions.active = null;
  assert.equal(spendableCount(w, itemId), quantity);
  assert.ok(acceptCommission(w, buildingId));
  addItem(w.inventories.player, itemId, 1);
  assert.equal(spendableCount(w, itemId), 1);
  const pay = () => deliverCommission(w, buildingId, order.hotspotId, 'morning');
  wallet.balance = total - 1;
  assert.match(deliveryBlocker(w, order, 'morning'), /还差 1/);
  assert.equal(pay(), null);
  wallet.balance++;
  stock.slotCapacity = 0;
  assert.match(deliveryBlocker(w, order, 'morning'), /仓库已满/);
  assert.equal(pay(), null);
  stock.slotCapacity = 1;
  assert.equal(pay().trade.total, total);
  assert.equal(pay(), null);
  assert.equal(spendableCount(w, itemId), 1);
  assert.equal(w.economy.wallets.player.balance, 80 + total);
  assert.equal(chapter(w).step, 2);
});
for (const [route,id] of [['light','barton'],['tide','finn']]) test('chapter ' + route, () => {
  const w = initial(), horn = w.residents.find(r => r.id === 'horn');
  assert.equal(speakForChapter(w, horn), null);
  assert.equal(chooseSignal(w, route), false);
  w.commissions.completed.herb_greenhouse = 1;
  assert.match(harborRumor(w,'horn'),/风铃草/);
  assert.ok(speakForChapter(w,horn));
  assert.equal(speakForChapter(w,horn), null);
  assert.ok(chooseSignal(w, route));
  assert.equal(chooseSignal(w, route), false);
  w.harbor = restoreHarbor(structuredClone(w.harbor), w.worldClock);
  const recipient = {id, shortName:id, relationships:{}};
  assert.ok(speakForChapter(w,recipient).ending);
  assert.equal(speakForChapter(w,recipient), null);
  assert.equal(recipient.relationships.player.trust, 2);
  assert.equal(useKeepsake(w), false);
  w.char.hp = 15;
  assert.ok(useKeepsake(w));
  assert.equal(w.char.hp,45);
  w.harbor = restoreHarbor(structuredClone(w.harbor), w.worldClock);
  assert.equal(useKeepsake(w), false);
  ++w.worldClock.dayIndex;
  assert.ok(useKeepsake(w));
  for(let i=0; i<25; i++) harborEvent(w,String(i));
  assert.equal(w.harbor.events.length,12);
  assert.match(w.harbor.events.at(-1),/24$/);
});
test('old saves and invalid optional story data', () => {
  const w = initial();
  assert.equal(chapter(w).step,1);
  assert.deepEqual(restoreHarbor({route:'invalid',stage:'done',events:[null]},w.worldClock), w.harbor);
});
test('3D logbook can be reached from the beacon', () => {
  const p = {x:61.25,z:20.6};
  assert.equal(district(p),'old_pier');
  assert.ok(distance(landscape().path(doors.beacon,p).at(-1),p)<1);
});

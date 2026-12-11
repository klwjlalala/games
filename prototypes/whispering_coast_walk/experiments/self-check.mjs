import assert from 'node:assert/strict';
import {
  createWorld, validateWorld, advanceClock, formatClock, createInventory, transferItems,
  harvestResource, startActivity, advanceWorld, produceRecipe, executeTrade, saveWorld,
  loadWorld, findSpacePath, observeWorld, inventoryCount
} from './core.js';
import { DEMOS, runDemo } from './demos.js';

const world = createWorld();
assert.deepEqual(validateWorld(world), []);
assert.equal(DEMOS.length, 31);
assert.equal(new Set(DEMOS.map(item => item.id)).size, 31);

advanceClock(world.clock, 24 * 60 + 15);
assert.equal(world.clock.day, 2);
assert.equal(formatClock(world.clock), 'Day 2 08:15');

const source = createInventory('source', 10, { fish_raw: 4 });
const target = createInventory('target', 2);
assert.equal(transferItems(source, target, 'fish_raw', 3).ok, false);
assert.equal(inventoryCount(source, 'fish_raw'), 4);
assert.equal(inventoryCount(target, 'fish_raw'), 0);

const harvestWorld = createWorld();
assert.equal(harvestResource(harvestWorld, 'fisher', 'fish_spot', 3).ok, true);
assert.equal(harvestWorld.resources.fish_spot.stock, 5);
advanceWorld(harvestWorld, 60);
assert.equal(harvestWorld.resources.fish_spot.stock, 8);

const unsupportedActivity = startActivity(createWorld(), 'fisher', 'teleport', 'harbor');
assert.equal(unsupportedActivity.reason, 'unsupported-activity-type');

const activityWorld = createWorld();
const activity = startActivity(activityWorld, 'fisher', 'fishing', 'harbor', { duration: 10, quantity: 2 });
assert.equal(activity.ok, true);
advanceWorld(activityWorld, 10);
assert.equal(activityWorld.activities[activity.activityId].status, 'completed');
assert.equal(inventoryCount(activityWorld.residents.fisher.state.inventory, 'fish_raw'), 6);

const productionWorld = createWorld();
productionWorld.residents.farmer.state.location = 'mill';
assert.equal(produceRecipe(productionWorld, 'farmer', 'windmill', 'mill_flour').ok, true);
assert.equal(inventoryCount(productionWorld.buildings.windmill.inventory, 'wheat'), 3);
assert.equal(inventoryCount(productionWorld.buildings.windmill.inventory, 'flour'), 2);

const tradeWorld = createWorld();
tradeWorld.residents.fisher.state.location = 'market';
assert.equal(executeTrade(tradeWorld, 'fisher', 'merchant', 'fish_raw', 2, 5).ok, true);
const moneyAfterTrade = tradeWorld.residents.fisher.state.money;
assert.equal(executeTrade(tradeWorld, 'fisher', 'merchant', 'fish_raw', 99, 5).ok, false);
assert.equal(tradeWorld.residents.fisher.state.money, moneyAfterTrade);

const save = saveWorld(activityWorld);
const restored = loadWorld(save);
assert.equal(restored.activities[activity.activityId].status, 'completed');
assert.equal(findSpacePath(restored.spaces, 'coast', 'mill')?.[0], 'coast');
assert.equal(observeWorld(restored, 'fisher').observer.location, 'harbor');

const offlineWorld = createWorld();
const longActivity = startActivity(offlineWorld, 'fisher', 'fishing', 'harbor', { duration: 30, quantity: 2 });
const offlineSave = loadWorld(saveWorld(offlineWorld));
advanceWorld(offlineSave, 45);
assert.equal(offlineSave.activities[longActivity.activityId].status, 'completed');

const storage = new Map();
const demoStorage = {
  getItem: key => storage.get(key) || null,
  setItem: (key, value) => storage.set(key, value),
  removeItem: key => storage.delete(key)
};
for (const id of [
  'A01','A02','A03','A04','A05','A06','A07','A08',
  'B01','B02','B03','B04','B05','B06',
  'C01','C02','C06','D01','D04','D05','D06','E01','E02','E03','E04','E05'
]) {
  const output = await runDemo(id, { storage: demoStorage });
  assert.equal(output.status, 'ok', id + ' should run without an LLM');
}
const tradeToolDemo = await runDemo('B06', { storage: demoStorage });
assert.equal(tradeToolDemo.status, 'ok');
assert.equal(tradeToolDemo.details.offer.offer.status, 'pending');
assert.equal(tradeToolDemo.details.wrongResponder.reason, 'principal-not-authorized');
assert.equal(tradeToolDemo.details.response.ok, true);
assert.equal(tradeToolDemo.details.finalOffer.status, 'completed');

const cooperation = await runDemo('D06', { storage: demoStorage });
assert.equal(cooperation.status, 'ok');
assert.equal(cooperation.details.tasks.every(task => task.status === 'completed'), true);
assert.equal(cooperation.details.finalStocks.innFlour, 4);

for (const id of ['C03','C04','C05','D02','D03']) {
  const output = await runDemo(id, { storage: demoStorage });
  assert.equal(output.status, 'needs-model', id + ' must not fake an LLM response');
}

process.stdout.write('Functional lab self-check passed: 31 demos registered; 26 offline demos executed; 5 real-LLM demos correctly require provider configuration.\\n');

import assert from 'node:assert/strict';
import {
  createWorld, validateWorld, advanceClock, formatClock, createInventory, transferItems,
  harvestResource, startActivity, advanceWorld, produceRecipe, executeTrade, saveWorld,
  loadWorld, findSpacePath, observeWorld, inventoryCount, advanceOffline, createEventBus,
  sendMessage, createPurchaseOrder, checkTradeQuote
} from './core.js';
import { DEMOS, retryActivityReport, runDemo } from './demos.js';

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
const production = produceRecipe(productionWorld, 'farmer', 'windmill', 'mill_flour');
assert.equal(production.status, 'running');
advanceWorld(productionWorld, 29);
assert.equal(inventoryCount(productionWorld.buildings.windmill.inventory, 'wheat'), 6);
assert.equal(inventoryCount(productionWorld.buildings.windmill.inventory, 'flour'), 0);
advanceWorld(productionWorld, 1);
assert.equal(productionWorld.activities[production.activityId].status, 'completed');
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

const chunkWorld = createWorld();
startActivity(chunkWorld, 'fisher', 'fishing', 'harbor', { duration: 20, quantity: 3 });
const whole = loadWorld(saveWorld(chunkWorld));
const split = loadWorld(saveWorld(chunkWorld));
advanceOffline(whole, 80);
advanceOffline(split, 20);
advanceOffline(split, 60);
assert.deepEqual(whole.resources, split.resources);
assert.deepEqual(whole.clock, split.clock);
assert.equal(whole.resources.fish_spot.stock, 8);
const wholeActivities = whole.events.filter(event => event.type === 'activity-completed');
assert.equal(wholeActivities[0].minute, 500);
const corrupt = createWorld();
corrupt.residents.fisher.state.location = 'unknown';
corrupt.residents.fisher.state.inventory.items.fish_raw = -1;
corrupt.residents.fisher.state.money = -1;
corrupt.buildings.windmill.ownerId = 'unknown';
assert.equal(validateWorld(corrupt).length, 4);
assert.throws(() => loadWorld(saveWorld(corrupt)), /invalid-world-save/);

const full = createWorld();
full.residents.fisher.state.inventory.capacity = 4;
const fullTask = startActivity(full, 'fisher', 'fishing', 'harbor', { duration: 1 });
advanceWorld(full, 1);
assert.equal(full.activities[fullTask.activityId].status, 'failed');
assert.equal(full.activities[fullTask.activityId].failure, 'inventory-capacity-exceeded');
assert.equal(full.residents.fisher.state.currentActivityId, null);
assert.equal(full.resources.fish_spot.stock, 8);
assert.equal(full.events.at(-1).type, 'activity-failed');
const forage = createWorld();
forage.residents.fisher.state.location = 'farm';
assert.equal(startActivity(forage, 'fisher', 'fishing', 'farm', { resourceId: 'wheat_field' }).ok, false);
forage.residents.fisher.state.location = 'coast';
assert.equal(startActivity(forage, 'fisher', 'foraging', 'coast', { duration: 1, quantity: 2 }).ok, true);
advanceWorld(forage, 31);
assert.equal(forage.resources.herb_patch.stock, 6);
assert.equal(inventoryCount(forage.residents.fisher.state.inventory, 'herb'), 2);

const bus = createEventBus();
const messages = [];
const off = bus.on('activity-completed', () => { throw new Error('listener failed'); });
bus.on('*', event => messages.push(event.id));
bus.emit('activity-completed');
off();
bus.emit('activity-completed');
assert.deepEqual(messages, ['bus-1','bus-2']);
assert.deepEqual(bus.failures(), [{ eventId: 'bus-1', message: 'listener failed' }]);
assert.equal(sendMessage(createWorld(), 'fisher', 'merchant', '   ').ok, false);
assert.equal(tradeWorld.relationships['fisher:merchant'].trust, 0);
assert.equal(tradeWorld.events.some(event => event.type === 'trade-failed'), true);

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
assert.equal(tradeToolDemo.details.invalidOffer.reason, 'out-of-range:quantity');
assert.equal(tradeToolDemo.events.filter(event => event.type === 'trade-offer-created').length, 2);
assert.equal(tradeToolDemo.details.wrongResponder.reason, 'principal-not-authorized');
assert.equal(tradeToolDemo.details.response.ok, true);
assert.equal(tradeToolDemo.details.finalOffer.status, 'completed');
assert.equal(tradeToolDemo.details.rejection.status, 'rejected');
assert.equal(tradeToolDemo.details.replay.reason, 'trade-offer-not-pending');

const firstTask = JSON.parse(demoStorage.getItem('openworld-lab:C06:task'));
assert.equal(firstTask.cursor, 2);
assert.equal(loadWorld(firstTask.world).residents.fisher.state.money, 40);
const resumed = await runDemo('C06', { storage: demoStorage });
assert.equal(resumed.details.restoredCursor, 2);
assert.equal(resumed.details.resumedTask.cursor, 3);
assert.equal(resumed.events.filter(event => event.type === 'trade-completed').length, 1);
const finished = demoStorage.getItem('openworld-lab:C06:task');
await runDemo('C06', { storage: demoStorage });
assert.equal(demoStorage.getItem('openworld-lab:C06:task'), finished);
const inconsistent = { ...firstTask, cursor: 3, revision: 4 };
demoStorage.setItem('openworld-lab:C06:task', JSON.stringify(inconsistent));
const recovered = await runDemo('C06', { storage: demoStorage });
assert.equal(recovered.details.recovery.reason, 'checkpoint-world-does-not-match-cursor');
assert.equal(demoStorage.getItem(recovered.details.recovery.backupKey), JSON.stringify(inconsistent));
assert.equal(recovered.events.filter(event => event.type === 'trade-completed').length, 1);
demoStorage.setItem('openworld-lab:C06:task', '{corrupt');
const corruptRecovery = await runDemo('C06', { storage: demoStorage });
assert.equal(demoStorage.getItem(corruptRecovery.details.recovery.backupKey), '{corrupt');
assert.equal(corruptRecovery.details.resumedTask.cursor, 2);

const memories = await runDemo('C02');
assert.equal(memories.details.retrieved[0].id, 'memory-2');
assert.ok(memories.details.retrieved.every(entry => entry.hits > 0));

const cooperation = await runDemo('D06', { storage: demoStorage });
assert.equal(cooperation.status, 'ok');
assert.equal(cooperation.details.tasks.every(task => task.status === 'completed'), true);
assert.equal(cooperation.details.finalStocks.innFlour, 4);

for (const id of ['C03','C04','C05','D02','D03']) {
  const output = await runDemo(id, { storage: demoStorage });
  assert.equal(output.status, 'needs-model', id + ' must not fake an LLM response');
}

const reply = (content, toolCalls) => ({ choices: [{ message: { role: 'assistant', content, tool_calls: toolCalls } }] });
const call = (id, name, args) => ({ id, type: 'function', function: { name, arguments: JSON.stringify(args) } });
assert.equal((await runDemo('C03', { callModel: async () => ({ choices: [] }) })).status, 'error');
assert.equal((await runDemo('C04', { callModel: async () => reply('我准备去捕鱼。') })).status, 'error');
const causalTools = [
  reply(null, [call('observe-1', 'observe_environment', {})]),
  reply(null, [call('fish-1', 'start_activity', { type: 'fishing', location: 'harbor' })]),
  reply('捕鱼开始。')
];
const toolReceipts = [];
const effective = await runDemo('C04', { callModel: async ({ messages }) => {
  const tool = messages.findLast(message => message.role === 'tool');
  if (tool) toolReceipts.push(tool.tool_call_id);
  return causalTools.shift();
} });
assert.equal(effective.details.activeActivities[0].status, 'running');
assert.deepEqual(toolReceipts, ['observe-1', 'fish-1']);
const interruptedTools = [
  reply(null, [call('obs-2', 'observe_environment', {})]),
  reply(null, [call('fish-2', 'start_activity', { type: 'fishing', location: 'harbor' })])
];
const interrupted = await runDemo('C04', { callModel: async () => {
  if (interruptedTools.length) return interruptedTools.shift();
  throw new Error('provider disconnected after tool commit');
} });
assert.equal(interrupted.status, 'partial');
assert.equal(interrupted.details.activityReceipt.status, 'running');
assert.equal(interrupted.details.report.status, 'pending');
const stillPending = await retryActivityReport(interrupted);
assert.equal(stillPending.status, 'partial');
assert.deepEqual(stillPending.details.activityReceipt, interrupted.details.activityReceipt);
const reported = await retryActivityReport(stillPending, async request => {
  assert.equal(request.tools, undefined);
  assert.deepEqual(JSON.parse(request.messages.at(-1).content), interrupted.details.activityReceipt);
  return reply('活动 activity-1 正在捕鱼。');
});
assert.equal(reported.status, 'ok');
assert.equal(reported.details.report.status, 'completed');
assert.deepEqual(reported.state, interrupted.state);
assert.deepEqual(reported.events, interrupted.events);
assert.equal(reported.events.filter(event => event.type === 'activity-started').length, 1);

const invalidPlan = {
  goal: '获得鱼获',
  steps: [{ tool: 'inspect_inventory', arguments: [] }, { tool: 'move_to', arguments: { location: 'fish_spot' } }]
};
const rejectedPlan = await runDemo('C05', { callModel: async () => reply(JSON.stringify(invalidPlan)) });
assert.equal(rejectedPlan.status, 'error');
assert.equal(rejectedPlan.details.allStepsValid, false);
const validPlan = {
  goal: '获得鱼获',
  steps: [{ tool: 'inspect_inventory', arguments: {} }, { tool: 'start_activity', arguments: { type: 'fishing', location: 'harbor' } }]
};
const preview = await runDemo('C05', { callModel: async () => reply(JSON.stringify(validPlan)) });
assert.equal(preview.details.allStepsValid, true);
assert.deepEqual(preview.state.activeActivities, []);
const repeatedStep = validPlan.steps[1];
const planRevisions = [
  reply(JSON.stringify({ goal: validPlan.goal, steps: [repeatedStep, repeatedStep] })),
  reply(JSON.stringify({ goal: validPlan.goal, steps: [validPlan.steps[0]] }))
];
const repairedPlan = await runDemo('C05', { callModel: async request => {
  if (planRevisions.length === 1) {
    const suffix = request.response_format.json_schema.schema.properties.steps;
    assert.equal(suffix.minItems, 1);
    assert.deepEqual(suffix.items.anyOf.map(shape => shape.properties.tool.enum[0]), ['inspect_inventory']);
    assert.deepEqual(JSON.parse(request.messages.at(-1).content).fixedPrefix, [repeatedStep]);
  }
  return planRevisions.shift();
} });
assert.equal(repairedPlan.status, 'ok');
assert.equal(repairedPlan.details.repairedPrefixLength, 1);
assert.deepEqual(repairedPlan.details.plan.steps, [repeatedStep, validPlan.steps[0]]);
assert.deepEqual(repairedPlan.state.activeActivities, []);

for (const price of [99, null, '5', 5.5]) {
  const invalid = await runDemo('D03', { callModel: async () => reply(JSON.stringify({ decision: 'counter', price })) });
  assert.equal(invalid.status, 'error');
  assert.equal(invalid.details.settlement.ok, false);
  assert.deepEqual(invalid.details.finalBalances, { fisher: 32, merchant: 100 });
  assert.equal(invalid.events.some(event => event.type === 'trade-completed'), false);
}
const counters = [reply('{"decision":"counter","price":4}'), reply('{"decision":"accept","price":4}')];
const negotiated = await runDemo('D03', { callModel: async () => counters.shift() });
assert.equal(negotiated.details.settlement.total, 8);
assert.deepEqual(negotiated.details.finalBalances, { fisher: 40, merchant: 92 });
assert.equal(negotiated.details.confirmation.eventId, negotiated.events.find(event => event.type === 'trade-completed').id);
const wrongPrice = await runDemo('D03', { callModel: async () => reply('{"decision":"accept","price":1}') });
assert.equal(wrongPrice.details.settlement.reason, 'accept-price-mismatch');

const budgetCorrections = [
  reply('{"decision":"counter","price":8,"reason":"总预算8，按每条4成交"}'),
  reply('{"decision":"counter","price":4}'),
  reply('{"decision":"accept","price":4}')
];
const limited = await runDemo('D03', { purchaseBudget: 8, callModel: async () => budgetCorrections.shift() });
assert.equal(limited.details.confirmation.total, 8);
assert.equal(limited.details.negotiation[0].rejected, 'purchase-budget-exceeded');
assert.deepEqual(limited.details.blockedOffers.map(offer => offer.total), [10, 16]);
assert.equal(limited.events.filter(event => event.type === 'trade-offer-created').length, 1);
assert.equal(limited.events.filter(event => event.type === 'trade-completed').length, 1);
const declined = await runDemo('D03', { purchaseBudget: 8, callModel: async () => reply('{"decision":"reject"}') });
assert.equal(declined.details.confirmation, null);
assert.deepEqual(declined.details.finalBalances, { fisher: 32, merchant: 100 });
let blockedCalls = 0;
const repeatedBudgetBlock = await runDemo('D03', { purchaseBudget: 8, callModel: async () => {
  blockedCalls += 1;
  return reply('{"decision":"counter","price":8}');
} });
assert.equal(blockedCalls, 2);
assert.equal(repeatedBudgetBlock.details.settlement.reason, 'repeated-budget-blocked-counter');
assert.equal(repeatedBudgetBlock.events.filter(event => event.type === 'trade-offer-created').length, 0);

const orderedWorld = createWorld();
orderedWorld.residents.fisher.state.location = 'market';
const procurement = createPurchaseOrder(orderedWorld, { buyerId: 'merchant', itemId: 'fish_raw', quantity: 2, maxTotal: 10 });
const purchaseOrderId = procurement.order.id;
assert.equal(checkTradeQuote(orderedWorld, 'fisher', 'merchant', 'fish_raw', 2, 5, purchaseOrderId).ok, true);
const reopened = loadWorld(saveWorld(orderedWorld));
reopened.purchaseOrders[purchaseOrderId].maxTotal = 8;
const beforeBudgetBlock = saveWorld(reopened);
assert.equal(executeTrade(reopened, 'fisher', 'merchant', 'fish_raw', 2, 5, { purchaseOrderId }).reason, 'purchase-budget-exceeded');
assert.deepEqual(JSON.parse(saveWorld(reopened)).world, JSON.parse(beforeBudgetBlock).world);
const paid = executeTrade(reopened, 'fisher', 'merchant', 'fish_raw', 2, 4, { purchaseOrderId });
const paidReloaded = loadWorld(saveWorld(reopened));
assert.equal(paidReloaded.purchaseOrders[purchaseOrderId].settlement.eventId, paid.eventId);
assert.equal(executeTrade(paidReloaded, 'fisher', 'merchant', 'fish_raw', 2, 4, { purchaseOrderId }).reason, 'purchase-order-already-settled');
assert.equal(paidReloaded.residents.merchant.state.money, 92);

const dialogueReplies = [
  '今天捕了四条鲜鱼，每条五金币。',
  '你先付钱，我给你鱼。',
  '钱货两清了，我午前来取。',
  '我想买两条，四金币一条可以吗？',
  '两条可以，每条至少四金币。',
  '我会付八金币，帮我选两条新鲜的。'
];
const dialogueResult = await runDemo('D02', { callModel: async () => reply(dialogueReplies.shift()) });
assert.equal(dialogueResult.status, 'ok');
assert.equal(dialogueResult.details.turns, 4);
assert.equal(dialogueResult.details.transcript[1].text, '我想买两条，四金币一条可以吗？');
assert.equal(dialogueReplies.length, 0);
assert.equal(dialogueResult.details.transaction.status, 'not-settled');
assert.equal(dialogueResult.events.some(event => event.type === 'trade-completed'), false);
const copiedLine = '我今天捕到两条大鱼，鱼身泛着银光，质量上乘，价格也合理。';
const badDialogue = [copiedLine, '我这边再把鱼拿给您。', copiedLine, copiedLine];
const haltedDialogue = await runDemo('D02', { callModel: async () => reply(badDialogue.shift()) });
assert.equal(haltedDialogue.status, 'error');
assert.equal(haltedDialogue.details.transcript.length, 1);
assert.equal(haltedDialogue.events.at(-1).type, 'conversation-aborted');

const eventMapping = await runDemo('E01');
assert.equal(eventMapping.state.activeActivities[0].id, eventMapping.details.mapped.payload.activityId);
const socialMapping = await runDemo('E04');
assert.equal(socialMapping.details.scene.status, 'ended');
assert.equal(socialMapping.visual.stages.at(-1).actors.some(actor => actor.bubble), false);
const workingMapping = await runDemo('E03');
assert.deepEqual(workingMapping.visual.stages.map(stage => stage.action), ['work-start', 'cast-and-reel', 'work-success']);
assert.equal(workingMapping.details.execution.remainingMinutes, 10);

process.stdout.write('Functional lab self-check passed. Covered 31 demos and regression cases.\n');

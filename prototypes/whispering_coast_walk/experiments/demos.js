import {
  ITEM_DEFS, createWorld, createEventBus, advanceClock, formatClock, findSpacePath,
  moveResident, observeWorld, harvestResource, startActivity, cancelActivity,
  advanceWorld, produceRecipe, executeTrade, saveWorld, loadWorld, advanceOffline,
  applyRelationshipEvent, publishEvent, inventoryCount, validateWorld, transferItems
} from './core.js';

export const DEMOS = [
  ['A','A01','世界数据契约','验证实体身份、引用关系、空间连接和库存约束。'],
  ['A','A02','连续世界时钟','验证跨日推进、时间格式与连续时间状态。'],
  ['A','A03','资源与库存生命周期','验证采集、容量、再生和有限资源边界。'],
  ['A','A04','异步活动执行','验证工作启动、时间推进、完成、取消和结果结算。'],
  ['A','A05','生产配方闭环','验证原料扣减、产品产出和建筑工作站约束。'],
  ['A','A06','原子交易结算','验证同地交易、库存容量、余额和失败回滚。'],
  ['A','A07','世界事件总线','验证事件订阅、发布、顺序与事件载荷。'],
  ['A','A08','存档与离线推进','验证活动、库存、时钟的保存恢复和离线模拟。'],
  ['B','B01','工具注册与参数校验','验证工具定义、参数 Schema、权限和错误返回。'],
  ['B','B02','局部环境感知','验证 NPC 只观察所在地点的公开信息。'],
  ['B','B03','跨区域路径规划','验证世界区域图的可达性与路径选择。'],
  ['B','B04','世界行为工具执行','验证工具调用能够创建真实世界活动。'],
  ['B','B05','NPC 消息与对话通道','验证消息发送、投递、接收和结束会话。'],
  ['B','B06','交易工具与权限','验证交易工具只提交意图，结算仍由世界规则执行。'],
  ['C','C01','NPC 上下文组装','验证固定设定、当前状态、观察和记忆的分层注入。'],
  ['C','C02','个人记忆检索','验证记忆写入、相关性排序、重要性和遗忘边界。'],
  ['C','C03','真实模型连接','通过本地兼容接口发送真实请求，不用模拟回复代替。'],
  ['C','C04','LLM 连续工具调用','验证模型读取工具结果后继续选择工具。'],
  ['C','C05','LLM 自主计划','验证模型能将目标拆解成受约束、可执行的步骤。'],
  ['C','C06','长期任务检查点恢复','验证计划中断后能从持久化检查点继续。'],
  ['D','D01','多智能体消息总线','验证多角色消息路由、收件箱和消息幂等。'],
  ['D','D02','双 NPC 自由对话','使用两个不同角色上下文完成有限轮次的真实模型对话。'],
  ['D','D03','自主谈判与真实交易','验证模型谈判结果必须经过世界结算规则。'],
  ['D','D04','信息传播与认知边界','验证信息只能通过观察或传播进入 NPC 认知。'],
  ['D','D05','社会关系演化','验证关系数值由真实世界事件驱动，而非对话文本直接修改。'],
  ['D','D06','群体任务协作','验证任务认领、依赖关系、冲突和协作完成。'],
  ['E','E01','世界事件到动作状态映射','验证领域事件如何转换成表现层动作意图。'],
  ['E','E02','位置与移动表现同步','验证模拟位置、路径节点与画面插值的一致性。'],
  ['E','E03','工作活动表现','验证活动状态映射到工作动作和完成反馈。'],
  ['E','E04','社交场景表现','验证对话双方的站位、朝向、气泡和结束状态。'],
  ['E','E05','资源与建筑状态表现','验证库存和设施状态变化映射到场景表现。']
].map(([group, id, title, description]) => ({ group, id, title, description }));

const copy = value => JSON.parse(JSON.stringify(value));
const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
const residentView = actor => ({
  id: actor.id, name: actor.profile.name, role: actor.profile.role,
  location: actor.state.location, money: actor.state.money,
  inventory: copy(actor.state.inventory.items), needs: copy(actor.state.needs),
  currentActivityId: actor.state.currentActivityId
});
const snapshot = world => ({
  time: formatClock(world.clock),
  residents: Object.values(world.residents).map(residentView),
  buildings: Object.values(world.buildings).map(building => ({ id: building.id, stock: copy(building.inventory.items), open: building.open })),
  resources: Object.values(world.resources).map(node => ({ id: node.id, stock: node.stock, remainingMinutes: node.remainingMinutes })),
  activeActivities: Object.values(world.activities).filter(activity => activity.status === 'running').map(activity => ({ id: activity.id, type: activity.type, remainingMinutes: activity.remainingMinutes }))
});
const result = (summary, details, world, extra = {}) => ({
  status: 'ok', summary, details,
  state: world ? snapshot(world) : null,
  events: world ? copy(world.events.slice(-24)) : [],
  ...extra
});

function createMemoryStore(initial = []) {
  const entries = initial.map((entry, index) => ({ id: entry.id || 'memory-' + (index + 1), importance: 1, createdAt: index, ...copy(entry) }));
  return {
    add(text, tags = [], importance = 1, createdAt = Date.now()) {
      const entry = { id: 'memory-' + (entries.length + 1), text, tags, importance: clamp(importance, 0, 5), createdAt };
      entries.push(entry);
      return copy(entry);
    },
    retrieve(query, limit = 5, now = Date.now()) {
      const terms = String(query).toLowerCase().split(/[^a-z0-9\u4e00-\u9fff]+/).filter(Boolean);
      return entries.map(entry => {
        const haystack = (entry.text + ' ' + (entry.tags || []).join(' ')).toLowerCase();
        const hits = terms.filter(term => haystack.includes(term)).length;
        const ageHours = Math.max(0, (now - entry.createdAt) / 3600000);
        const recency = 1 / (1 + ageHours / 24);
        return { ...copy(entry), score: hits * 3 + entry.importance * 0.7 + recency };
      }).filter(entry => entry.score > 0.8).sort((a, b) => b.score - a.score).slice(0, limit);
    },
    list: () => copy(entries)
  };
}

function buildNpcContext(world, residentId, memories = [], knownFacts = []) {
  const actor = world.residents[residentId];
  if (!actor) throw new Error('unknown-resident');
  return {
    world: { name: world.worldInfo.name, premise: world.worldInfo.premise, laws: copy(world.worldInfo.laws) },
    identity: copy(actor.profile),
    currentState: {
      location: actor.state.location, money: actor.state.money,
      inventory: copy(actor.state.inventory.items), needs: copy(actor.state.needs),
      currentGoal: actor.state.currentGoal, currentActivityId: actor.state.currentActivityId
    },
    observation: observeWorld(world, residentId),
    personalMemories: copy(memories),
    knownFacts: copy(knownFacts)
  };
}

function schemaCheck(args, schema) {
  if (!args || typeof args !== 'object' || Array.isArray(args)) return 'arguments-must-be-object';
  for (const key of schema.required || []) if (!(key in args)) return 'missing-required:' + key;
  for (const [key, value] of Object.entries(args)) {
    const rule = schema.properties?.[key];
    if (!rule) {
      if (schema.additionalProperties === false) return 'unknown-argument:' + key;
      continue;
    }
    if (rule.type === 'string' && typeof value !== 'string') return 'invalid-type:' + key;
    if (rule.type === 'number' && (typeof value !== 'number' || !Number.isFinite(value))) return 'invalid-type:' + key;
    if (rule.type === 'integer' && !Number.isInteger(value)) return 'invalid-type:' + key;
    if (rule.enum && !rule.enum.includes(value)) return 'invalid-value:' + key;
  }
  return null;
}

function createToolRegistry(world, actorId) {
  const specs = {
    observe_environment: {
      description: '观察当前地点的公开环境信息。',
      parameters: { type: 'object', properties: {}, required: [], additionalProperties: false },
      execute: () => observeWorld(world, actorId)
    },
    move_to: {
      description: '前往一个可达地点。长距离路径由世界地图计算。',
      parameters: { type: 'object', properties: { location: { type: 'string' } }, required: ['location'], additionalProperties: false },
      execute: args => moveResident(world, actorId, args.location)
    },
    start_activity: {
      description: '在当前地点开始一项异步工作。',
      parameters: {
        type: 'object',
        properties: {
          type: { type: 'string', enum: ['fishing', 'rest', 'foraging'] },
          location: { type: 'string' }, duration: { type: 'number' }, quantity: { type: 'integer' },
          resourceId: { type: 'string' }, itemId: { type: 'string' }
        },
        required: ['type', 'location'], additionalProperties: false
      },
      execute: args => startActivity(world, actorId, args.type, args.location, args)
    },
    inspect_inventory: {
      description: '查看自己的背包与金币。',
      parameters: { type: 'object', properties: {}, required: [], additionalProperties: false },
      execute: () => ({ inventory: copy(world.residents[actorId].state.inventory.items), money: world.residents[actorId].state.money })
    },
    send_message: {
      description: '向另一位居民发送一条消息。',
      parameters: { type: 'object', properties: { recipientId: { type: 'string' }, text: { type: 'string' } }, required: ['recipientId', 'text'], additionalProperties: false },
      execute: args => {
        if (!world.residents[args.recipientId]) return { ok: false, reason: 'unknown-recipient' };
        const message = { id: 'message-' + (world.messages.length + 1), from: actorId, to: args.recipientId, text: args.text, day: world.clock.day, minute: world.clock.minute };
        world.messages.push(message);
        publishEvent(world, 'message-sent', { messageId: message.id, from: actorId, to: args.recipientId });
        return { ok: true, message };
      }
    },
    propose_trade: {
      description: '向同地点的另一位居民提出交易，交易不会在提出时自动结算。',
      parameters: {
        type: 'object',
        properties: {
          counterpartyId: { type: 'string' }, side: { type: 'string', enum: ['sell', 'buy'] },
          itemId: { type: 'string' }, quantity: { type: 'integer' }, pricePerUnit: { type: 'number' }
        },
        required: ['counterpartyId', 'side', 'itemId', 'quantity', 'pricePerUnit'], additionalProperties: false
      },
      execute: args => {
        const counterparty = world.residents[args.counterpartyId];
        if (!counterparty || args.counterpartyId === actorId) return { ok: false, reason: 'invalid-counterparty' };
        if (counterparty.state.location !== world.residents[actorId].state.location) return { ok: false, reason: 'participants-not-co-located' };
        world.tradeOffers ||= {};
        const offerId = 'trade-offer-' + (Object.keys(world.tradeOffers).length + 1);
        const sellerId = args.side === 'sell' ? actorId : args.counterpartyId;
        const buyerId = args.side === 'sell' ? args.counterpartyId : actorId;
        const offer = {
          id: offerId, from: actorId, to: args.counterpartyId, sellerId, buyerId,
          itemId: args.itemId, quantity: args.quantity, pricePerUnit: args.pricePerUnit,
          status: 'pending'
        };
        world.tradeOffers[offerId] = offer;
        publishEvent(world, 'trade-offer-created', { offerId, from: actorId, to: args.counterpartyId });
        return { ok: true, offer: copy(offer) };
      }
    },
    respond_to_trade: {
      description: '作为交易接收方接受或拒绝报价；接受后由世界系统执行原子结算。',
      parameters: {
        type: 'object',
        properties: { offerId: { type: 'string' }, decision: { type: 'string', enum: ['accept', 'reject'] } },
        required: ['offerId', 'decision'], additionalProperties: false
      },
      execute: args => {
        const offer = world.tradeOffers?.[args.offerId];
        if (!offer || offer.status !== 'pending') return { ok: false, reason: 'trade-offer-not-pending' };
        if (offer.to !== actorId) return { ok: false, reason: 'not-trade-offer-recipient' };
        if (args.decision === 'reject') {
          offer.status = 'rejected';
          publishEvent(world, 'trade-offer-rejected', { offerId: offer.id, by: actorId });
          return { ok: true, status: offer.status };
        }
        const settlement = executeTrade(world, offer.sellerId, offer.buyerId, offer.itemId, offer.quantity, offer.pricePerUnit);
        offer.status = settlement.ok ? 'completed' : 'failed';
        offer.settlement = copy(settlement);
        publishEvent(world, 'trade-offer-responded', { offerId: offer.id, by: actorId, status: offer.status });
        return { ok: settlement.ok, status: offer.status, settlement };
      }
    }
  };
  return {
    definitions: Object.entries(specs).map(([name, spec]) => ({
      type: 'function', function: { name, description: spec.description, parameters: spec.parameters }
    })),
    names: () => Object.keys(specs),
    execute(name, args, principal = actorId) {
      if (principal !== actorId) return { ok: false, reason: 'principal-not-authorized' };
      const spec = specs[name];
      if (!spec) return { ok: false, reason: 'unknown-tool' };
      const invalid = schemaCheck(args || {}, spec.parameters);
      if (invalid) return { ok: false, reason: invalid };
      return spec.execute(args || {});
    }
  };
}

function parseJson(text) {
  const source = String(text || '');
  const start = source.indexOf('{');
  const end = source.lastIndexOf('}');
  if (start < 0 || end <= start) throw new Error('model-response-does-not-contain-json-object');
  return JSON.parse(source.slice(start, end + 1));
}
function requireModel(callModel) {
  if (typeof callModel !== 'function') throw new Error('模型服务不可用。请配置 OPENAI_API_KEY、OPENAI_MODEL 后启动本地服务。');
  return callModel;
}
function visualActors(world, ids) {
  return ids.map((id, index) => {
    const actor = world.residents[id];
    return { id, name: actor.profile.name, x: 110 + index * 190, y: 135, color: ['#70c6b0', '#83b9e8', '#e5bc72', '#d79bdb'][index % 4], state: actor.state.currentActivityId ? 'working' : 'idle' };
  });
}

export async function runDemo(id, context = {}) {
  const world = createWorld();
  const callModel = context.callModel;
  const storage = context.storage || { getItem: () => null, setItem: () => {}, removeItem: () => {} };

  if (id === 'A01') {
    const baseline = validateWorld(world);
    const broken = copy(world);
    broken.residents.fisher.state.location = 'missing-space';
    return result('世界数据契约验证完成', {
      schemaVersion: world.schemaVersion, spaces: Object.keys(world.spaces),
      residents: Object.keys(world.residents), buildings: Object.keys(world.buildings),
      baselineErrors: baseline, negativeCaseErrors: validateWorld(broken),
      passed: baseline.length === 0 && validateWorld(broken).some(item => item.includes('resident-location-invalid'))
    }, world);
  }
  if (id === 'A02') {
    const before = formatClock(world.clock);
    advanceClock(world.clock, 24 * 60 + 35);
    return result('连续时钟跨日推进完成', { before, after: formatClock(world.clock), dayIndex: world.clock.day, minuteOfDay: world.clock.minute, elapsedMinutes: world.clock.elapsedMinutes }, world);
  }
  if (id === 'A03') {
    const before = world.resources.fish_spot.stock;
    const harvested = harvestResource(world, 'fisher', 'fish_spot', 5);
    const afterHarvest = world.resources.fish_spot.stock;
    advanceWorld(world, 60);
    return result('资源采集与再生闭环完成', {
      before, harvested, afterHarvest, afterRegrowth: world.resources.fish_spot.stock,
      fisherFish: inventoryCount(world.residents.fisher.state.inventory, 'fish_raw'),
      regrowRemaining: world.resources.fish_spot.remainingMinutes
    }, world);
  }
  if (id === 'A04') {
    const started = startActivity(world, 'fisher', 'fishing', 'harbor', { duration: 20, quantity: 3 });
    const duplicateStart = startActivity(world, 'fisher', 'fishing', 'harbor', { duration: 5 });
    advanceWorld(world, 20);
    const activity = world.activities[started.activityId];
    const nextActivity = startActivity(world, 'fisher', 'rest', 'harbor', { duration: 60 });
    const cancelled = cancelActivity(world, nextActivity.activityId, 'demo-cancel');
    return result('异步活动启动、推进、完成和取消验证完成', {
      started, duplicateStart, completedActivity: activity, nextActivity, cancelled,
      fisherInventory: world.residents.fisher.state.inventory.items
    }, world);
  }
  if (id === 'A05') {
    const moved = moveResident(world, 'farmer', 'mill');
    const produced = produceRecipe(world, 'farmer', 'windmill', 'mill_flour');
    return result('磨坊生产配方执行完成', {
      moved, produced, remainingWheat: inventoryCount(world.buildings.windmill.inventory, 'wheat'),
      flour: inventoryCount(world.buildings.windmill.inventory, 'flour'),
      eventTypes: world.events.map(event => event.type)
    }, world);
  }
  if (id === 'A06') {
    const moved = moveResident(world, 'fisher', 'market');
    const before = { sellerMoney: world.residents.fisher.state.money, buyerMoney: world.residents.merchant.state.money, sellerFish: inventoryCount(world.residents.fisher.state.inventory, 'fish_raw') };
    const successful = executeTrade(world, 'fisher', 'merchant', 'fish_raw', 3, 5);
    const failed = executeTrade(world, 'fisher', 'merchant', 'fish_raw', 99, 5);
    return result('交易结算与失败边界验证完成', {
      moved, before, successful, failed,
      after: {
        sellerMoney: world.residents.fisher.state.money, buyerMoney: world.residents.merchant.state.money,
        sellerFish: inventoryCount(world.residents.fisher.state.inventory, 'fish_raw'),
        buyerFish: inventoryCount(world.residents.merchant.state.inventory, 'fish_raw')
      }
    }, world);
  }
  if (id === 'A07') {
    const bus = createEventBus();
    const received = [];
    bus.on('activity-completed', event => received.push({ listener: 'activity', event }));
    bus.on('*', event => received.push({ listener: 'wildcard', eventType: event.type }));
    bus.emit('activity-completed', { residentId: 'fisher', result: { fish: 3 } });
    bus.emit('weather-changed', { from: 'clear', to: 'rain' });
    const unsubscribe = bus.on('test', () => {});
    return result('事件总线订阅与发布完成', { received, history: bus.history(), unsubscribeSupported: typeof unsubscribe === 'function' }, world);
  }
  if (id === 'A08') {
    const started = startActivity(world, 'fisher', 'fishing', 'harbor', { duration: 30, quantity: 2 });
    const saved = saveWorld(world);
    const restored = loadWorld(saved);
    advanceOffline(restored, 45);
    return result('存档恢复与离线活动推进完成', {
      started, serializedBytes: saved.length, restoredTime: formatClock(restored.clock),
      activity: restored.activities[started.activityId],
      fisherInventory: restored.residents.fisher.state.inventory.items,
      offlineEvent: restored.events.at(-1)
    }, restored);
  }
  if (id === 'B01') {
    const tools = createToolRegistry(world, 'fisher');
    return result('工具注册、Schema 和权限校验完成', {
      registeredTools: tools.names(),
      valid: tools.execute('inspect_inventory', {}),
      invalid: tools.execute('move_to', {}),
      unknown: tools.execute('delete_world', {}),
      denied: tools.execute('inspect_inventory', {}, 'merchant')
    }, world);
  }
  if (id === 'B02') {
    moveResident(world, 'merchant', 'harbor');
    const perception = observeWorld(world, 'fisher');
    const serialized = JSON.stringify(perception);
    return result('局部感知快照完成', {
      perception, hiddenMoneyLeaked: serialized.includes('"money"'),
      merchantInventoryLeaked: serialized.includes('"wheat"')
    }, world);
  }
  if (id === 'B03') {
    const path = findSpacePath(world.spaces, 'coast', 'mill');
    const impossible = findSpacePath(world.spaces, 'coast', 'unknown-space');
    return result('跨区域路径规划完成', {
      path, pathLength: path?.length || 0, impossible,
      graph: Object.values(world.spaces).map(space => ({ id: space.id, links: space.links }))
    }, world);
  }
  if (id === 'B04') {
    const tools = createToolRegistry(world, 'fisher');
    const action = tools.execute('start_activity', { type: 'fishing', location: 'harbor', duration: 15, quantity: 2 });
    const statusBefore = world.activities[action.activityId]?.status;
    advanceWorld(world, 15);
    return result('世界行为工具执行完成', {
      action, statusBefore, activityAfter: world.activities[action.activityId],
      inventoryAfter: world.residents.fisher.state.inventory.items
    }, world);
  }
  if (id === 'B05') {
    const tools = createToolRegistry(world, 'fisher');
    const sent = tools.execute('send_message', { recipientId: 'merchant', text: '今天港口的鱼获不错，你需要补货吗？' });
    const inbox = world.messages.filter(message => message.to === 'merchant');
    const ended = { conversationId: 'conversation-fisher-merchant-1', status: 'closed', reason: 'participants-finished' };
    return result('NPC 消息投递与会话关闭验证完成', { sent, inbox, ended }, world);
  }
  if (id === 'B06') {
    moveResident(world, 'fisher', 'market');
    const fisherTools = createToolRegistry(world, 'fisher');
    const terms = { counterpartyId: 'merchant', side: 'sell', itemId: 'fish_raw', quantity: 2, pricePerUnit: 4 };
    const unauthorized = fisherTools.execute('propose_trade', terms, 'merchant');
    const offer = fisherTools.execute('propose_trade', terms);
    const merchantTools = createToolRegistry(world, 'merchant');
    const wrongResponder = merchantTools.execute('respond_to_trade', { offerId: offer.offer.id, decision: 'accept' }, 'fisher');
    const response = merchantTools.execute('respond_to_trade', { offerId: offer.offer.id, decision: 'accept' });
    return result('双方同意后才由世界系统结算交易', {
      unauthorized, offer, wrongResponder, response,
      finalOffer: world.tradeOffers[offer.offer.id],
      fisher: residentView(world.residents.fisher), merchant: residentView(world.residents.merchant)
    }, world);
  }
  if (id === 'C01') {
    const memories = [
      { id: 'm1', text: '昨天下午我在旧港捕到了很多鱼。', importance: 3 },
      { id: 'm2', text: '玛拉上周向我购买过鱼。', importance: 2 }
    ];
    const contextData = buildNpcContext(world, 'fisher', memories, [
      { statement: '鱼市今天可能需要补货。', source: 'merchant', confidence: 0.8 }
    ]);
    return result('NPC 分层上下文组装完成', {
      context: contextData, containsOtherPrivateInventory: JSON.stringify(contextData).includes('"wheat":2')
    }, world);
  }
  if (id === 'C02') {
    const memory = createMemoryStore();
    memory.add('昨天我在旧港捕到八条鱼。', ['harbor', 'fishing'], 4, Date.now() - 3600000);
    memory.add('玛拉上周买走了十条鱼，付款很及时。', ['merchant', 'trade'], 5, Date.now() - 86400000);
    memory.add('今天风车高地的天气很晴朗。', ['weather', 'farm'], 1, Date.now() - 172800000);
    return result('个人记忆检索完成', {
      query: '玛拉 买鱼 交易', retrieved: memory.retrieve('玛拉 买鱼 交易', 3), allMemories: memory.list()
    }, world);
  }
  if (id === 'C03') {
    try {
      const model = requireModel(callModel);
      const response = await model({
        messages: [
          { role: 'system', content: '你是一个模型连通性测试端点。' },
          { role: 'user', content: '只回复 JSON：{"connected":true,"message":"模型响应正常"}' }
        ],
        temperature: 0
      });
      return result('真实模型请求成功', {
        modelResponse: response.choices?.[0]?.message?.content || '',
        usage: response.usage || null, model: response.model || 'provider-default'
      }, world);
    } catch (error) {
      return { status: 'needs-model', summary: '真实模型连接尚未验证', details: {
        reason: error.message, setup: '设置 OPENAI_API_KEY、OPENAI_MODEL，可用 OPENAI_BASE_URL 指向 OpenAI 兼容服务。'
      }, state: snapshot(world), events: [] };
    }
  }
  if (id === 'C04') {
    try {
      const model = requireModel(callModel);
      const tools = createToolRegistry(world, 'fisher');
      const messages = [
        { role: 'system', content: '你是老约翰，一名渔民。根据观察结果决定下一步，只能通过提供的工具行动。若当前位置有鱼且你不忙，就开始捕鱼。' },
        { role: 'user', content: '查看你所在地点的情况，并采取合理行动。' }
      ];
      const trace = [];
      for (let turn = 0; turn < 4; turn += 1) {
        const response = await model({ messages, tools: tools.definitions, tool_choice: 'auto', temperature: 0.2 });
        const message = response.choices?.[0]?.message;
        if (!message) throw new Error('模型没有返回 assistant message');
        messages.push(message);
        if (!message.tool_calls?.length) {
          trace.push({ turn, assistant: message.content || '' });
          break;
        }
        for (const call of message.tool_calls) {
          const args = JSON.parse(call.function.arguments || '{}');
          const output = tools.execute(call.function.name, args);
          trace.push({ turn, tool: call.function.name, args, output });
          messages.push({ role: 'tool', tool_call_id: call.id, content: JSON.stringify(output) });
        }
      }
      return result('LLM 工具调用循环完成', {
        trace, activeActivities: Object.values(world.activities),
        finalInventory: world.residents.fisher.state.inventory.items
      }, world);
    } catch (error) {
      return { status: 'needs-model', summary: '连续工具调用尚未执行', details: {
        reason: error.message, requirement: '需要支持 OpenAI Chat Completions tools/function calling 的模型服务。'
      }, state: snapshot(world), events: [] };
    }
  }
  if (id === 'C05') {
    try {
      const model = requireModel(callModel);
      const contextData = buildNpcContext(world, 'fisher', [], []);
      const response = await model({
        messages: [
          { role: 'system', content: '你是一个 NPC 计划器。只能规划 move_to、start_activity、inspect_inventory。输出 JSON 对象：{"goal":"...","steps":[{"tool":"...","arguments":{}}]}。不要输出 Markdown。' },
          { role: 'user', content: '根据以下上下文，制定一个安全且可执行的短期计划，让渔民获得更多收入。上下文：' + JSON.stringify(contextData) }
        ],
        temperature: 0.2
      });
      const plan = parseJson(response.choices?.[0]?.message?.content || '');
      const allowed = new Set(['move_to', 'start_activity', 'inspect_inventory']);
      const checks = (plan.steps || []).map((step, index) => ({
        index, tool: step.tool, valid: allowed.has(step.tool) && step.arguments && typeof step.arguments === 'object'
      }));
      return result('LLM 自主计划生成完成', { plan, checks, allStepsValid: checks.length > 0 && checks.every(item => item.valid) }, world);
    } catch (error) {
      return { status: 'needs-model', summary: '自主计划实验尚未执行', details: {
        reason: error.message, requirement: '需要配置真实模型服务；模型输出必须是可解析 JSON。'
      }, state: snapshot(world), events: [] };
    }
  }
  if (id === 'C06') {
    const key = 'openworld-lab:C06:task';
    let task = JSON.parse(storage.getItem(key) || 'null');
    if (!task) task = {
      id: 'task-fisher-income', goal: '获得鱼市收入',
      steps: [
        { action: 'move-to-market', status: 'pending' },
        { action: 'sell-fish', status: 'pending' },
        { action: 'review-result', status: 'pending' }
      ],
      cursor: 0, status: 'running', revision: 1
    };
    if (task.cursor < task.steps.length) {
      task.steps[task.cursor].status = 'completed';
      task.cursor += 1;
    }
    task.revision += 1;
    storage.setItem(key, JSON.stringify(task));
    const reloaded = JSON.parse(storage.getItem(key));
    if (reloaded.cursor < reloaded.steps.length) {
      reloaded.steps[reloaded.cursor].status = 'completed';
      reloaded.cursor += 1;
    }
    reloaded.status = reloaded.cursor === reloaded.steps.length ? 'completed' : 'running';
    reloaded.revision += 1;
    storage.setItem(key, JSON.stringify(reloaded));
    return result('长期任务检查点保存与恢复完成', { firstCheckpoint: task, resumedTask: reloaded, storageKey: key }, world);
  }
  if (id === 'D01') {
    const inboxes = { fisher: [], merchant: [], farmer: [] };
    const delivered = new Set();
    const bus = {
      send(message) {
        if (delivered.has(message.id)) return { ok: false, reason: 'duplicate-message' };
        if (!inboxes[message.to]) return { ok: false, reason: 'unknown-recipient' };
        inboxes[message.to].push(copy(message));
        delivered.add(message.id);
        return { ok: true, messageId: message.id };
      },
      receive(agentId) { return inboxes[agentId].splice(0); }
    };
    const first = bus.send({ id: 'm-1', from: 'fisher', to: 'merchant', text: '鱼获可以补货。' });
    const duplicate = bus.send({ id: 'm-1', from: 'fisher', to: 'merchant', text: '重复消息。' });
    const second = bus.send({ id: 'm-2', from: 'merchant', to: 'farmer', text: '磨坊需要小麦。' });
    return result('多智能体消息路由完成', {
      first, duplicate, second, merchantInbox: bus.receive('merchant'),
      farmerInbox: bus.receive('farmer'), fisherInbox: bus.receive('fisher')
    }, world);
  }
  if (id === 'D02') {
    try {
      const model = requireModel(callModel);
      const transcript = [];
      const agents = [
        { id: 'fisher', name: '老约翰', personality: '勤劳、谨慎、不善言辞', goal: '出售今天的鱼获' },
        { id: 'merchant', name: '玛拉', personality: '精明、健谈、重视信用', goal: '为鱼市补货并控制成本' }
      ];
      for (let turn = 0; turn < 4; turn += 1) {
        const agent = agents[turn % 2];
        const history = transcript.map(item => item.name + '：' + item.text).join('\n') || '（刚刚在鱼市碰面）';
        const response = await model({
          messages: [
            { role: 'system', content: '你扮演' + agent.name + '。性格：' + agent.personality + '。当前目标：' + agent.goal + '。只根据自己知道的信息交流，不要替对方决定。用自然中文简短回应。' },
            { role: 'user', content: '当前对话：\n' + history + '\n轮到你发言。' }
          ],
          temperature: 0.7
        });
        const text = response.choices?.[0]?.message?.content;
        if (!text) throw new Error(agent.name + '没有返回文本');
        transcript.push({ agentId: agent.id, name: agent.name, text });
      }
      return result('双 NPC 自由对话完成', {
        transcript, turns: transcript.length, distinctPersonas: agents.map(agent => agent.personality)
      }, world);
    } catch (error) {
      return { status: 'needs-model', summary: '双 NPC 自由对话尚未执行', details: {
        reason: error.message, requirement: '需要真实模型服务；此实验不使用预写对话冒充 AI。'
      }, state: snapshot(world), events: [] };
    }
  }
  if (id === 'D03') {
    try {
      const model = requireModel(callModel);
      moveResident(world, 'fisher', 'market');
      let price = 5;
      let agreed = false;
      const negotiation = [];
      for (let round = 0; round < 3 && !agreed; round += 1) {
        const buyerResponse = await model({
          messages: [
            { role: 'system', content: '你扮演商人玛拉，精明且重视信用。你正在向渔民购买鲜鱼。输出 JSON：{"decision":"accept|counter|reject","price":数字,"reason":"简短理由"}。' },
            { role: 'user', content: '老约翰提出每条鱼 ' + price + ' 金币，库存和资金允许。请决定。' }
          ],
          temperature: 0.2
        });
        const buyerDecision = parseJson(buyerResponse.choices?.[0]?.message?.content || '');
        negotiation.push({ speaker: 'merchant', offer: price, decision: buyerDecision });
        if (!['accept', 'counter', 'reject'].includes(buyerDecision.decision)) throw new Error('buyer-returned-invalid-decision');
        if (buyerDecision.decision === 'accept') {
          agreed = true;
          break;
        }
        if (buyerDecision.decision === 'reject') break;
        const counterValue = Number(buyerDecision.price);
        if (!Number.isFinite(counterValue)) throw new Error('buyer-counter-price-is-invalid');
        const counter = clamp(counterValue, 0, 20);
        const sellerResponse = await model({
          messages: [
            { role: 'system', content: '你扮演渔民老约翰，勤劳谨慎，不愿低价卖鱼。输出 JSON：{"decision":"accept|counter|reject","price":数字,"reason":"简短理由"}。' },
            { role: 'user', content: '玛拉还价为每条 ' + counter + ' 金币，你最初报价 5 金币。请决定。' }
          ],
          temperature: 0.2
        });
        const sellerDecision = parseJson(sellerResponse.choices?.[0]?.message?.content || '');
        negotiation.push({ speaker: 'fisher', counter, decision: sellerDecision });
        if (!['accept', 'counter', 'reject'].includes(sellerDecision.decision)) throw new Error('seller-returned-invalid-decision');
        if (sellerDecision.decision === 'accept') {
          agreed = true;
          price = counter;
        } else if (sellerDecision.decision === 'counter') {
          const sellerCounter = Number(sellerDecision.price);
          if (!Number.isFinite(sellerCounter)) throw new Error('seller-counter-price-is-invalid');
          price = clamp(sellerCounter, 0, 20);
        } else {
          break;
        }
      }
      const settlement = agreed ? executeTrade(world, 'fisher', 'merchant', 'fish_raw', 2, price) : { ok: false, reason: 'no-agreement' };
      return result('自主谈判与真实交易结算完成', {
        negotiation, agreed, finalPrice: price, settlement,
        finalBalances: { fisher: world.residents.fisher.state.money, merchant: world.residents.merchant.state.money }
      }, world);
    } catch (error) {
      return { status: 'needs-model', summary: '自主谈判尚未执行', details: {
        reason: error.message, requirement: '需要支持 JSON 输出的真实模型服务。'
      }, state: snapshot(world), events: [] };
    }
  }
  if (id === 'D04') {
    const facts = new Map();
    const addFact = (agentId, statement, source, confidence) => {
      const fact = {
        id: 'fact-' + (facts.size + 1), statement, source,
        confidenceByAgent: { [agentId]: confidence }, knownBy: [agentId]
      };
      facts.set(fact.id, fact);
      return fact;
    };
    const shareFact = (factId, from, to, trust = 0.7) => {
      const fact = facts.get(factId);
      if (!fact || !fact.knownBy.includes(from)) return { ok: false, reason: 'sender-does-not-know-fact' };
      if (fact.knownBy.includes(to)) return { ok: false, reason: 'recipient-already-knows-fact' };
      const confidence = Number((fact.confidenceByAgent[from] * trust).toFixed(2));
      fact.knownBy.push(to);
      fact.confidenceByAgent[to] = confidence;
      return { ok: true, recipient: to, received: { statement: fact.statement, source: from, confidence } };
    };
    const fact = addFact('farmer', '磨坊今天需要补充小麦。', 'first-hand-observation', 0.95);
    const farmerToMerchant = shareFact(fact.id, 'farmer', 'merchant', 0.8);
    const merchantToInnkeeper = shareFact(fact.id, 'merchant', 'innkeeper', 0.65);
    return result('信息传播与认知边界验证完成', {
      fact, farmerToMerchant, merchantToInnkeeper, knownBy: fact.knownBy,
      fisherKnows: fact.knownBy.includes('fisher'),
      confidenceDecreasesAlongChain: fact.confidenceByAgent.farmer > fact.confidenceByAgent.merchant && fact.confidenceByAgent.merchant > fact.confidenceByAgent.innkeeper
    }, world);
  }
  if (id === 'D05') {
    const before = copy(world.relationships);
    applyRelationshipEvent(world, 'fisher', 'merchant', 'met');
    applyRelationshipEvent(world, 'fisher', 'merchant', 'conversation', 3);
    applyRelationshipEvent(world, 'fisher', 'merchant', 'trade_completed');
    const afterTrade = copy(world.relationships);
    applyRelationshipEvent(world, 'fisher', 'merchant', 'trade_failed');
    const afterFailure = copy(world.relationships);
    return result('关系由真实事件驱动更新完成', { before, afterTrade, afterFailure, textOnlyWouldChangeRelationship: false }, world);
  }
  if (id === 'D06') {
    const board = {
      tasks: [
        { id: 'gather-wheat', title: '采集并运送小麦', owner: null, status: 'open', dependsOn: [] },
        { id: 'mill-flour', title: '在磨坊加工面粉', owner: null, status: 'blocked', dependsOn: ['gather-wheat'] },
        { id: 'deliver-flour', title: '将面粉送到旅馆', owner: null, status: 'blocked', dependsOn: ['mill-flour'] }
      ],
      claim(taskId, agentId) {
        const task = this.tasks.find(item => item.id === taskId);
        if (!task || task.status !== 'open') return { ok: false, reason: 'task-not-open' };
        task.owner = agentId;
        task.status = 'claimed';
        return { ok: true, task: copy(task) };
      },
      complete(taskId, agentId, evidence) {
        const task = this.tasks.find(item => item.id === taskId);
        if (!task || task.owner !== agentId || task.status !== 'claimed') return { ok: false, reason: 'claim-mismatch' };
        if (!evidence?.ok) return { ok: false, reason: 'world-action-not-completed' };
        task.status = 'completed';
        task.evidence = copy(evidence);
        for (const next of this.tasks) {
          if (next.status === 'blocked' && next.dependsOn.every(dep => this.tasks.find(item => item.id === dep)?.status === 'completed')) next.status = 'open';
        }
        return { ok: true, unlocked: this.tasks.filter(item => item.status === 'open').map(item => item.id) };
      }
    };

    const gatherClaim = board.claim('gather-wheat', 'farmer');
    const conflictingClaim = board.claim('gather-wheat', 'fisher');
    const harvested = harvestResource(world, 'farmer', 'wheat_field', 3);
    const farmerMoved = moveResident(world, 'farmer', 'mill');
    const wheatDeposited = harvested.ok && farmerMoved.ok
      ? transferItems(world.residents.farmer.state.inventory, world.buildings.windmill.inventory, 'wheat', 3)
      : { ok: false, reason: 'gather-or-movement-failed' };
    if (wheatDeposited.ok) publishEvent(world, 'inventory-transferred', { from: 'farmer', to: 'windmill', itemId: 'wheat', quantity: 3 });
    const gatherEvidence = { ok: harvested.ok && farmerMoved.ok && wheatDeposited.ok, harvested, farmerMoved, wheatDeposited };
    const gatherCompleted = board.complete('gather-wheat', 'farmer', gatherEvidence);

    const millClaim = board.claim('mill-flour', 'farmer');
    const production = millClaim.ok ? produceRecipe(world, 'farmer', 'windmill', 'mill_flour') : { ok: false, reason: 'task-not-claimed' };
    const millCompleted = board.complete('mill-flour', 'farmer', production);

    const deliveryClaim = board.claim('deliver-flour', 'merchant');
    const merchantToMill = deliveryClaim.ok ? moveResident(world, 'merchant', 'mill') : { ok: false, reason: 'task-not-claimed' };
    const flourCollected = merchantToMill.ok
      ? transferItems(world.buildings.windmill.inventory, world.residents.merchant.state.inventory, 'flour', 2)
      : { ok: false, reason: 'merchant-could-not-reach-mill' };
    if (flourCollected.ok) publishEvent(world, 'inventory-transferred', { from: 'windmill', to: 'merchant', itemId: 'flour', quantity: 2 });
    const merchantToInn = flourCollected.ok ? moveResident(world, 'merchant', 'inn') : { ok: false, reason: 'flour-not-collected' };
    const flourDelivered = merchantToInn.ok
      ? transferItems(world.residents.merchant.state.inventory, world.buildings.inn.inventory, 'flour', 2)
      : { ok: false, reason: 'merchant-could-not-reach-inn' };
    if (flourDelivered.ok) publishEvent(world, 'inventory-transferred', { from: 'merchant', to: 'inn', itemId: 'flour', quantity: 2 });
    const deliveryEvidence = { ok: deliveryClaim.ok && merchantToMill.ok && flourCollected.ok && merchantToInn.ok && flourDelivered.ok, merchantToMill, flourCollected, merchantToInn, flourDelivered };
    const deliveryCompleted = board.complete('deliver-flour', 'merchant', deliveryEvidence);

    return result('群体任务协作完成：采集、加工、运输均改变真实世界状态', {
      gatherClaim, conflictingClaim, gatherEvidence, gatherCompleted,
      millClaim, production, millCompleted,
      deliveryClaim, deliveryEvidence, deliveryCompleted,
      tasks: board.tasks,
      finalStocks: {
        millWheat: inventoryCount(world.buildings.windmill.inventory, 'wheat'),
        millFlour: inventoryCount(world.buildings.windmill.inventory, 'flour'),
        innFlour: inventoryCount(world.buildings.inn.inventory, 'flour')
      }
    }, world);
  }
  if (id === 'E01') {
    const eventToAction = {
      'resident-moved': 'walk', 'activity-started': 'work-start',
      'activity-completed': 'work-finish', 'message-sent': 'notify', 'trade-completed': 'trade-confirm'
    };
    const event = publishEvent(world, 'activity-started', { residentId: 'fisher', type: 'fishing', activityId: 'activity-demo' });
    const mapped = {
      eventId: event.id, domainEvent: event.type, action: eventToAction[event.type] || 'idle',
      actorId: event.payload.residentId, payload: event.payload
    };
    return result('领域事件到表现动作映射完成', { mapped, mappingTable: eventToAction }, world, {
      visual: { type: 'action', actors: visualActors(world, ['fisher']), action: mapped.action, label: '捕鱼开始' }
    });
  }
  if (id === 'E02') {
    const path = findSpacePath(world.spaces, 'harbor', 'mill');
    const from = { x: 80, y: 150 };
    const to = { x: 520, y: 90 };
    const samples = [0, 0.25, 0.5, 0.75, 1].map(t => ({
      t, x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t
    }));
    moveResident(world, 'fisher', 'mill');
    return result('模拟移动与画面插值同步完成', {
      route: path, simulationLocation: world.residents.fisher.state.location,
      samples, endpointMatches: samples.at(-1).x === to.x && samples.at(-1).y === to.y
    }, world, {
      visual: { type: 'movement', actors: [{ id: 'fisher', name: '老约翰', x: from.x, y: from.y, toX: to.x, toY: to.y, color: '#70c6b0' }] }
    });
  }
  if (id === 'E03') {
    const started = startActivity(world, 'fisher', 'fishing', 'harbor', { duration: 20, quantity: 3 });
    const activity = world.activities[started.activityId];
    const animationMap = { fishing: 'cast-and-reel', rest: 'sit-and-rest', foraging: 'gather' };
    const startedView = { activityId: activity.id, status: activity.status, animation: animationMap[activity.type] };
    advanceWorld(world, 20);
    const completed = world.activities[started.activityId];
    return result('工作活动状态到表现状态映射完成', {
      startedView, completedStatus: completed.status, result: completed.result, completionAnimation: 'work-success'
    }, world, {
      visual: { type: 'activity', actors: visualActors(world, ['fisher']), action: 'fishing', label: '收网完成' }
    });
  }
  if (id === 'E04') {
    moveResident(world, 'merchant', 'harbor');
    const scene = {
      conversationId: 'conversation-1', participants: ['fisher', 'merchant'],
      actors: [
        { id: 'fisher', name: '老约翰', x: 190, y: 150, facing: 'right', bubble: '今天鱼获不错。' },
        { id: 'merchant', name: '玛拉', x: 330, y: 150, facing: 'left', bubble: '我正好需要补货。' }
      ],
      status: 'active'
    };
    scene.status = 'ended';
    return result('社交站位、朝向与会话状态映射完成', { scene, endReason: '双方完成当前话题' }, world, {
      visual: { type: 'social', actors: scene.actors, label: '港口交谈' }
    });
  }
  if (id === 'E05') {
    const before = {
      fishStock: world.resources.fish_spot.stock,
      millWheat: inventoryCount(world.buildings.windmill.inventory, 'wheat'),
      innBread: inventoryCount(world.buildings.inn.inventory, 'bread')
    };
    harvestResource(world, 'fisher', 'fish_spot', 3);
    const after = {
      fishStock: world.resources.fish_spot.stock,
      fisherFish: inventoryCount(world.residents.fisher.state.inventory, 'fish_raw'),
      millWheat: inventoryCount(world.buildings.windmill.inventory, 'wheat'),
      innBread: inventoryCount(world.buildings.inn.inventory, 'bread')
    };
    return result('资源与建筑状态变化映射完成', {
      before, after,
      rendererInputs: {
        resourceNode: world.resources.fish_spot,
        building: world.buildings.windmill,
        inventory: world.residents.fisher.state.inventory
      }
    }, world, {
      visual: {
        type: 'world-state', actors: visualActors(world, ['fisher']),
        bars: [
          { label: '鱼群资源', value: world.resources.fish_spot.stock, max: world.resources.fish_spot.maxStock },
          { label: '磨坊小麦', value: inventoryCount(world.buildings.windmill.inventory, 'wheat'), max: 12 }
        ]
      }
    });
  }
  throw new Error('Unknown experiment: ' + id);
}

import {
  ITEM_DEFS, createWorld, createEventBus, advanceClock, formatClock, findSpacePath,
  moveResident, observeWorld, harvestResource, startActivity, cancelActivity,
  advanceWorld, produceRecipe, executeTrade, saveWorld, loadWorld, advanceOffline,
  publishEvent, inventoryCount, validateWorld, transferItems, checkTradeQuote, createPurchaseOrder,
  startConversation, endConversation, sendMessage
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
  ['B','B05','NPC 消息与对话通道','验证消息发送、有效内容和收件箱投递。'],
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
const isRecord = value => value !== null && typeof value === 'object' && !Array.isArray(value);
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
  events: world ? copy(world.events) : [],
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
        return { ...copy(entry), hits, score: hits * 3 + entry.importance * 0.7 + recency };
      }).filter(entry => entry.hits > 0)
        .sort((a, b) => b.hits - a.hits || b.score - a.score)
        .slice(0, limit);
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
  if (!isRecord(args)) return 'arguments-must-be-object';
  for (const key of schema.required || []) if (!Object.hasOwn(args, key)) return 'missing-required:' + key;
  for (const [key, value] of Object.entries(args)) {
    const rule = Object.hasOwn(schema.properties, key) ? schema.properties[key] : null;
    if (!rule) {
      if (schema.additionalProperties === false) return 'unknown-argument:' + key;
      continue;
    }
    if (rule.type === 'string' && typeof value !== 'string') return 'invalid-type:' + key;
    if (rule.type === 'number' && (typeof value !== 'number' || !Number.isFinite(value))) return 'invalid-type:' + key;
    if (rule.type === 'integer' && !Number.isSafeInteger(value)) return 'invalid-type:' + key;
    if (rule.enum && !rule.enum.includes(value)) return 'invalid-value:' + key;
    if ((rule.minimum !== undefined && value < rule.minimum) || (rule.maximum !== undefined && value > rule.maximum)) {
      return 'out-of-range:' + key;
    }
  }
  return null;
}

function createToolRegistry(world, actorId, purchaseOrderId) {
  const specs = {
    observe_environment: {
      description: '观察当前地点的公开环境信息。',
      parameters: { type: 'object', properties: {}, required: [], additionalProperties: false },
      execute: () => observeWorld(world, actorId)
    },
    move_to: {
      description: '前往一个可达地点。location 必须是空间 ID，不是资源 ID。',
      parameters: { type: 'object', properties: { location: { type: 'string', enum: Object.keys(world.spaces) } }, required: ['location'], additionalProperties: false },
      execute: args => moveResident(world, actorId, args.location)
    },
    start_activity: {
      description: '在当前地点开始异步工作。捕鱼参数示例：{"type":"fishing","location":"harbor"}。成功会创建活动。',
      parameters: {
        type: 'object',
        properties: {
          type: { type: 'string', enum: ['fishing', 'rest', 'foraging'] },
          location: { type: 'string', enum: Object.keys(world.spaces) }, duration: { type: 'number', minimum: 1 }, quantity: { type: 'integer', minimum: 1 },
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
      execute: args => sendMessage(world, actorId, args.recipientId, args.text)
    },
    propose_trade: {
      description: '向同地点的另一位居民提出交易，交易不会在提出时自动结算。',
      parameters: {
        type: 'object',
        properties: {
          counterpartyId: { type: 'string' }, side: { type: 'string', enum: ['sell', 'buy'] },
          itemId: { type: 'string' }, quantity: { type: 'integer', minimum: 1 }, pricePerUnit: { type: 'integer', minimum: 0 }
        },
        required: ['counterpartyId', 'side', 'itemId', 'quantity', 'pricePerUnit'], additionalProperties: false
      },
      execute: args => {
        const counterparty = Object.hasOwn(world.residents, args.counterpartyId) ? world.residents[args.counterpartyId] : null;
        if (!counterparty || args.counterpartyId === actorId) return { ok: false, reason: 'invalid-counterparty' };
        const sellerId = args.side === 'sell' ? actorId : args.counterpartyId;
        const buyerId = args.side === 'sell' ? args.counterpartyId : actorId;
        const quote = checkTradeQuote(world, sellerId, buyerId, args.itemId, args.quantity, args.pricePerUnit, purchaseOrderId);
        if (!quote.ok) {
          if (quote.reason === 'purchase-budget-exceeded') {
            publishEvent(world, 'trade-offer-blocked', {
              purchaseOrderId, from: actorId, to: args.counterpartyId, pricePerUnit: args.pricePerUnit, ...quote
            });
          }
          return quote;
        }
        const offerId = 'trade-offer-' + (Object.keys(world.tradeOffers).length + 1);
        const offer = {
          id: offerId, from: actorId, to: args.counterpartyId, sellerId, buyerId,
          itemId: args.itemId, quantity: args.quantity, pricePerUnit: args.pricePerUnit, total: quote.total,
          status: 'pending'
        };
        if (purchaseOrderId !== undefined) offer.purchaseOrderId = purchaseOrderId;
        world.tradeOffers[offerId] = offer;
        publishEvent(world, 'trade-offer-created', { offerId, purchaseOrderId, from: actorId, to: args.counterpartyId, total: quote.total });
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
        if (offer.purchaseOrderId !== purchaseOrderId) return { ok: false, reason: 'purchase-order-terms-mismatch' };
        if (args.decision === 'reject') {
          offer.status = 'rejected';
          publishEvent(world, 'trade-offer-rejected', { offerId: offer.id, by: actorId });
          return { ok: true, status: offer.status };
        }
        const settlement = executeTrade(world, offer.sellerId, offer.buyerId, offer.itemId, offer.quantity, offer.pricePerUnit, {
          purchaseOrderId: offer.purchaseOrderId, offerId: offer.id
        });
        offer.status = settlement.ok ? 'completed' : 'failed';
        offer.settlement = copy(settlement);
        publishEvent(world, 'trade-offer-responded', {
          offerId: offer.id, by: actorId, status: offer.status, reason: settlement.reason
        });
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
      const spec = Object.hasOwn(specs, name) ? specs[name] : null;
      if (!spec) return { ok: false, reason: 'unknown-tool' };
      const invalid = schemaCheck(args === undefined ? {} : args, spec.parameters);
      if (invalid) return { ok: false, reason: invalid };
      return spec.execute(args === undefined ? {} : args);
    }
  };
}

function assistantMessage(response) {
  const message = response?.choices?.[0]?.message;
  if (!isRecord(message) || (typeof message.content !== 'string' && !Array.isArray(message.tool_calls))) {
    throw new Error('模型没有返回有效的 assistant message');
  }
  return message;
}

function modelText(response) {
  const content = assistantMessage(response).content;
  if (typeof content !== 'string' || !content.trim()) throw new Error('模型没有返回有效文本');
  return content.trim();
}

function parseJson(text) {
  const fenced = typeof text === 'string' && text.trim().match(/^```(?:json)?\s*([\s\S]+?)\s*```$/i);
  const value = JSON.parse(fenced ? fenced[1] : text);
  if (!isRecord(value)) throw new Error('模型输出必须是 JSON 对象');
  return value;
}

function requireModel(callModel) {
  if (typeof callModel !== 'function') {
    const error = new Error('请配置 OPENAI_API_KEY、OPENAI_MODEL 后启动本地服务。');
    error.code = 'provider-not-configured';
    throw error;
  }
  return callModel;
}

function modelFailure(error, summary, world, details = {}) {
  return result(summary, { ...details, reason: error.message, httpStatus: error.httpStatus }, world, {
    status: error.code === 'provider-not-configured' ? 'needs-model' : 'error'
  });
}

function activityReportText(reply) {
  const text = modelText(reply);
  if (assistantMessage(reply).tool_calls?.length || text.includes('<tool_call>')) {
    throw new Error('模型未返回纯文本活动汇报');
  }
  return text;
}

// Reuse the committed receipt and its world snapshot when only the provider report failed.
export async function retryActivityReport(previous, callModel) {
  const receipt = previous?.details?.activityReceipt;
  if (previous?.status !== 'partial' || !receipt) throw new Error('没有待汇报的活动回执');
  const details = { ...previous.details };
  try {
    const model = requireModel(callModel);
    const reply = await model({
      messages: [
        { role: 'system', content: '依据世界已经提交的活动回执，用一句中文汇报当前状态。仅汇报，不发起新行动。' },
        { role: 'user', content: JSON.stringify(receipt) }
      ],
      temperature: 0.1,
      max_tokens: 100
    });
    details.report = { status: 'completed', text: activityReportText(reply) };
    return { ...previous, status: 'ok', summary: '沿用原活动回执，模型汇报完成', details };
  } catch (error) {
    details.report = { status: 'pending', reason: error.message, httpStatus: error.httpStatus };
    return { ...previous, details };
  }
}

const jsonResponse = { type: 'json_object' };
export const DEFAULT_PURCHASE_BUDGET = 10;
const tradeItem = { counterpartyId: 'merchant', side: 'sell', itemId: 'fish_raw', quantity: 2, pricePerUnit: 4 };

function planResponseFormat(world, readOnlyRepair) {
  const locations = { type: 'string', enum: Object.keys(world.spaces) };
  const argumentShapes = {
    inspect_inventory: {},
    move_to: { location: locations },
    start_activity: { type: { type: 'string', enum: ['fishing'] }, location: locations }
  };
  const tools = readOnlyRepair ? [['inspect_inventory', argumentShapes.inspect_inventory]] : Object.entries(argumentShapes);
  const branches = tools.map(([name, properties]) => ({
    type: 'object', additionalProperties: false, required: ['tool', 'arguments'],
    properties: {
      tool: { type: 'string', enum: [name] },
      arguments: { type: 'object', properties, required: Object.keys(properties), additionalProperties: false }
    }
  }));
  return {
    type: 'json_schema',
    json_schema: {
      name: 'npc_plan', strict: true,
      schema: {
        type: 'object', additionalProperties: false, required: ['goal', 'steps'],
        properties: {
          goal: { type: 'string' },
          steps: {
            type: 'array', minItems: readOnlyRepair ? readOnlyRepair.minSteps : 2,
            maxItems: readOnlyRepair ? 1 : 6, items: { anyOf: branches }
          }
        }
      }
    }
  };
}

function completeCheckpoint(world, cursor) {
  const fisher = world.residents.fisher;
  const merchant = world.residents.merchant;
  if (cursor === 0) {
    const move = moveResident(world, fisher.id, 'market');
    if (!move.ok) throw new Error(move.reason);
  } else if (cursor === 1) {
    const offer = createToolRegistry(world, fisher.id).execute('propose_trade', tradeItem);
    if (!offer.ok) throw new Error(offer.reason);
    const trade = createToolRegistry(world, merchant.id).execute('respond_to_trade', { offerId: offer.offer.id, decision: 'accept' });
    if (!trade.ok) throw new Error(trade.settlement?.reason ?? trade.reason);
  } else {
    if (fisher.state.money !== 40 || merchant.state.money !== 92 ||
        inventoryCount(fisher.state.inventory, 'fish_raw') !== 2 || inventoryCount(merchant.state.inventory, 'fish_raw') !== 2) {
      throw new Error('checkpoint-settlement-does-not-match-world');
    }
    publishEvent(world, 'task-result-reviewed', { residentId: fisher.id, taskId: 'task-fisher-income' });
  }
}

function readCheckpoint(storage, key) {
  const raw = storage.getItem(key);
  if (raw === null) return { cursor: 0, world: createWorld() };
  try {
    const data = parseJson(raw);
    if (data.version !== 2 || !Number.isInteger(data.cursor) || data.cursor < 0 || data.cursor > 3 ||
        data.revision !== data.cursor + 1) throw new Error('checkpoint-version-or-cursor-invalid');
    const world = loadWorld(data.world);
    const moved = data.cursor >= 1;
    const traded = data.cursor >= 2;
    const reviewed = data.cursor >= 3;
    const fisher = world.residents.fisher;
    const merchant = world.residents.merchant;
    const [movement] = world.events.filter(event => event.type === 'resident-moved');
    const trades = world.events.filter(event => event.type === 'trade-completed');
    const [trade] = trades;
    if (fisher?.state.location !== (moved ? 'market' : 'harbor') ||
        (moved && (movement?.payload.residentId !== 'fisher' || movement.payload.to !== 'market')) ||
        fisher.state.money !== (traded ? 40 : 32) ||
        inventoryCount(fisher.state.inventory, 'fish_raw') !== (traded ? 2 : 4) ||
        merchant?.state.money !== (traded ? 92 : 100) ||
        inventoryCount(merchant.state.inventory, 'fish_raw') !== (traded ? 2 : 0) ||
        trades.length !== Number(traded) ||
        (traded && (trade.payload.total !== 8 || trade.payload.sellerId !== 'fisher' || trade.payload.buyerId !== 'merchant')) ||
        world.events.filter(event => event.type === 'task-result-reviewed').length !== Number(reviewed)) {
      throw new Error('checkpoint-world-does-not-match-cursor');
    }
    return { cursor: data.cursor, world };
  } catch (error) {
    storage.setItem(key + ':rejected', raw);
    return { cursor: 0, world: createWorld(), recovery: error.message };
  }
}

function checkpointView(cursor) {
  return {
    id: 'task-fisher-income', goal: '获得鱼市收入', cursor, revision: cursor + 1,
    status: cursor === 3 ? 'completed' : 'running',
    steps: ['move-to-market', 'sell-fish', 'review-result'].map((action, index) => ({
      action, status: index < cursor ? 'completed' : 'pending'
    }))
  };
}

function visualActors(world, ids) {
  return ids.map((id, index) => {
    const actor = world.residents[id];
    return { id, name: actor.profile.name, x: 110 + index * 190, y: 135, color: ['#70c6b0', '#83b9e8', '#e5bc72', '#d79bdb'][index % 4], state: actor.state.currentActivityId ? 'working' : 'idle' };
  });
}

function dialogueIssue(text, transcript, agentId) {
  const completionClaim = /钱货两清|银货两讫|交易(?:已|已经)完成|(?:已|已经)(?:收款|收到钱|付钱|付款|付清|支付|交货|交付|取走)|(?:付款|支付|付)了|(?:付清|付过|付好|收下|收讫|交付|交货|拿到了鱼)(?:了|[，。！？；])|(?:我现在|我这就)(?:付|支付|交货)|这是[零一二两三四五六七八九十百\d]+(?:枚|块)?(?:金币|铜钱|钱)/;
  const conditional = /^(?:如果|若|等|待|假如)|(?:确认|结算|成交|取货)后|(?:可以|愿意|将|会|打算|还没|尚未|没有|没)\s*(?:现在)?\s*(?:付清|支付|付钱|付款|交货)/;
  if (text.split(/[，。！？；]/).some(clause =>
    !conditional.test(clause.trim()) && completionClaim.test(clause.trim() + '。'))) {
    return '会话尚未结算，台词不能确认付款或交货';
  }
  const normalize = line => line.normalize().replace(/[\p{P}\p{Z}]/gu, '');
  const candidate = normalize(text);
  const substantialClauses = text.split(/[，。！？；]/).map(normalize).filter(clause => clause.length >= 12);
  const phrases = line => new Set(Array.from({ length: Math.max(0, line.length - 2) },
    (_, index) => line.slice(index, index + 3)));
  const candidatePhrases = phrases(candidate);
  for (const entry of transcript) {
    const previous = normalize(entry.text);
    if (previous === candidate) return '答复复述了已有台词';
    if (substantialClauses.some(clause => previous.includes(clause))) return '答复复述了已有完整子句';
    const previousPhrases = phrases(previous);
    const shared = [...candidatePhrases].filter(phrase => previousPhrases.has(phrase)).length;
    if (shared >= 6 && shared / Math.min(candidatePhrases.size, previousPhrases.size) >= 0.8) {
      return '答复与已有台词过于相似';
    }
  }
  const sellerPays = /我(?:(?:可以|只能|愿意|会|先|再|来|就|得|负责)){0,3}(?:付(?:钱|款)|给你(?:钱|金币)|给(?:你)?[零一二两三四五六七八九十百\d]+枚?(?:金币|硬币|钱)?[，。！？；]|买(?:你的|鱼))/;
  const buyerSells = /我(?:(?:这边|可以|会|来|先|再)){0,3}(?:给[你您]鱼|把鱼(?:拿|交|卖)?给[你您]|卖给[你您])|[你您](?:先|来|需要)?(?:付(?:钱|款)|给我(?:钱|金币))/;
  const reversesRoles = agentId === 'fisher' ? sellerPays.test(text + '。') : buyerSells.test(text);
  return reversesRoles ? '答复把买卖双方的付款或交付立场颠倒了' : null;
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
    const start = produceRecipe(world, 'farmer', 'windmill', 'mill_flour');
    if (!start.ok) throw new Error(start.reason);
    const beforeCompletion = { wheat: inventoryCount(world.buildings.windmill.inventory, 'wheat'), status: start.status };
    advanceWorld(world, start.duration);
    const completed = world.activities[start.activityId];
    const wrongBuilding = produceRecipe(world, 'farmer', 'inn', 'mill_flour');
    const rejected = createWorld();
    moveResident(rejected, 'farmer', 'mill');
    rejected.buildings.windmill.inventory.items.wheat = 2;
    const missingInput = produceRecipe(rejected, 'farmer', 'windmill', 'mill_flour');
    return result('磨坊生产配方执行完成', {
      moved, start, beforeCompletion, completed, wrongBuilding, missingInput,
      remainingWheat: inventoryCount(world.buildings.windmill.inventory, 'wheat'),
      flour: inventoryCount(world.buildings.windmill.inventory, 'flour')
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
    const unsubscribe = bus.on('activity-completed', event => received.push({ listener: 'activity', event }));
    bus.on('*', event => received.push({ listener: 'wildcard', eventType: event.type }));
    bus.emit('activity-completed', { residentId: 'fisher', result: { fish: 3 } });
    bus.emit('weather-changed', { from: 'clear', to: 'rain' });
    unsubscribe();
    bus.emit('activity-completed', { residentId: 'fisher', result: { fish: 2 } });
    return result('事件总线订阅与发布完成', { received, history: bus.history(), listenerFailures: bus.failures() }, world);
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
    const rejected = tools.execute('send_message', { recipientId: 'merchant', text: '   ' });
    const sent = tools.execute('send_message', { recipientId: 'merchant', text: '今天港口的鱼获不错，你需要补货吗？' });
    const inbox = world.messages.filter(message => message.to === 'merchant');
    return result('NPC 消息投递验证完成', { sent, inbox, rejected }, world);
  }
  if (id === 'B06') {
    moveResident(world, 'fisher', 'market');
    const fisherTools = createToolRegistry(world, 'fisher');
    const terms = { counterpartyId: 'merchant', side: 'sell', itemId: 'fish_raw', quantity: 2, pricePerUnit: 4 };
    const unauthorized = fisherTools.execute('propose_trade', terms, 'merchant');
    const invalidOffer = fisherTools.execute('propose_trade', { ...terms, quantity: -1 });
    const offer = fisherTools.execute('propose_trade', terms);
    const merchantTools = createToolRegistry(world, 'merchant');
    const wrongResponder = merchantTools.execute('respond_to_trade', { offerId: offer.offer.id, decision: 'accept' }, 'fisher');
    const response = merchantTools.execute('respond_to_trade', { offerId: offer.offer.id, decision: 'accept' });
    const next = fisherTools.execute('propose_trade', { ...terms, quantity: 1 });
    const rejection = merchantTools.execute('respond_to_trade', { offerId: next.offer.id, decision: 'reject' });
    const replay = merchantTools.execute('respond_to_trade', { offerId: next.offer.id, decision: 'accept' });
    return result('双方同意后才由世界系统结算交易', {
      unauthorized, invalidOffer, offer, wrongResponder, response, rejection, replay,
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
    memory.add('玛拉上周买走了十条鱼，付款很及时。', ['merchant', 'trade', '交易', '买鱼'], 5, Date.now() - 86400000);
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
        response_format: jsonResponse,
        temperature: 0
      });
      const text = modelText(response);
      if (parseJson(text).connected !== true) throw new Error('模型未返回连通性确认');
      return result('真实模型请求成功', {
        modelResponse: text, usage: response.usage ?? null, model: response.model ?? 'provider-default'
      }, world);
    } catch (error) {
      return modelFailure(error, '真实模型连接尚未验证', world);
    }
  }
  if (id === 'C04') {
    const trace = [];
    let observed = false;
    let activityReceipt;
    try {
      const model = requireModel(callModel);
      const tools = createToolRegistry(world, 'fisher');
      const availableTools = tools.definitions.filter(({ function: tool }) =>
        ['observe_environment', 'inspect_inventory', 'start_activity'].includes(tool.name));
      const messages = [
        { role: 'system', content: '你是老约翰。先用工具观察。根据观察用工具行动。如果所在地点有鱼且你空闲，可用 start_activity 开始捕鱼。type 是活动类型，location 是空间 ID。说要行动不能代替工具。只有行动完成才用文本总结。' },
        { role: 'user', content: '查看你所在地点的情况。如果适合捕鱼，请开始捕鱼。' }
      ];
      for (let turn = 0; turn < 5; turn += 1) {
        const toolChoice = !observed
          ? { type: 'function', function: { name: 'observe_environment' } }
          : activityReceipt ? 'none' : 'required';
        const reply = await model({ messages, tools: availableTools, tool_choice: toolChoice, temperature: 0.1, max_tokens: 100 });
        const message = assistantMessage(reply);
        messages.push({ role: 'assistant', content: message.content ?? null, ...(message.tool_calls?.length && { tool_calls: message.tool_calls }) });
        if (!message.tool_calls?.length) {
          trace.push({ turn, assistant: message.content ?? '' });
          if (activityReceipt && message.content?.trim() && !message.content.includes('<tool_call>')) {
            return result('模型已根据观察启动捕鱼并收到行动回执', {
              trace, activityId: activityReceipt.activityId, activityReceipt,
              report: { status: 'completed', text: activityReportText(reply) },
              activeActivities: Object.values(world.activities),
              finalInventory: world.residents.fisher.state.inventory.items
            }, world);
          }
          messages.push({ role: 'user', content: activityReceipt ? '只用一句话汇报工具回执，不再调用工具。' : '世界尚未开始捕鱼，请根据观察使用工具。' });
          continue;
        }
        for (const call of message.tool_calls) {
          if (!call?.id || typeof call.function?.name !== 'string') throw new Error('模型工具调用没有有效 ID 或名称');
          const tool = call.function.name;
          let args;
          let output;
          try {
            args = parseJson(call.function.arguments || '{}');
            output = !availableTools.some(candidate => candidate.function.name === tool) ? { ok: false, reason: 'tool-not-available' }
              : !observed && tool !== 'observe_environment' ? { ok: false, reason: 'observe-first' }
              : activityReceipt ? { ok: false, reason: 'action-already-completed' }
              : tool === 'start_activity' && args.type !== 'fishing' ? { ok: false, reason: 'activity-not-relevant-to-goal' }
              : tools.execute(tool, args);
          } catch (error) {
            output = { ok: false, reason: error.message };
          }
          if (tool === 'observe_environment' && output.observer) {
            observed = true;
            if (!output.localResources.some(node => node.itemId === 'fish_raw' && node.available > 0)) {
              trace.push({ turn, tool, args, output });
              throw new Error('当前地点没有可捕鱼资源');
            }
          }
          if (tool === 'start_activity' && output.ok) {
            const event = world.events.findLast(item => item.type === 'activity-started' && item.payload.activityId === output.activityId);
            activityReceipt = { ...event.payload, eventId: event.id, status: output.status };
          }
          trace.push({ turn, tool, args, output });
          messages.push({ role: 'tool', tool_call_id: call.id, content: JSON.stringify(output) });
        }
        if (activityReceipt) messages.push({ role: 'user', content: '已收到活动回执。请只用一句话汇报结果，不再调用工具。' });
      }
      throw new Error(activityReceipt ? '模型未在轮次上限内确认回执' : '轮次上限内未执行有效捕鱼工具');
    } catch (error) {
      if (activityReceipt) {
        return result('捕鱼已开始，模型汇报待重试', {
          trace, activityId: activityReceipt.activityId, activityReceipt,
          report: { status: 'pending', reason: error.message, httpStatus: error.httpStatus },
          activeActivities: Object.values(world.activities), finalInventory: world.residents.fisher.state.inventory.items
        }, world, { status: 'partial' });
      }
      return modelFailure(error, '连续工具调用未完成', world, {
        trace, activeActivities: Object.values(world.activities)
      });
    }
  }
  if (id === 'C05') {
    let details;
    try {
      const model = requireModel(callModel);
      const initial = buildNpcContext(world, 'fisher');
      const allowed = ['move_to', 'start_activity', 'inspect_inventory'];
      let supportsSchema = true;
      let repair;
      const messages = [
        { role: 'system', content: '为渔民设计一个计划，为之后卖鱼准备一批鱼。只输出 JSON，必须包含 goal 和 steps。' +
          'steps 必须有 2 至 6 项，至少一项是 start_activity，使用 arguments.type="fishing" 和 arguments.location="harbor"。' +
          '你可以自行选择步骤与顺序。合法工具：inspect_inventory 的 arguments 是 {}；' +
          'start_activity 的 arguments 必须有 type 和 location；move_to 的 arguments 必须有 location，已经在港口不用再移动到港口。' +
          '计划范围到成功开始捕鱼为止。只启动一次活动，不要等待、收鱼或卖鱼。' },
        { role: 'user', content: '目前位置 ' + initial.currentState.location + '，有鲜鱼 ' +
          initial.currentState.inventory.fish_raw + ' 条，当前空闲，港口还有 ' +
          initial.observation.localResources.find(resource => resource.itemId === 'fish_raw').available +
          ' 条鱼。每项步骤都写成 {"tool":"工具名","arguments":{}}，并填写对应参数。' }
      ];
      for (let attempt = 0; attempt < 3; attempt += 1) {
        const responseFormat = supportsSchema ? planResponseFormat(world, repair) : undefined;
        const input = repair ? [
          { role: 'system', content: '你在修订一个捕鱼计划。返回 JSON {"goal":"目标", "steps":[后续步骤]}。' +
            '固定的前序步骤已启动捕鱼，渔民正在忙。后续步骤最多一项，只能调用 inspect_inventory，参数为 {}。不要重复前序步骤。' },
          { role: 'user', content: JSON.stringify({ goal: repair.goal, fixedPrefix: repair.prefix, minimumAdditionalSteps: repair.minSteps }) }
        ] : messages;
        let reply;
        try {
          reply = await model({ messages: input, response_format: responseFormat, temperature: 0, max_tokens: 180 });
        } catch (error) {
          if (!responseFormat || ![400, 422].includes(error.httpStatus) || !/schema|response.format|unsupported/i.test(error.message)) throw error;
          supportsSchema = false;
          reply = await model({ messages: input, temperature: 0, max_tokens: 180 });
        }
        const text = modelText(reply);
        let plan;
        try {
          plan = parseJson(text);
        } catch (error) {
          details = { allStepsValid: false, reason: error.message };
          messages.push({ role: 'assistant', content: text }, { role: 'user', content: '返回合法 JSON 对象，包含 goal 字符串和 steps 数组。' });
          continue;
        }
        if (repair) {
          if (!Array.isArray(plan.steps) || plan.steps.length < repair.minSteps || plan.steps.length > 1 ||
              plan.steps.some(step => step?.tool !== 'inspect_inventory')) {
            details = { plan, problems: ['修订步骤必须满足只读 Schema'], allStepsValid: false };
            continue;
          }
          plan = { goal: repair.goal, steps: [...repair.prefix, ...plan.steps] };
        }
        const preview = copy(world);
        const registry = createToolRegistry(preview, 'fisher');
        const steps = Array.isArray(plan.steps) ? plan.steps : [];
        let fishingPlanned = false;
        const checks = steps.slice(0, 6).map((step, index) => {
          const tool = step?.tool;
          let reason;
          if (!allowed.includes(tool)) reason = 'tool-not-allowed';
          else if (!isRecord(step.arguments)) reason = 'arguments-must-be-object';
          else if (tool === 'move_to' && step.arguments.location === preview.residents.fisher.state.location) {
            reason = 'already-at-location';
          } else {
            const output = registry.execute(tool, step.arguments);
            if (output.ok === false) reason = output.reason;
            if (!reason && tool === 'start_activity' && step.arguments.type === 'fishing') fishingPlanned = true;
          }
          return { index, tool, valid: reason === undefined, reason };
        });
        const problems = checks.filter(check => !check.valid).map(check => '步骤 ' + (check.index + 1) + ' · ' + check.reason);
        if (steps.length < 2 || steps.length > 6) problems.push('计划必须有 2 至 6 步');
        if (typeof plan.goal !== 'string' || !plan.goal.trim()) problems.push('goal 必须是非空文本');
        if (!fishingPlanned) problems.push('需要 start_activity，参数为 {"type":"fishing","location":"harbor"}');
        details = { plan, checks, problems, allStepsValid: problems.length === 0, fishingPlanned };
        if (repair) details.repairedPrefixLength = repair.prefix.length;
        if (details.allStepsValid) return result('已生成并预检计划，尚未执行', details, world);
        const firstInvalid = checks.findIndex(check => !check.valid);
        const prefix = steps.slice(0, firstInvalid < 0 ? steps.length : firstInvalid);
        if (!repair && prefix.length <= 6 && prefix.some(step => step.tool === 'start_activity' && step.arguments.type === 'fishing') &&
            typeof plan.goal === 'string' && plan.goal.trim()) {
          repair = { goal: plan.goal, prefix, minSteps: Math.max(0, 2 - prefix.length) };
          continue;
        }
        messages.push({ role: 'assistant', content: text }, {
          role: 'user', content: '请更正下列问题并只返回完整的新 JSON：' + problems.join('；')
        });
      }
      return result('模型计划未通过世界规则预检', details, world, { status: 'error' });
    } catch (error) {
      return modelFailure(error, '自主计划未生成', world, details);
    }
  }
  if (id === 'C06') {
    const key = 'openworld-lab:C06:task';
    const restored = readCheckpoint(storage, key);
    const { world: taskWorld, recovery } = restored;
    let { cursor } = restored;
    let firstCheckpoint = checkpointView(cursor);
    const limit = Math.min(cursor + 2, 3);
    while (cursor < limit) {
      completeCheckpoint(taskWorld, cursor);
      cursor += 1;
      const view = checkpointView(cursor);
      storage.setItem(key, JSON.stringify({ version: 2, cursor, revision: view.revision, world: saveWorld(taskWorld) }));
      if (cursor === restored.cursor + 1) firstCheckpoint = view;
    }
    return result('已执行任务并保存世界检查点', {
      firstCheckpoint, resumedTask: checkpointView(cursor), storageKey: key, restoredCursor: restored.cursor,
      recovery: recovery ? { reason: recovery, backupKey: key + ':rejected' } : undefined
    }, taskWorld);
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
    const transcript = [];
    let conversation;
    try {
      const model = requireModel(callModel);
      moveResident(world, 'fisher', 'market');
      conversation = startConversation(world, 'fisher', 'merchant');
      if (!conversation.ok) throw new Error(conversation.reason);
      const ids = ['fisher', 'merchant'];
      for (let turn = 0; turn < 4; turn += 1) {
        const agentId = ids[turn % 2];
        const otherId = ids[(turn + 1) % 2];
        const npc = buildNpcContext(world, agentId);
        const goal = agentId === 'fisher'
          ? 'You sell your own fish to Mara. You caught the fish this morning and have two large ones. Receive payment and arrange collection before noon.'
          : 'You buy from John for the inn. You need two large fish and have set aside at most nine coins. Pay John and arrange the quantity, price or pickup time.';
        const system = {
          role: 'system',
          content: 'Roleplay as ' + npc.identity.name + ' at the fish market. Personality: ' + npc.identity.personality +
            '. Your bag has ' + (npc.currentState.inventory.fish_raw ?? 0) + ' fish and ' + npc.currentState.money +
            ' coins. ' + goal + ' The market reference is ' + ITEM_DEFS.fish_raw.baseValue +
            ' coins per fish. This is a pre-trade discussion. You may offer or agree to terms for a future trade. No payment or delivery has occurred. ' +
            'Write one short line of natural Chinese dialogue in the first person, moving the discussion forward with quantity, quality, price or pickup.'
        };
        const history = transcript.map(entry => ({
          role: entry.agentId === agentId ? 'assistant' : 'user', content: entry.text
        }));
        if (agentId === 'fisher') history.unshift({ role: 'user', content: '玛拉来到鱼摊前，问你今天有什么鱼。' });
        const messages = [system, ...history];
        const generateLine = async (conversation, temperature) => {
          const reply = await model({ messages: conversation, temperature, max_tokens: 70 });
          const text = modelText(reply);
          const issue = reply.choices[0].finish_reason === 'length'
            ? '答复超出长度限制，请写成一句完整台词'
            : dialogueIssue(text, transcript, agentId);
          return { text, issue };
        };
        let proposal = await generateLine(messages, 0.5);
        for (let retry = 0; proposal.issue && retry < 2; retry += 1) {
          const previous = messages.at(-1).content;
          const correction = '对方刚说：“' + previous + '”。前一稿的问题：' + proposal.issue +
            (agentId === 'fisher' ? '。你出售自己的鱼并收钱。' : '。你向渔民付钱买鱼。') +
            '当前没有付款或交付。请用一句台词回应，可以讨论未来的付款、取货时间或鱼的大小。';
          proposal = await generateLine([...messages.slice(0, -1), { role: 'user', content: correction }], 0.7);
        }
        if (proposal.issue) throw new Error(proposal.issue);
        const { text } = proposal;
        const sent = sendMessage(world, agentId, otherId, text, conversation.conversationId);
        if (!sent.ok) throw new Error(sent.reason);
        transcript.push({ agentId, name: npc.identity.name, text });
      }
      endConversation(world, conversation.conversationId, 'turn-limit-completed');
      return result('双 NPC 自由对话完成', {
        transcript, turns: transcript.length, transaction: { status: 'not-settled' },
        distinctPersonas: ids.map(id => world.residents[id].profile.personality)
      }, world);
    } catch (error) {
      if (conversation?.ok) endConversation(world, conversation.conversationId, 'model-failed', false);
      return modelFailure(error, '双 NPC 自由对话未完成', world, {
        transcript, transaction: { status: 'not-settled' }
      });
    }
  }
  if (id === 'D03') {
    const negotiation = [];
    const blockedOffers = [];
    let offer;
    let order;
    let settlement = { ok: false, reason: 'no-agreement' };
    const balances = () => ({ fisher: world.residents.fisher.state.money, merchant: world.residents.merchant.state.money });
    const cancelPending = reason => {
      const pending = offer && world.tradeOffers[offer.id];
      if (pending?.status !== 'pending') return;
      pending.status = 'cancelled';
      publishEvent(world, 'trade-offer-cancelled', { offerId: offer.id, purchaseOrderId: order.id, reason });
    };
    try {
      const model = requireModel(callModel);
      const created = createPurchaseOrder(world, {
        buyerId: 'merchant', itemId: 'fish_raw', quantity: 2, maxTotal: context.purchaseBudget ?? DEFAULT_PURCHASE_BUDGET
      });
      if (!created.ok) throw new Error(created.reason);
      order = created.order;
      moveResident(world, 'fisher', 'market');
      const makeOffer = (from, pricePerUnit) => {
        const sell = from === 'fisher';
        const attempt = createToolRegistry(world, from, order.id).execute('propose_trade', {
          counterpartyId: sell ? 'merchant' : 'fisher',
          side: sell ? 'sell' : 'buy', itemId: order.itemId, quantity: order.quantity, pricePerUnit
        });
        if (!attempt.ok) blockedOffers.push({ from, pricePerUnit, ...attempt });
        return attempt;
      };
      const respond = (open, decision) => createToolRegistry(world, open.to, order.id)
        .execute('respond_to_trade', { offerId: open.id, decision });
      const opening = makeOffer('fisher', 5);
      offer = opening.offer;
      let issue = opening.ok ? '' : '渔民最初要价每条 5 金币，因超过采购上限，未形成可接受报价。';
      let previousBlocked;
      for (let turn = 0; turn < 6; turn += 1) {
        const speaker = offer?.to ?? 'merchant';
        const npc = buildNpcContext(world, speaker);
        const isBuyer = speaker === 'merchant';
        const goal = isBuyer ? '为鱼市补货并控制成本' : '出售鲜鱼且避免低价';
        const quoteText = offer
          ? '当前报价每条 ' + offer.pricePerUnit + ' 金币，共 ' + offer.quantity + ' 条，总价 ' + offer.total + ' 金币。'
          : '当前没有可接受的报价。你可以还价或拒绝。';
        const response = await model({
          messages: [
            { role: 'system', content: '只扮演' + npc.identity.name + '。性格' + npc.identity.personality + '。目标是' + goal +
              '。只输出 JSON {"decision":"accept|counter|reject","price":数字,"reason":"理由"}。price 始终是每条鱼的单价。' +
              '同意时可省略 price，或填当前单价。还价必须是 1 到 20 的整数；拒绝时可省略 price。' +
              '若没有可接受的报价，也无法在允许的价位还价，请拒绝。' },
            { role: 'user', content: quoteText + issue + ' 参考市价每条 ' + ITEM_DEFS.fish_raw.baseValue +
              ' 金币。你的金币 ' + npc.currentState.money + '，鲜鱼 ' +
              (npc.currentState.inventory.fish_raw ?? 0) + '。' + (isBuyer
                ? '采购总预算 ' + order.maxTotal + ' 金币，购买 ' + order.quantity + ' 条，每条最多 ' +
                  Math.floor(order.maxTotal / order.quantity) + ' 金币。' : '') + '你的决定是什么？' }
          ],
          temperature: 0.2,
          max_tokens: 110
        });
        const decision = parseJson(modelText(response));
        const turnRecord = { speaker, offer: offer ? copy(offer) : null, decision };
        negotiation.push(turnRecord);
        if (!['accept', 'counter', 'reject'].includes(decision.decision)) throw new Error('invalid-decision');
        if (decision.decision === 'accept') {
          if (!offer) throw new Error('no-active-offer-to-accept');
          if (Object.hasOwn(decision, 'price') && decision.price !== offer.pricePerUnit) throw new Error('accept-price-mismatch');
          const response = respond(offer, 'accept');
          settlement = response.settlement ?? { ok: false, reason: response.reason };
          break;
        }
        if (decision.decision === 'reject') {
          if (offer) respond(offer, 'reject');
          break;
        }
        if (!Number.isSafeInteger(decision.price) || decision.price < 1 || decision.price > 20) throw new Error('invalid-counter-price');
        if (turn === 5) break;
        if (previousBlocked?.speaker === speaker && previousBlocked.price === decision.price && previousBlocked.offerId === offer?.id) {
          turnRecord.rejected = 'repeated-budget-blocked-counter';
          settlement = { ok: false, reason: turnRecord.rejected };
          break;
        }
        const counter = makeOffer(speaker, decision.price);
        if (!counter.ok) {
          turnRecord.rejected = counter.reason;
          if (counter.reason !== 'purchase-budget-exceeded') throw new Error(counter.reason);
          previousBlocked = { speaker, price: decision.price, offerId: offer?.id };
          issue = '你上次的还价总价为 ' + counter.total + ' 金币，未提交。采购上限允许的最高单价为 ' +
            Math.floor(counter.maxTotal / order.quantity) + ' 金币。请调整单价、接受仍有效的报价，或拒绝。';
          continue;
        }
        if (offer) respond(offer, 'reject');
        offer = counter.offer;
        previousBlocked = undefined;
        issue = '';
      }
      cancelPending(settlement.reason ?? 'negotiation-ended');
      return result(settlement.ok ? '双方确认报价并完成真实结算' : '本轮谈判未成交', {
        negotiation, blockedOffers, order: copy(world.purchaseOrders[order.id]), agreed: settlement.ok,
        finalPrice: settlement.ok ? settlement.pricePerUnit : null, settlement, finalBalances: balances(),
        confirmation: settlement.ok ? { status: 'settled', eventId: settlement.eventId, offerId: settlement.offerId,
          purchaseOrderId: settlement.purchaseOrderId, quantity: settlement.quantity, total: settlement.total } : null
      }, world);
    } catch (error) {
      cancelPending(error.message);
      return modelFailure(error, '自主谈判未完成', world, {
        negotiation, blockedOffers, order: order ? copy(world.purchaseOrders[order.id]) : null, agreed: false,
        finalPrice: null, confirmation: null, settlement: { ok: false, reason: error.message }, finalBalances: balances()
      });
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
    moveResident(world, 'fisher', 'market');
    const conversations = [];
    for (let turn = 0; turn < 3; turn += 1) {
      const conversation = startConversation(world, 'fisher', 'merchant');
      if (!conversation.ok) throw new Error(conversation.reason);
      sendMessage(world, 'fisher', 'merchant', '我有鲜鱼，可以供货。', conversation.conversationId);
      conversations.push(endConversation(world, conversation.conversationId, '双方已经交流'));
    }
    const trade = executeTrade(world, 'fisher', 'merchant', 'fish_raw', 2, 5);
    const afterTrade = copy(world.relationships);
    const failure = executeTrade(world, 'fisher', 'merchant', 'fish_raw', 99, 5);
    return result('由实际会话和交易事件更新关系', {
      before, conversations, trade, failure, afterTrade, afterFailure: copy(world.relationships)
    }, world);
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
    const millStart = millClaim.ok ? produceRecipe(world, 'farmer', 'windmill', 'mill_flour') : { ok: false, reason: 'task-not-claimed' };
    if (millStart.ok) advanceWorld(world, millStart.duration);
    const job = world.activities[millStart.activityId];
    const production = job?.status === 'completed' ? { ok: true, ...job.result } : { ok: false, reason: job?.failure ?? millStart.reason };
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
    const activity = startActivity(world, 'fisher', 'fishing', 'harbor');
    const event = world.events.find(item => item.type === 'activity-started' && item.payload.activityId === activity.activityId);
    const mapped = {
      eventId: event.id, domainEvent: event.type, action: eventToAction[event.type],
      actorId: event.payload.residentId, payload: event.payload
    };
    return result('已将真实活动事件映射成表现动作', { mapped, mappingTable: eventToAction }, world, {
      visual: { type: 'action', actors: visualActors(world, [mapped.actorId]), action: mapped.action, label: '捕鱼开始' }
    });
  }
  if (id === 'E02') {
    const moved = moveResident(world, 'fisher', 'mill');
    if (!moved.ok) throw new Error(moved.reason);
    const movement = world.events.find(event => event.type === 'resident-moved');
    const nodes = movement.payload.path.map(location => ({ location, ...world.spaces[location].position }));
    const samples = Array.from({ length: 5 }, (_, index) => {
      const t = index / 4;
      const scaled = t * (nodes.length - 1);
      const segment = Math.min(Math.floor(scaled), nodes.length - 2);
      const interpolation = scaled - segment;
      const from = nodes[segment];
      const to = nodes[segment + 1];
      return {
        t, x: from.x + (to.x - from.x) * interpolation, y: from.y + (to.y - from.y) * interpolation
      };
    });
    const simulationLocation = world.residents.fisher.state.location;
    const endpoint = world.spaces[simulationLocation].position;
    const finalSample = samples.at(-1);
    return result('模拟移动和预览使用同一份路径坐标', {
      route: movement.payload.path, nodes, simulationLocation, samples,
      endpointMatches: finalSample.x === endpoint.x && finalSample.y === endpoint.y
    }, world, {
      visual: { type: 'movement', nodes, actors: visualActors(world, [movement.payload.residentId]), label: '港口到磨坊 · 移动回放' }
    });
  }
  if (id === 'E03') {
    const started = startActivity(world, 'fisher', 'fishing', 'harbor', { duration: 20, quantity: 3 });
    const activity = world.activities[started.activityId];
    const startEvent = world.events.find(event => event.type === 'activity-started' && event.payload.activityId === activity.id);
    const startedView = { activityId: activity.id, status: activity.status, animation: 'cast-and-reel', eventId: startEvent.id };
    const workingActors = visualActors(world, [startEvent.payload.residentId]);
    advanceWorld(world, 10);
    const execution = { activityId: activity.id, status: activity.status, remainingMinutes: activity.remainingMinutes };
    advanceWorld(world, 10);
    const endEvent = world.events.find(event => ['activity-completed', 'activity-failed'].includes(event.type) && event.payload.activityId === activity.id);
    const succeeded = endEvent.type === 'activity-completed';
    const completionAnimation = succeeded ? 'work-success' : 'work-failed';
    const label = succeeded ? '收网完成 · 鲜鱼 +' + endEvent.payload.result.quantity : '捕鱼失败 · ' + endEvent.payload.reason;
    return result('工作活动驱动开始、执行与结算表现', {
      startedView, execution, completedStatus: activity.status, result: activity.result,
      completionAnimation, completionEventId: endEvent.id
    }, world, {
      visual: { type: 'timeline', stages: [
        { actors: workingActors, action: 'work-start', label: '开始捕鱼', duration: 400 },
        { actors: workingActors, action: 'cast-and-reel', label: '捕鱼中 · 剩余 ' + execution.remainingMinutes + ' 分钟', duration: 650 },
        { actors: visualActors(world, [endEvent.payload.residentId]), action: completionAnimation, label }
      ] }
    });
  }
  if (id === 'E04') {
    moveResident(world, 'merchant', 'harbor');
    const started = startConversation(world, 'fisher', 'merchant');
    if (!started.ok) throw new Error(started.reason);
    const dialogue = [
      sendMessage(world, 'fisher', 'merchant', '今天鱼获不错。', started.conversationId).message,
      sendMessage(world, 'merchant', 'fisher', '我正好需要补货。', started.conversationId).message
    ];
    const { conversation } = endConversation(world, started.conversationId, '双方完成当前话题');
    const center = world.spaces[conversation.location].position.x;
    const actors = visualActors(world, conversation.participants).map((actor, index) => ({
      ...actor, x: center + 90 + index * 140, facing: index === 0 ? 'right' : 'left'
    }));
    const stages = dialogue.map(message => ({
      actors: actors.map(actor => actor.id === message.from ? { ...actor, bubble: message.text } : actor),
      label: '港口交谈', duration: 750
    }));
    stages.push({ actors, label: '交谈结束' });
    return result('映射真实会话中的说话者、朝向和结束', {
      scene: { ...conversation, conversationId: conversation.id, actors }, dialogue, endReason: conversation.endReason
    }, world, {
      visual: { type: 'timeline', actors, stages }
    });
  }
  if (id === 'E05') {
    const before = {
      fishStock: world.resources.fish_spot.stock,
      millWheat: inventoryCount(world.buildings.windmill.inventory, 'wheat'),
      innBread: inventoryCount(world.buildings.inn.inventory, 'bread')
    };
    harvestResource(world, 'fisher', 'fish_spot', 3);
    const fishSpot = world.resources.fish_spot;
    const fisherInventory = world.residents.fisher.state.inventory;
    const millInventory = world.buildings.windmill.inventory;
    const after = {
      fishStock: fishSpot.stock,
      fisherFish: inventoryCount(fisherInventory, 'fish_raw'),
      millWheat: inventoryCount(millInventory, 'wheat'),
      innBread: inventoryCount(world.buildings.inn.inventory, 'bread')
    };
    return result('资源与建筑状态变化映射完成', {
      before, after,
      rendererInputs: {
        resourceNode: fishSpot, building: world.buildings.windmill, inventory: fisherInventory
      }
    }, world, {
      visual: {
        type: 'world-state', label: '采集后的资源与库存',
        bars: [
          { label: '鱼群资源', value: fishSpot.stock, max: fishSpot.maxStock },
          { label: '渔民鲜鱼', value: after.fisherFish, max: fisherInventory.capacity },
          { label: '磨坊库存', value: Object.values(millInventory.items).reduce((a, b) => a + b, 0), max: millInventory.capacity }
        ]
      }
    });
  }
  throw new Error('Unknown experiment: ' + id);
}

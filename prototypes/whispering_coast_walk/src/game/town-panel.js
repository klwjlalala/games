import { ITEM_ICON_PATHS } from '../config/assets.js';
import { SCENES, TIME_MODES } from '../config/scenes.js';
import { BUILDINGS } from '../world/definitions/buildings.js';
import { ITEMS } from '../world/definitions/items.js';
import { getItemCount, removeItem } from '../world/entities/inventory.js';
import { getWalletBalance } from '../world/simulation/economy.js';
import { COMMISSIONS, activeCommission, commissionAvailable, commissionProgress, deliveryBlocker } from '../world/simulation/commissions.js';
import { PRODUCTION_RECIPES } from '../world/simulation/production.js';
import { getWeatherLabel, isAdverseWeather } from '../world/simulation/weather.js';
import { isBuildingOpen } from '../world/queries/buildings.js';
import { dom, showToast, state } from '../state.js';
import { walkTo } from './travel.js';
import { closeDialogue, takeCommission, updateHpUI, updateQuestUI, usePotion } from './dialogue.js';
import { recordResidentMemory } from './residents.js';
import { chapter, harborRumor, useKeepsake } from '../world/simulation/harbor.js';
import { saveGame } from './save.js';

const AGENT_PREFERENCE = 'whispering-coast-walk.agents-enabled';
let activeTab = 'residents';

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function card(title, meta) {
  const node = element('article', 'town-paper');
  const head = element('div', 'town-paper-title');
  head.append(element('h3', '', title), element('span', 'town-meta', meta));
  node.append(head);
  return node;
}

function itemRow(id, count) {
  const row = element('div', 'town-item');
  if (ITEM_ICON_PATHS[id]) {
    const icon = element('img');
    icon.src = ITEM_ICON_PATHS[id];
    icon.alt = '';
    icon.width = 32;
    icon.height = 32;
    row.append(icon);
  }
  row.append(element('span', '', ITEMS[id].name), element('strong', '', '×' + count));
  return row;
}

function showResidents() {
  const director = state.agentDirector;
  for (const resident of state.residents) {
    const agent = director.residents[resident.id];
    const label = !director.connected || !director.enabled ? '规则日程'
      : agent?.pending ? '正在决策' : agent?.failed ? '规则接管'
        : agent?.applied ? '智能体已行动' : '等待决策';
    const node = card(resident.shortName, label);
    const portrait = element('img', 'town-face');
    portrait.src = './assets/entities/' + resident.assetKey + '.webp';
    portrait.alt = '';
    node.prepend(portrait);
    addDirections(node, resident.sceneId, { residentId: resident.id }, resident.shortName);
    const here = SCENES[resident.sceneId].name;
    const destination = SCENES[resident.targetSceneId].name;
    node.append(element('p', 'town-paper-activity', resident.activity));
    node.append(element('p', 'town-muted', here === destination ? here : here + ' → ' + destination));
    const bond = resident.relationships.player;
    if (bond) node.append(element('p', 'town-event', '对你的信任 ' + bond.trust + ' · 交易信用 ' + bond.commercialCredit));
    const rumor = harborRumor(state, resident.id);
    if (rumor) node.append(element('p', 'harbor-quote', '“' + rumor + '”'));
    if (agent?.applied && director.enabled) {
      node.append(element('p', 'town-muted', '最近采用的决策 · ' + agent.appliedLabel));
      if (agent.appliedNote) node.append(element('p', 'town-event', '“' + agent.appliedNote + '”'));
    }
    dom.townContent.append(node);
  }
}

function addDirections(node, sceneId, stop, name) {
  const button = element('button', 'town-use town-go', stop.residentId ? '找人' : '前往');
  button.type = 'button';
  button.setAttribute('aria-label', '步行前往' + name);
  button.addEventListener('click', () => {
    dom.townPanel.close();
    const resident = state.residents.find(r => r.id === stop.residentId);
    walkTo(resident?.sceneId || sceneId, stop);
  });
  node.append(button);
}

function guideOrder() {
  const order = activeCommission(state);
  if (!order || state.iris.active || state.worldMapOpen) return;
  const progress = commissionProgress(state, order);
  dom.townPanel.close();
  if (state.dialogue.open) closeDialogue();
  if (progress.ready) {
    const reason = deliveryBlocker(state, order, TIME_MODES[state.timeIndex].id);
    if (reason) {
      showToast(reason, 3200);
      return;
    }
    walkTo(order.sceneId, { hotspotId: order.hotspotId });
  } else if (progress.source) {
    walkTo(progress.source.sceneId, { nodeId: progress.source.id });
  } else {
    showToast('等待再生 · 预计还需 ' + progress.wait + ' 个游戏分钟');
  }
}

function changeOrder(order, resident, cancel) {
  if (cancel) {
    if (activeCommission(state) !== order) return;
    state.commissions.active = null;
    state.explorer?.cancel();
    recordResidentMemory(resident, 'ASTRA 退回了' + order.item + '委托，我可以继续备货了。');
    resident.decisionTimer = 0;
    saveGame();
    updateQuestUI();
  } else {
    takeCommission(order, resident);
  }
  updateTownPanel(true);
  dom.townPanel.scrollTop = 0;
}

function showOrders() {
  const active = activeCommission(state);
  const day = state.worldClock.dayIndex;
  const intro = element('p', 'order-intro', active
    ? '点右上角的委托进度可继续寻路。退单会保留已采集的物品。'
    : chapter(state).step === 1 ? '初到风车港 · 任选一单 → 按提示采集 → 到柜台确认交货，解锁第一章。'
    : '按店铺库存发布，每次可接一单。每家店一天最多结算一次。');
  dom.townContent.append(intro);
  const orders = active ? [active, ...COMMISSIONS.filter(order => order !== active)] : COMMISSIONS;
  for (const order of orders) {
    const resident = state.residents.find(person => person.id === order.residentId);
    const current = order === active;
    const done = state.commissions.completed[order.buildingId] === day;
    const available = commissionAvailable(state, order);
    const open = isBuildingOpen(order.building, TIME_MODES[state.timeIndex].id);
    const progress = commissionProgress(state, order);
    const status = current ? progress.ready ? '待交货' : '进行中'
      : done ? '今日已交付' : available ? active ? '待接单' : '可接取' : '暂无需求';
    const node = card(order.title, status);
    node.dataset.order = order.buildingId;
    node.classList.add('order-paper');
    if (current) node.classList.add('order-active');
    const portrait = element('img', 'town-face');
    portrait.src = './assets/entities/' + resident.assetKey + '.webp';
    portrait.alt = '';
    node.prepend(portrait);
    node.append(element('p', 'town-muted', resident.shortName + ' · ' + order.building.name + (open ? '' : ' · 已打烊')));
    if (!current && !available) {
      node.append(element('p', done ? 'town-event' : 'town-muted', done
        ? '已收' + order.item + ' ×' + order.quantity + ' · +' + order.total + ' 风贝'
        : '暂不收购' + order.item + '，等店里需要时再来看看。'));
      dom.townContent.append(node);
      continue;
    }
    node.append(element('p', '', '“' + order.request + '”'));
    const row = itemRow(order.itemId, order.quantity);
    row.append(element('span', 'town-event', order.total + ' 风贝 · 20 经验'));
    node.append(row);
    const hint = progress.ready ? '交付地点 · ' + order.desk
      : progress.source ? SCENES[progress.source.sceneId].name + ' · ' + progress.source.name
        : '预计 ' + progress.wait + ' 游戏分钟后再生';
    node.append(element('p', 'town-muted', '背包 ' + progress.count + '/' + order.quantity + '　' + hint));
    if (current) {
      const message = progress.ready && deliveryBlocker(state, order, TIME_MODES[state.timeIndex].id);
      node.append(element('p', 'town-event', message || '为你预留委托所需的' + order.item + '，多余部分可自由使用。'));
    }
    const controls = element('div', 'order-actions');
    function action(label, handler) {
      const button = element('button', 'town-use', label);
      button.type = 'button';
      button.addEventListener('click', handler);
      controls.append(button);
    }
    if (current) {
      action('退单', () => changeOrder(order, resident, true));
      action(progress.ready ? '前往交货' : '前往采集', guideOrder);
    } else if (!active) {
      action('接取委托', () => changeOrder(order, resident, false));
    }
    node.append(controls);
    dom.townContent.append(node);
  }
}

function showSupply() {
  const mode = TIME_MODES[state.timeIndex].id;
  const day = state.worldClock.dayIndex;
  for (const building of Object.values(BUILDINGS)) {
    const inventory = state.inventories.buildings[building.id];
    const node = card(building.name, isBuildingOpen(building, mode) ? '营业中' : '已打烊');
    const desk = building.workstations.find(station => station.id === building.storageWorkstationId);
    const hotspotId = building.id === 'fish_market' ? 'fish_counter' : desk?.hotspotId || building.exteriorPoiId;
    addDirections(node, building.interiorSceneId || building.exteriorSceneId, { hotspotId }, building.name);
    if (inventory.items.length) {
      const counts = new Map();
      for (const stack of inventory.items) counts.set(stack.itemId, (counts.get(stack.itemId) || 0) + stack.quantity);
      for (const [id, count] of counts) node.append(itemRow(id, count));
    } else node.append(element('p', 'town-muted', '库存为空'));

    for (const job of state.productionJobs.filter(job => job.buildingId === building.id)) {
      const remaining = job.status === 'blocked' ? '等待清出库存' : '约 ' + Math.ceil(job.remainingMinutes) + ' 分钟';
      node.append(element('p', 'town-event', PRODUCTION_RECIPES[job.recipeId].name + ' · ' + remaining));
    }

    const receipt = state.economy.ledger.findLast(tx => tx.itemId &&
      (tx.sellerWalletId === inventory.id || tx.buyerWalletId === inventory.id));
    if (receipt) {
      const action = receipt.sellerWalletId === inventory.id ? '售出' : '购入';
      node.append(element('p', 'town-muted', '第 ' + receipt.dayIndex + ' 天 · ' + action +
        ITEMS[receipt.itemId].name + ' ×' + receipt.quantity + ' · ' + receipt.total + ' 风贝'));
    }

    if (building.id === 'port_warehouse') {
      const last = state.townLife.imports.at(-1);
      const due = state.townLife.nextCargoDay;
      const arrival = day < due ? '下一补给窗口 · 第 ' + due + ' 天'
        : isAdverseWeather(state.weather) ? '海况不佳，商船暂缓靠泊' : '等待靠泊与验货';
      node.append(element('p', 'town-event', arrival));
      if (last) node.append(element('p', 'town-muted', '上次验收 · 第 ' + last.day + ' 天 · ' + last.source));
    }
    dom.townContent.append(node);
  }
}

function guideChapter() {
  const scene = chapter(state);
  if (scene.step === 1) {
    if (!dom.townPanel.open) dom.btnTownPanel.click();
    dom.townPanel.querySelector('[data-town-tab=orders]').click();
    return;
  }
  if (scene.token || state.iris.active || state.worldMapOpen) return;
  if (dom.townPanel.open) dom.townPanel.close();
  if (state.dialogue.open) closeDialogue();
  if (scene.resident) {
    const resident = state.residents.find(r => r.id === scene.resident);
    walkTo(resident.sceneId, { residentId: resident.id });
  } else walkTo('old_pier', { hotspotId: 'lighthouse_log' });
}

function showHarbor() {
  const scene = chapter(state);
  const active = activeCommission(state);
  const hero = card(scene.title, scene.token ? '第一章 · 已完成' : '第一章 · ' + scene.step + ' / 4');
  hero.classList.add('harbor-chapter');
  hero.prepend(element('small', 'harbor-label', '海 雾 来 信'));
  hero.append(element('p', '', scene.hint));
  const button = element('button', 'town-use harbor-next');
  button.type = 'button';
  if (scene.token) {
    const used = state.harbor.usedDay === state.worldClock.dayIndex;
    const full = state.char.hp >= state.char.maxHp && state.char.stamina >= 100;
    hero.append(element('p', 'town-event', scene.token + ' · 每个游戏日一次，恢复 30 生命和 50 耐力。'));
    button.textContent = used ? '明日再用' : full ? '状态已满' : '使用' + scene.token;
    button.disabled = used || full;
    button.addEventListener('click', () => {
      if (useKeepsake(state)) {
        updateHpUI();
        saveGame();
      }
      updateTownPanel(true);
    });
  } else {
    const firstOrder = scene.step === 1 && active;
    button.textContent = firstOrder ? '继续「' + active.title + '」' : scene.action + ' →';
    button.addEventListener('click', firstOrder ? guideOrder : guideChapter);
  }
  hero.append(button);
  dom.townContent.append(hero);

  const log = card('港湾近闻', '最近 12 条');
  log.classList.add('harbor-feed');
  if (!state.harbor.events.length) log.append(element('p', 'town-muted', '每次交货、工坊完工或天气变化，都会记在这里。'));
  for (const line of [...state.harbor.events].reverse()) {
    const row = element('p', 'harbor-line');
    const [when, ...message] = line.split('｜');
    row.append(element('time', '', when), element('span', '', message.join('｜')));
    log.append(row);
  }
  dom.townContent.append(log);
}

function showBag() {
  const node = card('随身物品', getWalletBalance(state.economy, 'player') + ' 风贝');
  node.append(element('p', 'town-muted', '生命 ' + Math.ceil(state.char.hp) + '/' + state.char.maxHp +
    ' · 耐力 ' + Math.ceil(state.char.stamina) + '/100'));
  if (!state.inventory.items.length) node.append(element('p', 'town-muted', '背包是空的。'));
  const active = activeCommission(state);
  if (active) {
    const reserved = Math.min(active.quantity, getItemCount(state.inventory, active.itemId));
    node.append(element('p', 'town-event', '委托预留 · ' + active.item + ' ' + reserved + '/' + active.quantity));
  }
  for (const stack of state.inventory.items) {
    const row = itemRow(stack.itemId, stack.quantity);
    if (stack.itemId === 'windflower_potion' || stack.itemId === 'prepared_meal') {
      const button = element('button', 'town-use', stack.itemId === 'prepared_meal' ? '用餐' : '喝药水');
      button.type = 'button';
      const full = stack.itemId === 'prepared_meal' ? state.char.stamina >= 100 : state.char.hp >= state.char.maxHp;
      if (full) {
        button.disabled = true;
        button.textContent = stack.itemId === 'prepared_meal' ? '耐力已满' : '生命已满';
      }
      button.addEventListener('click', () => {
        if (stack.itemId === 'windflower_potion') {
          usePotion();
        } else if (state.char.stamina >= 100) {
          showToast('耐力已满，可以留着这份热餐。');
        } else if (removeItem(state.inventory, stack.itemId, 1)) {
          state.char.stamina = Math.min(100, state.char.stamina + 55);
          showToast('吃了旅馆热餐，恢复耐力。');
        }
        updateTownPanel(true);
      });
      row.append(button);
    }
    node.append(row);
  }
  dom.townContent.append(node);
}

export function updateTownPanel(force = false) {
  if (!dom.townPanel.open) return;
  const director = state.agentDirector;
  const active = Object.values(director.residents).filter(agent => agent.applied > 0).length;
  dom.townDate.textContent = '第 ' + state.worldClock.dayIndex + ' 天 · ' + getWeatherLabel(state.weather);
  dom.townProvider.textContent = director.connected
    ? director.enabled ? director.model + ' · ' + active + '/' + state.residents.length + ' 位居民已行动' : '已切换为规则日程'
    : '本地规则日程';
  dom.townAgentToggle.hidden = !director.connected;
  dom.townAgentToggle.textContent = director.enabled ? '暂停模型' : '继续模型';
  dom.townAgentToggle.setAttribute('aria-pressed', String(director.enabled));
  if (!force && dom.townContent.contains(document.activeElement)) return;
  if (!force && dom.townContent.matches(':active')) return;
  dom.townContent.replaceChildren();
  if (activeTab === 'residents') showResidents();
  else if (activeTab === 'orders') showOrders();
  else if (activeTab === 'supply') showSupply();
  else if (activeTab === 'harbor') showHarbor();
  else showBag();
}

export function bindTownPanel() {
  try {
    state.agentDirector.enabled = localStorage.getItem(AGENT_PREFERENCE) !== 'false';
  } catch { /* Storage can be disabled by the browser. */ }
  dom.btnChapter.addEventListener('click', guideChapter);
  dom.btnOrderGuide.addEventListener('click', guideOrder);
  dom.btnTownPanel.addEventListener('click', () => {
    if (state.dialogue.open) closeDialogue();
    state.keys.clear();
    state.pointerDown = false;
    state.char.path = [];
    state.char.hasTarget = false;
    state.char.pendingInteract = null;
    state.explorer?.cancel();
    dom.townPanel.showModal();
    updateTownPanel(true);
  });
  dom.btnTownClose.addEventListener('click', () => dom.townPanel.close());
  dom.townPanel.addEventListener('close', () => dom.btnTownPanel.focus());
  const tabs = dom.townPanel.querySelectorAll('[data-town-tab]');
  function selectTab(id) {
    activeTab = id;
    dom.townPanel.scrollTop = 0;
    for (const tab of tabs) tab.setAttribute('aria-pressed', String(tab.dataset.townTab === id));
    updateTownPanel(true);
  }
  for (const button of tabs) button.addEventListener('click', () => selectTab(button.dataset.townTab));
  if (location.hash === '#orders') selectTab('orders');
  if (location.hash === '#harbor') selectTab('harbor');
  dom.townAgentToggle.addEventListener('click', () => {
    const director = state.agentDirector;
    director.enabled = !director.enabled;
    try {
      localStorage.setItem(AGENT_PREFERENCE, String(director.enabled));
    } catch { /* The in-memory preference still applies. */ }
    updateTownPanel();
  });
}

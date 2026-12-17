import { isBuildingOpen } from '../world/queries/buildings.js';
import { BUILDINGS } from '../world/definitions/buildings.js';
import { executeTrade } from '../world/simulation/economy.js';
import { PRODUCTION_RECIPES } from '../world/simulation/production.js';
import { SCENES, SLIME_SPAWNS, TIME_MODES } from '../config/scenes.js';
import { drawPortraitToCanvas } from '../engine/assetLoader.js';
import { audio } from '../engine/audio.js';
import { buildNavGrid, updateSceneRect } from '../engine/nav.js';
import { chapter, chooseSignal, harborRumor, speakForChapter } from '../world/simulation/harbor.js';
import { curScene, dom, showToast, state, tour } from '../state.js';
import { canAddItems, getItemCount, removeItem, transferItems } from '../world/entities/inventory.js';
import { RESOURCE_SPAWNS } from '../world/definitions/resource-spawns.js';
import { RESOURCE_DEFS } from '../world/definitions/resources.js';
import { formatWorldTime } from '../world/simulation/world-clock.js';
import { getWeatherIcon, getWeatherLabel, isAdverseWeather } from '../world/simulation/weather.js';
import { createResourceNode, harvestResourceNode } from '../world/entities/resource-nodes.js';
import { ITEMS } from '../world/definitions/items.js';
import { COMMISSIONS, acceptCommission, activeCommission, commissionAvailable, commissionNews, commissionProgress, spendableCount } from '../world/simulation/commissions.js';
import { saveGame } from './save.js';
import { recordResidentMemory, RuleScheduleBrain } from './residents.js';

export function startSceneTransition(targetSceneId, customSpawn = null) {
  if (state.iris.active) return;
  const sc = curScene();
  const matchedPortal = sc.portals.find(p => p.targetScene === targetSceneId);
  const fallbackSpawn = targetSceneId === 'town'
    ? SCENES.town.spawnFromCoast
    : (targetSceneId === 'coast' ? SCENES.coast.spawnFromTown : null);
  const targetSpawn = customSpawn || matchedPortal?.targetSpawn || fallbackSpawn;
  if (!SCENES[targetSceneId] || !targetSpawn) {
    throw new Error(`Cannot transition from ${sc.id} to ${targetSceneId}: no destination portal or spawn.`);
  }
  state.iris = { active: true, phase: 'closing', progress: 0, targetScene: targetSceneId, targetSpawn };
  state.char.path = [];
  state.char.hasTarget = false;
  state.char.pendingInteract = null;
  audio.playDash();
}

export function initSceneAtmospherePoints() {
  const sc = curScene();
  state.waterSparkles = [];
  for (const wz of (sc.waterZones || [])) {
    const count = wz.density || 12;
    for (let i = 0; i < count; i++) {
      state.waterSparkles.push({
        x: wz.x0 + Math.random() * (wz.x1 - wz.x0),
        y: wz.y0 + Math.random() * (wz.y1 - wz.y0),
        phase: Math.random() * Math.PI * 2,
        speed: 1.6 + Math.random() * 2.2,
        size: 0.7 + Math.random() * 0.9
      });
    }
  }
  if (sc.wellSparkle) {
    for (let i = 0; i < 6; i++) {
      state.waterSparkles.push({
        well: true,
        x: sc.wellSparkle.x + (Math.random() - 0.5) * sc.wellSparkle.rx * 1.4,
        y: sc.wellSparkle.y + (Math.random() - 0.5) * sc.wellSparkle.ry * 1.4,
        phase: Math.random() * Math.PI * 2,
        speed: 2.0 + Math.random() * 1.8,
        size: 0.65
      });
    }
  }
  state.portalMotes = Array.from({ length: 10 }, () => ({
    offsetX: (Math.random() - 0.5) * 0.045,
    age: Math.random() * 1.4,
    maxAge: 1.1 + Math.random() * 0.7,
    speed: 0.028 + Math.random() * 0.022
  }));
}

export function applySceneSwitch(sceneId, spawnPos) {
  state.currentSceneId = sceneId;
  state.char.x = spawnPos.x;
  state.char.y = spawnPos.y;
  state.char.vx = 0;
  state.char.vy = 0;
  state.char.z = 0;
  state.char.vz = 0;
  state.char.isMoving = false;
  state.char.path = [];
  state.char.hasTarget = false;
  state.char.pendingInteract = null;
  state.char.nearInteract = null;
  state.char.targetX = spawnPos.x;
  state.char.targetY = spawnPos.y;
  state.cam.x = spawnPos.x;
  state.cam.y = spawnPos.y;
  state.cam.lookX = 0;
  state.cam.lookY = 0;
  state.ripples = [];
  state.particles = [];
  state.afterimages = [];
  state.skillWaves = [];
  state.slashArcs = [];
  state.landingRings = [];
  state.expOrbs = [];
  state.rainSplashes = [];
  state.lightningAlpha = 0;
  buildNavGrid();
  updateSceneRect();
  initSceneAtmospherePoints();
  updateTimeHeaderUI();
  updateQuestUI();
  updateQuickWarpUI();
  showToast(`已抵达：${curScene().name}`);
}

export function updateQuickWarpUI() {
  const scene = curScene();
  const exit = scene.type === 'interior' ? scene.portals.find(portal => portal.kind === 'exit') : null;
  dom.btnQuickWarp.textContent = exit
    ? `🚪 ${exit.prompt}`
    : (state.currentSceneId === 'coast' ? '🗺️ 前往风车广场' : '🗺️ 返回风吟海岸');
  dom.btnQuickWarp.title = exit ? '离开当前建筑并返回室外' : '快速切换室外区域';
}

export function updateTimeHeaderUI() {
  const m = TIME_MODES[state.timeIndex];
  dom.timeClock.textContent = formatWorldTime(state.worldClock);
  dom.timeLoc.textContent = `${curScene().name} · 第${state.worldClock.dayIndex}日 · ${m.label}`;
  dom.timeIcon.textContent = state.weather === 'clear' ? m.icon : getWeatherIcon(state.weather);
  dom.timeRate.textContent = '×' + state.worldClock.timeScale;
  dom.btnTimeCycle.title = '切换世界时间流速（游戏分钟/现实秒）';
  dom.btnWeather.textContent = getWeatherIcon(state.weather) + ' ' + getWeatherLabel(state.weather);
  dom.btnWeather.classList.toggle('active', isAdverseWeather(state.weather));
}

export function updateHpUI() {
  const c = state.char;
  const pct = Math.max(0, Math.min(100, (c.hp / c.maxHp) * 100));
  const trailPct = Math.max(pct, Math.min(100, (c.hpTrail / c.maxHp) * 100));
  dom.hudHpFill.style.width = `${pct}%`;
  dom.hudHpTrail.style.width = `${trailPct}%`;
  dom.hudHpFill.classList.toggle('low', pct <= 35);
  dom.hudHpText.textContent = `${Math.ceil(c.hp)}/${c.maxHp}`;
  dom.potionCount.textContent = getItemCount(state.inventory, 'windflower_potion');
}

export function updateExpUI() {
  const c = state.char;
  dom.hudLevel.textContent = 'Lv. ' + c.level;
  dom.hudExpFill.style.width = Math.min(100, (c.exp / c.maxExp) * 100) + '%';
  dom.hudExpFill.title = c.exp + ' / ' + c.maxExp + ' EXP';
}

export function gainExperience(amount) {
  if (!Number.isFinite(amount) || amount <= 0) return 0;
  const c = state.char;
  if (c.level >= 99) {
    c.exp = c.maxExp;
    updateExpUI();
    return 0;
  }

  c.exp += amount;
  let levelsGained = 0;
  while (c.exp >= c.maxExp && c.level < 99) {
    c.exp -= c.maxExp;
    c.level += 1;
    c.maxExp = Math.ceil(c.maxExp * 1.15);
    c.maxHp += 5;
    c.hp = Math.min(c.maxHp, c.hp + 25);
    c.hpTrail = Math.max(c.hpTrail, c.hp);
    c.stamina = 100;
    levelsGained += 1;
  }

  if (c.level >= 99) c.exp = Math.min(c.exp, c.maxExp);
  if (levelsGained > 0) {
    c.levelUpTimer = 2.2;
    state.floatingTexts.push({
      x: c.x,
      y: c.y - 0.18,
      text: '升级！Lv.' + c.level,
      color: '#fde68a',
      size: 18,
      age: 0,
      maxAge: 1.8
    });
    audio.playChime([659.25, 783.99, 987.77, 1318.5]);
    showToast('等级提升！ASTRA 达到 Lv.' + c.level, 2200);
  }

  updateHpUI();
  updateExpUI();
  return levelsGained;
}

export function updateQuestUI() {
  const j = state.journal;
  const order = activeCommission(state);
  const story = chapter(state);
  dom.btnChapter.hidden = !!order || !!tour || story.step === 5;
  dom.btnChapter.textContent = story.step === 1 ? '初到风车港 · 接第一单  ›' : '海雾来信 · ' + story.action + '  ›';
  dom.btnOrderGuide.hidden = !order;
  if (order) {
    const progress = commissionProgress(state, order);
    const closed = !isBuildingOpen(order.building, TIME_MODES[state.timeIndex].id);
    dom.btnOrderGuide.textContent = (progress.ready ? (closed ? '已打烊 · ' : '交货 · ') + order.desk :
      (progress.source ? '前往采集 · ' : '再生 ' + progress.wait + ' 分钟 · ') +
      order.item + ' ' + progress.count + '/' + order.quantity) + '  ›';
  }
  dom.questTitle.textContent = '旅人手记 · 海湾听闻';
  dom.questList.replaceChildren();

  const addRow = (label, count, done = false) => {
    const row = document.createElement('div');
    row.className = done ? 'quest-item done' : 'quest-item';
    const labelNode = document.createElement('span');
    labelNode.textContent = '• ' + label;
    const countNode = document.createElement('span');
    countNode.className = 'quest-count';
    countNode.textContent = count;
    row.append(labelNode, countNode);
    dom.questList.appendChild(row);
  };

  if (!j.metLina && !j.metHorn) {
    addRow('海雾来信', story.title);
  }

  const nearby = state.residents.filter(res => res.sceneId === state.currentSceneId);
  if (nearby.length) addRow('此处居民', nearby.map(res => res.shortName).join('、'));
  else addRow('打开小镇手记，查看居民去向', '◇');

  if (order) {
    const { count, ready } = commissionProgress(state, order);
    addRow(ready ? '交货 · ' + order.desk : order.title, order.item + ' ' + count + '/' + order.quantity, ready);
  } else if (j.favorStatus === 'offered') {
    addRow('找莉娜换药水', '风铃草 1 株起');
  }
  if (!state.explorer?.active && j.slimesDefeated > 0) {
    const count = state.slimes.filter(s => !s.alive).length;
    addRow('海岸见闻 · 史莱姆', count + '/' + state.slimes.length, count === state.slimes.length);
  }
}

export function resetQuestAndEntities(coastOnly = false) {
  if (coastOnly) {
    // Keep the references used by active paths and 3D pickups.
    for (const node of state.resourceNodes) {
      if (node.sceneId !== 'coast') continue;
      node.collected = false;
      node.regrowRemaining = null;
    }
  } else {
    state.resourceNodes = RESOURCE_SPAWNS.map(spawn => createResourceNode(spawn.resourceId, spawn));
  }
  state.slimes = SLIME_SPAWNS.map(s => ({
    ...s, entityType: 'creature', speciesId: 'slime', sceneId: 'coast', hp: 60, maxHp: 60, alive: true,
    vx: 0, vy: 0, hopTimer: Math.random() * 1.4, hopPhase: 0,
    hitFlash: 0, aiState: 'patrol', aiTimer: 0, aggro: false, lungeDirX: 0, lungeDirY: 0
  }));
  state.expOrbs = [];
  updateQuestUI();
}

export function renderDialogueLine() {
  const d = state.dialogue, line = d.script[d.index];
  if (!line) { closeDialogue(); return; }
  dom.speakerTag.textContent = line.speaker;
  dom.portraitLeft.className = 'portrait-slot' + (line.showLeft ? ' visible ' + (line.side === 'left' ? 'active' : 'dimmed') : '');
  dom.portraitRight.className = 'portrait-slot' + (line.showRight ? ' visible ' + (line.side === 'right' ? 'active' : 'dimmed') : '');
  dom.dialogueBody.textContent = line.text.slice(0, d.shownChars);
  const isLast = d.index === d.script.length - 1, finished = d.shownChars >= line.text.length;
  dom.dialogueChoices.replaceChildren();

  if (isLast && finished && d.choices.length > 0 && !d.isThinking) {
    dom.dialogueHint.textContent = d.residentId ? '可选择回复或下方自由输入' : '请选择';
    d.choices.forEach(ch => {
      const btn = document.createElement('button');
      btn.className = 'choice-btn' + (ch.gold ? ' gold' : '');
      btn.type = 'button';
      btn.textContent = ch.label;
      btn.addEventListener('click', (e) => { e.stopPropagation(); ch.action(); });
      dom.dialogueChoices.appendChild(btn);
    });
  } else {
    dom.dialogueHint.textContent = d.isThinking ? '对方正在思考…' : (finished ? '点击 / Space / F 继续' : '点击跳过打字');
  }
}

export function openDialogue(script, choices = [], npcAssetKey = null, residentId = null) {
  state.dialogue = {
    open: true,
    script,
    index: 0,
    shownChars: 0,
    charTimer: 0,
    choices,
    npcKey: npcAssetKey,
    residentId,
    isThinking: false
  };
  if (npcAssetKey && state.assets[npcAssetKey]) {
    drawPortraitToCanvas(dom.portraitRightCanvas, state.assets[npcAssetKey].canvas, 0.62);
  }
  state.char.path = [];
  state.char.hasTarget = false;
  state.char.pendingInteract = null;
  dom.dialogueWrap.classList.add('open');
  dom.dialogueChatForm.classList.toggle('visible', Boolean(residentId));
  if (dom.dialogueChatInput) dom.dialogueChatInput.value = '';
  renderDialogueLine();
}

function formatInventory(inventory) {
  if (inventory.items.length === 0) return '空';
  return inventory.items.map(stack => ITEMS[stack.itemId].name + ' ×' + stack.quantity).join('、');
}

export function openBuildingStorage(building, workstation) {
  const storage = state.inventories.buildings[building.id];
  if (!storage) throw new Error('Missing building inventory: ' + building.id);
  const choices = [];
  const recipe = Object.values(PRODUCTION_RECIPES).find(item => item.buildingId === building.id);
  const stillOpen = () => {
    if (isBuildingOpen(building, TIME_MODES[state.timeIndex].id)) return true;
    closeDialogue();
    showToast(building.opening.closedMessage);
    return false;
  };
  for (const [id, needed] of Object.entries(recipe?.inputs || {})) {
    const count = Math.min(needed, spendableCount(state, id));
    if (!count) continue;
    choices.push({
      label: '捐给工位 ' + ITEMS[id].name + ' ×' + count,
      action: () => {
        if (!stillOpen()) return;
        if (count > spendableCount(state, id) || !transferItems(state.inventory, storage, id, count)) {
          showToast('材料不足或工位已满。');
          return;
        }
        openBuildingStorage(building, workstation);
      }
    });
  }
  const products = { flour: 9, repair_tools: 24, windflower_potion: 15 };
  for (const id of Object.keys(recipe?.outputs || {})) {
    const unitPrice = products[id];
    if (!unitPrice || !getItemCount(storage, id)) continue;
    choices.push({
      label: '购买 ' + ITEMS[id].name + ' ×1 · ' + unitPrice + ' 风贝',
      action: () => {
        if (!stillOpen()) return;
        const trade = executeTrade(state.economy, {
          buyerWalletId: 'player', sellerWalletId: storage.id,
          buyerInventory: state.inventory, sellerInventory: storage,
          itemId: id, quantity: 1, unitPrice, context: state.worldClock
        });
        closeDialogue();
        updateHpUI();
        showToast(trade ? '买到了' + ITEMS[id].name : '请检查库存、余额和背包空间。');
      }
    });
  }
  choices.push({ label: choices.length ? '完成' : '关闭', action: closeDialogue });
  const text = [
    workstation.workstation.description,
    '',
    '玩家背包（' + state.inventory.items.length + '/' + state.inventory.slotCapacity + '格）：' + formatInventory(state.inventory),
    building.name + '库存（' + storage.items.length + '/' + storage.slotCapacity + '格）：' + formatInventory(storage),
    '',
    '这里的库存归店铺所有。捐出的原料会用于生产。'
  ].join('\n');
  openDialogue([{
    speaker: building.name + ' · ' + workstation.workstation.name,
    side: 'left',
    showLeft: true,
    showRight: false,
    text
  }], choices);
}

export function closeDialogue() {
  state.dialogue.open = false;
  state.dialogue.residentId = null;
  state.dialogue.isThinking = false;
  dom.dialogueWrap.classList.remove('open');
  dom.dialogueChatForm.classList.remove('visible');
  if (dom.dialogueChatInput) dom.dialogueChatInput.blur();
}

export function advanceDialogue() {
  const d = state.dialogue;
  if (!d.open || d.isThinking) return;
  const line = d.script[d.index];
  if (d.shownChars < line.text.length) { d.shownChars = line.text.length; renderDialogueLine(); return; }
  if (d.index < d.script.length - 1) { d.index++; d.shownChars = 0; renderDialogueLine(); }
  else if (d.choices.length === 0 && !d.residentId) closeDialogue();
}

function exchangeFlowersWithLina(res) {
  const basket = state.inventories.residents.lina;
  const gained = Math.min(3, spendableCount(state, 'windflower'), getItemCount(basket, 'windflower_potion'));
  if (gained <= 0) return;
  if (!canAddItems(state.inventory, 'windflower_potion', gained) || !canAddItems(basket, 'windflower', gained)) {
    showToast('背包空间不足，先整理药水再来兑换。', 2200);
    return;
  }

  transferItems(state.inventory, basket, 'windflower', gained);
  transferItems(basket, state.inventory, 'windflower_potion', gained);
  state.journal.favorStatus = 'helped';
  const c = state.char;
  gainExperience(25);
  saveGame();
  updateHpUI();
  updateQuestUI();
  recordResidentMemory(res, `ASTRA 帮忙采来了 ${gained} 株风铃草，送了ta几瓶药水。`);
  audio.playChime([523.25, 659.25, 783.99, 1046.5]);
  state.floatingTexts.push({ x: c.x, y: c.y - 0.15, text: `+${gained} 风铃草药水`, color: '#fde68a', size: 17, age: 0, maxAge: 1.6 });

  openDialogue([
    {
      speaker: res.name, side: 'right', showLeft: true, showRight: true,
      text: `太感谢啦！这几株发光风铃草品质真好，我把新熬好的 ${gained} 瓶风铃草药水装给你，散步累了记得按 [Q] 喝一瓶！`
    }
  ], [{ label: '谢谢莉娜', action: closeDialogue }], res.assetKey, res.id);
}

export function takeCommission(order, resident) {
  if (!acceptCommission(state, order.buildingId)) return false;
  recordResidentMemory(resident, 'ASTRA 答应送来' + order.item + ' ×' + order.quantity + '，还没交货。');
  resident.decisionTimer = 0;
  saveGame();
  updateQuestUI();
  return true;
}

export function readSignalLog() {
  if (state.harbor.stage !== 'log') return false;
  const options = [['light', '循灯光 · 请巴顿试灯'], ['tide', '听潮声 · 请芬恩辨音']].map(([route, label]) => ({
    label, action() {
      if (!chooseSignal(state, route)) return;
      saveGame();
      closeDialogue();
      updateQuestUI();
      showToast('线索已记下 · ' + chapter(state).action);
    }
  }));
  options.push({ label: '暂时合上日志', action: closeDialogue });
  openDialogue([{ speaker: '旧港 · 灯塔航海日志', side: 'left', showLeft: true, showRight: false,
    text: '「雾起的第三夜，我们收到两种问候。灯光一长两短，螺哨两短一长。」\n纸上的针孔正好叠成一颗星。页缝里落下一片白螺壳。你想用哪种方式回信？' }], options);
  return true;
}

function commissionChoices(res, choices) {
  const story = chapter(state);
  if (story.resident === res.id) {
    choices.unshift({ label: '海雾来信 · ' + story.question, gold: true, action() {
      if (!state.dialogue.open || state.dialogue.residentId !== res.id) return;
      const result = speakForChapter(state, res);
      if (!result) return;
      recordResidentMemory(res, result.note);
      if (result.ending) {
        gainExperience(60);
        audio.playChime(state.harbor.route === 'light' ? [392, 523, 659] : [659, 523, 392]);
      }
      saveGame();
      updateQuestUI();
      const footer = result.ending ? '\n\n第一章完 · 经验 +60 · 在手记「港湾」使用' + chapter(state).token : '';
      openDialogue([{ speaker: res.name, side: 'right', showLeft: true, showRight: true,
        text: result.answer + footer }], [{ label: result.ending ? '收好信物' : '去旧港看看', action: closeDialogue }], res.assetKey, res.id);
    }});
  }
  const rumor = harborRumor(state, res.id);
  if (rumor) choices.splice(-1, 0, { label: '听听街坊的消息', action: () =>
    openDialogue([{ speaker: res.name, side: 'right', showLeft: true, showRight: true, text: rumor }],
      [{ label: '我记住了', action: closeDialogue }], res.assetKey, res.id) });

  const order = COMMISSIONS.find(candidate => candidate.residentId === res.id);
  if (!order) return choices;
  const ask = {
    label: '聊聊委托 · ' + order.title,
    action() {
      const options = [{ label: '知道了', action: closeDialogue }];
      if (!activeCommission(state) && commissionAvailable(state, order)) {
        options.unshift({
          label: '接取委托 · ' + order.item + ' ×' + order.quantity + ' · ' + order.total + ' 风贝',
          gold: true,
          action() {
            closeDialogue();
            showToast(takeCommission(order, res)
              ? '已接取「' + order.title + '」· 点右上角委托进度寻路'
              : '委托状态已变化，请在手记中查看。');
          }
        });
      }
      openDialogue([{ speaker: res.name, side: 'right', showLeft: true, showRight: true,
        text: commissionNews(state, res.id) }], options, res.assetKey, res.id);
    }
  };
  return [...choices.slice(0, -1), ask, choices.at(-1)];
}

export function talkToResident(res) {
  if (!res) return;
  const isRain = state.weather === 'rain';
  const timeLabel = TIME_MODES[state.timeIndex].label;
  const other = state.residents.find(r => r.id !== res.id);

  if (res.id === 'lina') {
    const firstMeet = !state.journal.metLina;
    state.journal.metLina = true;
    recordResidentMemory(res, `${timeLabel}在${curScene().name}与 ASTRA 打了招呼。`);
    updateQuestUI();

    const collectedCount = spendableCount(state, 'windflower');
    let greeting;
    if (firstMeet) {
      greeting = '你醒啦！刚才我在海岸浅滩采草药时，发现你被外海漂来的银白海雾冲到了岸边。别担心，风车港是个很安稳的地方，先在这里慢慢休养吧。';
    } else if (isRain) {
      greeting = '雨下起来了呢，幸好躲在屋檐下没有淋湿药篮。风吟海岸这会儿风大，你在外面散步也多注意保暖哦。';
    } else if (timeLabel === '星夜') {
      greeting = '夜里的风声比白天更温柔呢。许愿石井边的灯光很让人安心，有什么想聊的随时告诉我。';
    } else {
      greeting = `哈喽 ASTRA，我这会儿正在${curScene().name}${res.activity}。海岸的风铃草开得正亮，随便逛逛还是聊聊天都可以哦。`;
    }

    const choices = [];
    const reserved = getItemCount(state.inventory, 'windflower') - collectedCount;
    if (reserved) greeting += '\n我替你留着委托要用的 ' + reserved + ' 株草。交货请送到温室的种植床。';
    const exchangeCount = Math.min(3, collectedCount, getItemCount(state.inventories.residents.lina, 'windflower_potion'));
    if (exchangeCount > 0) {
      choices.push({
        label: `把 ${exchangeCount} 株风铃草交给她（换 ${exchangeCount} 瓶药水）`,
        gold: true,
        action: () => exchangeFlowersWithLina(res)
      });
    }
    if (state.journal.favorStatus === 'none' && !activeCommission(state) && !exchangeCount) {
      choices.push({
        label: '问问风铃草怎么换药水',
        gold: true,
        action: () => {
          state.journal.favorStatus = 'offered';
          updateQuestUI();
          recordResidentMemory(res, '告诉 ASTRA 可以用多余的风铃草换药水。');
          openDialogue([{
            speaker: res.name, side: 'right', showLeft: true, showRight: true,
            text: '一株风铃草可以找我换一瓶药水，换完就要等我补货了。接了温室的委托，记得把预留的草送到种植床。'
          }], [{ label: '好，我顺路看看', action: closeDialogue }], res.assetKey, res.id);
        }
      });
    }
    choices.push({
      label: '聊聊海雾与失忆的事',
      action: () => openDialogue([
        { speaker: 'ASTRA', side: 'left', showLeft: true, showRight: true, text: '我只记得蓝色斗篷、木杖和这把长剑，对那场海雾之前的事完全没有印象……' },
        { speaker: res.name, side: 'right', showLeft: true, showRight: true, text: '这半个月外海一直飘着银白海雾，很多船也停在了旧港。记忆急不来的，不妨先去广场找霍恩大叔聊聊，他在镇里消息最灵通啦。' }
      ], [{ label: '嗯，我去镇里逛逛', action: closeDialogue }], res.assetKey, res.id)
    });
    choices.push({ label: '先到处走走', action: closeDialogue });

    openDialogue([{ speaker: res.name, side: 'right', showLeft: true, showRight: true, text: greeting }], commissionChoices(res, choices), res.assetKey, res.id);
  } else if (res.id === 'horn') {
    const firstMeet = !state.journal.metHorn;
    state.journal.metHorn = true;
    recordResidentMemory(res, `${timeLabel}在${curScene().name}与 ASTRA 聊天。`);
    updateQuestUI();

    let greeting;
    if (firstMeet) {
      greeting = '欢迎来到风车港，年轻的旅人！听莉娜说你是从海雾里搁浅上岸的？别拘束，这儿虽然是个小海滨镇，但集市、石井、旅馆什么都有，我在广场的摊子上给新来的旅人留了一瓶药水，白天来领吧！';
    } else if (isRain) {
      greeting = '哈哈，这阵海岸骤雨来得真痛快！我把果筐挪到屋檐下了，你要不要也歇歇脚聊几句？';
    } else {
      greeting = `早呀 ASTRA！今天风车转得真稳，我正${res.activity}呢。在海湾逛得还习惯吗？`;
    }

    const otherLoc = other ? `${other.name}这会儿应该在「${SCENES[other.sceneId]?.name}」${other.activity}。` : '';
    const choices = [];
    if (!state.journal.hornGift && state.currentSceneId === 'town' &&
        Math.hypot(res.x - SCENES.town.pois.market_stall.x, res.y - SCENES.town.pois.market_stall.y) < 0.1) {
      choices.push({
        label: '领取旅人见面礼 · 药水一瓶',
        gold: true,
        action: () => {
          closeDialogue();
          if (state.journal.hornGift || !isBuildingOpen(BUILDINGS.horn_shop, TIME_MODES[state.timeIndex].id)) {
            showToast('请在杂货摊营业时领取一次见面礼。');
            return;
          }
          if (!transferItems(state.inventories.buildings.horn_shop, state.inventory, 'windflower_potion', 1)) {
            showToast('请确认货架有药水且背包有空间。');
            return;
          }
          state.journal.hornGift = true;
          updateHpUI();
          audio.playChime([523.25, 659.25, 1046.5]);
          recordResidentMemory(res, '送给 ASTRA 一瓶药水作为见面礼。');
          showToast('收到了霍恩的见面礼 · 风铃草药水 ×1');
        }
      });
    }
    choices.push(
      {
        label: '打听小镇近况与大家去向',
        action: () => openDialogue([{
          speaker: res.name, side: 'right', showLeft: true, showRight: true,
          text: `外海白雾还没散，不过镇上日子依然悠闲得很！${otherLoc} 码头上可以看渔民收笼，沿街过去还有海风旅馆的热餐。`
        }], [{ label: '听起来真惬意', action: closeDialogue }], res.assetKey, res.id)
      },
      {
        label: '聊聊八十年的大风车',
        action: () => openDialogue([{
          speaker: res.name, side: 'right', showLeft: true, showRight: true,
          text: '山坡上的大风车已经转动八十多年啦！每逢星夜，民居窗户和路灯亮起暖黄的光，在许愿石井边吹海风最舒服了。'
        }], [{ label: '回头见', action: closeDialogue }], res.assetKey, res.id)
      },
      { label: '先去逛逛', action: closeDialogue }
    );

    openDialogue([{ speaker: res.name, side: 'right', showLeft: true, showRight: true, text: greeting }], commissionChoices(res, choices), res.assetKey, res.id);
  } else {
    const firstMeet = !res.hasMetPlayer;
    res.hasMetPlayer = true;
    recordResidentMemory(res, timeLabel + '在' + curScene().name + '与 ASTRA 见面。');
    const persona = res.def.persona;
    const greeting = firstMeet
      ? '你好，ASTRA。我是' + res.shortName + '。' + persona.bio
      : '又见面了，ASTRA。我正在' + res.activity + '，有什么想聊的吗？';
    const choices = [
      {
        label: '了解我的工作',
        action: () => openDialogue([{
          speaker: res.name, side: 'right', showLeft: true, showRight: true, text: persona.bio
        }], [{ label: '明白了', action: closeDialogue }], res.assetKey, res.id)
      },
      {
        label: '聊聊我的兴趣',
        action: () => openDialogue([{
          speaker: res.name, side: 'right', showLeft: true, showRight: true,
          text: '我平时最喜欢聊' + persona.favoriteTopics.join('、') + '。'
        }], [{ label: '下次再聊', action: closeDialogue }], res.assetKey, res.id)
      },
      { label: '先不打扰了', action: closeDialogue }
    ];
    openDialogue([{ speaker: res.name, side: 'right', showLeft: true, showRight: true, text: greeting }], commissionChoices(res, choices), res.assetKey, res.id);
  }
}

export async function handleFreeChatSubmit(rawText) {
  const text = (rawText || '').trim();
  const d = state.dialogue;
  if (!text || !d.open || !d.residentId || d.isThinking) return;

  const res = state.residents.find(r => r.id === d.residentId);
  if (!res) return;

  if (dom.dialogueChatInput) dom.dialogueChatInput.value = '';
  recordResidentMemory(res, `ASTRA 说：「${text}」`);

  d.isThinking = true;
  d.script = [{ speaker: res.name, side: 'right', showLeft: true, showRight: true, text: '……' }];
  d.index = 0;
  d.shownChars = 2;
  d.choices = [];
  renderDialogueLine();

  let reply = '';
  try {
    const perception = (res.brain.perceive || RuleScheduleBrain.perceive)(res);
    reply = await res.brain.respondToChat(res, text, perception);
  } catch (err) {
    console.warn('[Dialogue] respondToChat failed:', err);
    reply = '抱歉，海风太大我刚才走神了，能再说一遍吗？';
  }

  if (state.dialogue !== d || !d.open || d.residentId !== res.id) return;

  const finalReply = String(reply || '嗯，我记下了。');
  recordResidentMemory(res, `${res.shortName} 回复：「${finalReply}」`);
  d.isThinking = false;
  d.script = [{ speaker: res.name, side: 'right', showLeft: true, showRight: true, text: finalReply }];
  d.index = 0;
  d.shownChars = 0;
  d.choices = commissionChoices(res, [{ label: '结束对话', action: closeDialogue }]);
  renderDialogueLine();
}

export function usePotion() {
  audio.unlock();
  const c = state.char;
  if (getItemCount(state.inventory, 'windflower_potion') <= 0) { showToast('药水已用完！可前往风车广场的杂货摊购买', 2200); return; }
  if (c.hp >= c.maxHp) { showToast('当前生命值已满', 1400); return; }
  removeItem(state.inventory, 'windflower_potion', 1);
  c.actionName = 'drink';
  c.actionDuration = 0.58;
  c.actionTimer = 0.58;
  const healAmount = ITEMS.windflower_potion.effect.amount;
  const heal = Math.min(healAmount, c.maxHp - c.hp);
  c.hp = Math.min(c.maxHp, c.hp + healAmount);
  c.hpTrail = Math.max(c.hpTrail, c.hp);
  updateHpUI();
  audio.playChime([659.25, 880, 1318.5]);
  state.floatingTexts.push({ x: c.x, y: c.y - 0.13, text: `+${Math.round(heal)} HP`, color: '#4ade80', size: 17, age: 0, maxAge: 1.2 });
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    state.particles.push({ x: c.x, y: c.y - 0.05, vx: Math.cos(a) * 0.06, vy: -0.05 - Math.random() * 0.04, size: 3.5, age: 0, maxAge: 0.65, type: 'wind_petal', rot: a });
  }
}

export function collectResourceNode(node) {
  if (node.collected) return showToast('这里已被采过，请稍后再来。');
  const definition = RESOURCE_DEFS[node.resourceId];
  const gained = harvestResourceNode(node, state.inventory, state.weatherState);
  if (gained === 0) {
    showToast('背包已满，无法' + definition.actionLabel + '。', 1800);
    return;
  }
  state.char.actionName = 'gather';
  state.char.actionDuration = 0.55;
  state.char.actionTimer = 0.55;
  if (node.resourceId === 'windflower_patch') {
    state.journal.flowersCollected += gained;
  }
  updateQuestUI();
  audio.playChime();
  state.floatingTexts.push({
    x: node.x,
    y: node.y - 0.06,
    text: '+' + gained + ' ' + ITEMS[definition.itemId].name,
    color: definition.color,
    size: 15,
    age: 0,
    maxAge: 1.3
  });
}

import { updateEntityDirection } from '../engine/animator.js';
import { audio } from '../engine/audio.js';
import { getDepthScale, pointInPolygon } from '../engine/nav.js';
import { curScene, showToast, state } from '../state.js';
import { TIME_MODES } from '../config/scenes.js';
import { getBuildingForHotspot, getBuildingForPortal, getWorkstationForHotspot, isBuildingOpen } from '../world/queries/buildings.js';
import { getItemCount } from '../world/entities/inventory.js';
import { startProductionJob } from '../world/simulation/production.js';
import { executeTrade, getWalletBalance } from '../world/simulation/economy.js';
import { ITEMS } from '../world/definitions/items.js';
import { activeCommission, deliverCommission, deliveryBlocker, spendableCount } from '../world/simulation/commissions.js';
import { recordResidentMemory } from './residents.js';
import { harborEvent } from '../world/simulation/harbor.js';
import { saveGame } from './save.js';
import {
  advanceDialogue,
  gainExperience,
  collectResourceNode,
  closeDialogue,
  openBuildingStorage,
  readSignalLog,
  openDialogue,
  startSceneTransition,
  talkToResident,
  updateHpUI,
  updateQuestUI
} from './dialogue.js';

export function update8Direction(dx, dy) {
  updateEntityDirection(state.char, dx, dy, 0, 0);
}

export function spawnFootParticles(nx, ny, ds, burst = 2) {
  const sc = curScene();
  const isRain = state.weather === 'rain' && sc.type !== 'interior';
  let surface = sc.surfaceDefault;
  if (sc.dirtPoly.length && pointInPolygon(nx, ny, sc.dirtPoly)) surface = 'dirt';
  if (isRain) surface = 'water';

  for (let i = 0; i < burst; i++) {
    state.particles.push({
      x: nx + (Math.random() - 0.5) * 0.014 * ds,
      y: ny + (Math.random() - 0.5) * 0.005,
      vx: (Math.random() - 0.5) * (isRain ? 0.045 : 0.025) * ds,
      vy: -(isRain ? 0.024 + Math.random() * 0.02 : 0.01 + Math.random() * 0.016) * ds,
      size: (isRain ? 2.0 + Math.random() * 1.8 : 2.2 + Math.random() * 2.8) * ds,
      age: 0,
      maxAge: isRain ? 0.34 + Math.random() * 0.14 : 0.42 + Math.random() * 0.2,
      type: isRain ? 'water' : (surface === 'grass' ? (Math.random() < 0.35 ? 'petal' : 'grass') : 'dust'),
      rot: Math.random() * Math.PI * 2
    });
  }
  return surface;
}

export function damagePlayer(amount, fromX, fromY) {
  const c = state.char;
  if (c.invulnTimer > 0 || c.dashInvulnTimer > 0 || state.dialogue.open || state.iris.active) return;

  c.hpTrailDelay = 0.35;
  c.hp = Math.max(0, c.hp - amount);
  c.invulnTimer = 1.1;
  c.hitFlashTimer = 0.2;

  const dx = c.x - fromX, dy = c.y - fromY, d = Math.hypot(dx, dy) || 0.01;
  c.vx = (dx / d) * 0.25;
  c.vy = (dy / d) * 0.18;
  state.cam.trauma = Math.min(1.0, state.cam.trauma + 0.58);
  audio.playPlayerHurt();
  updateHpUI();
  state.floatingTexts.push({ x: c.x, y: c.y - 0.13, text: `-${amount}`, color: '#f87171', size: 17, age: 0, maxAge: 1.0 });

  if (c.hp <= 0) {
    c.hp = c.maxHp;
    c.hpTrail = c.maxHp;
    c.stamina = 100;
    const sp = curScene().spawnDefault;
    c.x = sp.x; c.y = sp.y; c.path = []; c.hasTarget = false;
    updateHpUI();
    showToast('生命值归零！已在场景入口处安全恢复满血', 3000);
  }
}

export function triggerPerfectDodge(sl) {
  const c = state.char;
  if (c.perfectDodgedThisDash) return;
  c.perfectDodgedThisDash = true;
  c.stamina = Math.min(100, c.stamina + 18);
  state.hitStopTimer = 0.055;
  state.cam.trauma = Math.min(1.0, state.cam.trauma + 0.28);
  audio.playPerfectDodge();
  state.floatingTexts.push({ x: c.x, y: c.y - 0.15, text: '闪避! +18耐', color: '#67e8f9', size: 16, age: 0, maxAge: 1.0 });
  state.landingRings.push({ x: c.x, y: c.y, age: 0, maxAge: 0.42, color: 'rgba(103, 232, 249, 0.9)' });
  if (sl) {
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      state.particles.push({ x: c.x, y: c.y - 0.04, vx: Math.cos(a) * 0.09, vy: Math.sin(a) * 0.05, size: 3, age: 0, maxAge: 0.4, type: 'wind_petal', rot: a });
    }
  }
}

export function damageSlime(sl, dmg, isCrit, knockForce) {
  sl.hp = Math.max(0, sl.hp - dmg);
  sl.hitFlash = 0.16;
  sl.aggro = true;
  const dx = sl.x - state.char.x, dy = sl.y - state.char.y, d = Math.hypot(dx, dy) || 0.01;
  sl.vx = (dx / d) * knockForce;
  sl.vy = (dy / d) * knockForce * 0.7;
  state.hitStopTimer = isCrit ? 0.048 : 0.032;
  state.cam.trauma = Math.min(1.0, state.cam.trauma + (isCrit ? 0.58 : 0.36));
  audio.playSlimeHit(isCrit);
  state.floatingTexts.push({
    x: sl.x, y: sl.y - 0.07,
    text: isCrit ? `CRIT ${dmg}!` : `-${dmg}`,
    color: isCrit ? '#fde047' : '#ffffff',
    size: isCrit ? 18 : 14, age: 0, maxAge: 0.95
  });

  // Impact spark burst
  for (let i = 0; i < (isCrit ? 10 : 5); i++) {
    const a = Math.random() * Math.PI * 2;
    const spd = 0.06 + Math.random() * 0.09;
    state.particles.push({ x: sl.x, y: sl.y - 0.03, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd * 0.6 - 0.02, size: isCrit ? 3.5 : 2.5, age: 0, maxAge: 0.35, type: 'wind_petal', rot: a });
  }

  if (sl.hp <= 0 && sl.alive) {
    sl.alive = false;
    state.journal.slimesDefeated++;
    updateQuestUI();
    audio.playSlimePop();
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      state.particles.push({ x: sl.x, y: sl.y - 0.02, vx: Math.cos(a) * 0.11, vy: Math.sin(a) * 0.07 - 0.03, size: 4, age: 0, maxAge: 0.55, type: 'water', rot: a });
    }
    for (let i = 0; i < 3; i++) {
      state.expOrbs.push({ x: sl.x + (Math.random() - 0.5) * 0.03, y: sl.y - 0.02, vx: (Math.random() - 0.5) * 0.06, vy: -0.05 - Math.random() * 0.04, age: 0 });
    }
  }
}

export function triggerJump() {
  audio.unlock();
  if (state.dialogue.open) { advanceDialogue(); return; }
  const c = state.char;
  if (c.z > 0.001 || c.stamina < 12) return;
  c.stamina = Math.max(0, c.stamina - 12);
  c.vz = 0.28;
  c.squashX = 0.86;
  c.squashY = 1.15;
  audio.playJump();
  spawnFootParticles(c.x, c.y, getDepthScale(c.y), 5);
}

export function triggerDash() {
  audio.unlock();
  if (state.dialogue.open || state.iris.active) return;
  const c = state.char;
  if (c.dashTimer > 0 || c.stamina < 24) return;
  // Dash cancels active attack recovery!
  c.attackTimer = 0;
  c.stamina = Math.max(0, c.stamina - 24);
  c.dashTimer = 0.24;
  c.dashInvulnTimer = 0.28;
  c.perfectDodgedThisDash = false;
  c.dashDirX = Math.cos(c.facingAngle);
  c.dashDirY = Math.sin(c.facingAngle) * 0.72;
  c.path = [];
  c.hasTarget = false;
  audio.playDash();
  spawnFootParticles(c.x, c.y, getDepthScale(c.y), 6);
}

export function triggerAttack() {
  audio.unlock();
  if (state.dialogue.open || state.iris.active) return;
  const c = state.char;
  if (c.attackTimer > 0.07) return;

  // 3-hit combo progression within 0.75s window
  c.comboStep = c.comboWindow > 0 ? (c.comboStep % 3) + 1 : 1;
  c.comboWindow = 0.75;
  c.attackDuration = c.comboStep === 3 ? 0.36 : 0.28;
  c.attackTimer = c.attackDuration;

  const ds = getDepthScale(c.y);
  const fx = Math.cos(c.facingAngle), fy = Math.sin(c.facingAngle);
  c.vx += fx * (c.comboStep === 3 ? 0.14 : 0.08) * ds;
  c.vy += fy * (c.comboStep === 3 ? 0.09 : 0.05) * ds;

  state.slashArcs.push({
    x: c.x,
    y: c.y - 0.055 * ds,
    angle: c.facingAngle,
    ds,
    comboStep: c.comboStep,
    age: 0,
    maxAge: c.comboStep === 3 ? 0.26 : 0.20
  });

  audio.playSwordSlash(c.comboStep);
  if (state.currentSceneId !== 'coast') return;

  const reach = c.comboStep === 3 ? 0.18 : 0.155;
  const critChance = c.comboStep === 3 ? 0.38 : 0.24;
  const baseMin = c.comboStep === 3 ? 36 : 24;
  const knock = c.comboStep === 3 ? 0.38 : 0.28;

  for (const sl of state.slimes) {
    if (!sl.alive) continue;
    const dx = sl.x - c.x, dy = sl.y - c.y, dist = Math.hypot(dx, dy);
    if (dist < reach && ((dx * fx + dy * fy) / (dist || 1) > -0.25 || dist < 0.07)) {
      const isCrit = Math.random() < critChance;
      const dmg = Math.round((baseMin + Math.floor(Math.random() * 10)) * (isCrit ? 1.45 : 1));
      damageSlime(sl, dmg, isCrit, knock);
    }
  }
}

export function triggerWindSkill() {
  audio.unlock();
  if (state.dialogue.open || state.iris.active) return;
  const c = state.char;
  if (c.skillCooldown > 0) return;
  c.skillCooldown = 3.0;
  c.attackDuration = 0.34;
  c.attackTimer = c.attackDuration;
  state.cam.trauma = Math.min(1.0, state.cam.trauma + 0.56);
  state.skillWaves.push({ x: c.x, y: c.y, age: 0, maxAge: 0.72 });
  const ds = getDepthScale(c.y);
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2;
    state.particles.push({ x: c.x, y: c.y - 0.04 * ds, vx: Math.cos(a) * 0.16 * ds, vy: Math.sin(a) * 0.08 * ds - 0.02, size: 3.6 * ds, age: 0, maxAge: 0.7, type: 'wind_petal', rot: a });
  }
  audio.playWindSkill();
  if (state.currentSceneId === 'coast') {
    for (const sl of state.slimes) {
      if (sl.alive && Math.hypot(sl.x - c.x, sl.y - c.y) < 0.23) {
        damageSlime(sl, 42 + Math.floor(Math.random() * 11), true, 0.44);
      }
    }
  }
}

function openTradeMenu(building, workstation, offers) {
  const buildingWalletId = 'building:' + building.id;
  const buildingInventory = state.inventories.buildings[building.id];
  const playerBalance = getWalletBalance(state.economy, 'player');
  const buildingBalance = getWalletBalance(state.economy, buildingWalletId);
  const choices = offers.map(offer => ({
    label: (offer.side === 'buy' ? '购买 ' : '出售 ') + ITEMS[offer.itemId].name + ' ×1 · ' + offer.unitPrice + ' 风贝',
    action: () => {
      if (!isBuildingOpen(building, TIME_MODES[state.timeIndex].id)) {
        closeDialogue();
        showToast(building.opening.closedMessage, 2200);
        return;
      }
      const buying = offer.side === 'buy';
      if (!buying && !spendableCount(state, offer.itemId)) {
        closeDialogue();
        const name = ITEMS[offer.itemId].name;
        showToast(getItemCount(state.inventory, offer.itemId)
          ? name + '已为委托预留。可以交货，或在手记中退单后出售。'
          : '背包里没有' + name + '。');
        return;
      }
      const transaction = executeTrade(state.economy, {
        buyerWalletId: buying ? 'player' : buildingWalletId,
        sellerWalletId: buying ? buildingWalletId : 'player',
        buyerInventory: buying ? state.inventory : buildingInventory,
        sellerInventory: buying ? buildingInventory : state.inventory,
        itemId: offer.itemId,
        quantity: 1,
        unitPrice: offer.unitPrice,
        context: {
          dayIndex: state.worldClock.dayIndex,
          minuteOfDay: state.worldClock.minuteOfDay
        }
      });
      closeDialogue();
      if (!transaction) {
        showToast('交易未完成：检查双方资金、商品库存和背包空间。', 2400);
        return;
      }
      updateHpUI();
      showToast((buying ? '购买' : '出售') + ITEMS[offer.itemId].name + '成功，结算 ' + transaction.total + ' 风贝。', 2200);
    }
  }));
  if (workstation && building.storageWorkstationId === workstation.workstation.id) {
    choices.push({ label: '打开建筑库存', action: () => openBuildingStorage(building, workstation) });
  }
  choices.push({ label: '离开', action: closeDialogue });
  const stockSummary = offers.map(offer =>
    ITEMS[offer.itemId].name + ' ×' + getItemCount(buildingInventory, offer.itemId)
  ).join('；');
  openDialogue([{
    speaker: workstation ? building.name + ' · ' + workstation.workstation.name : building.name,
    side: 'left',
    showLeft: true,
    showRight: false,
    text: (workstation?.workstation.description || '货物按柜台价格结算。')
      + '\n\n玩家钱包：' + playerBalance + ' 风贝'
      + '\n店铺资金：' + buildingBalance + ' 风贝'
      + '\n当前库存：' + stockSummary
  }], choices);
}

export function triggerInteract() {
  audio.unlock();
  if (state.dialogue.open) { advanceDialogue(); return; }
  if (state.explorer?.active) return state.explorer.interact();
  interactWith(state.char.nearInteract);
}

function offerDelivery(target, order) {
  const { ref } = target;
  const line = {
    speaker: order.building.name + ' · ' + order.desk,
    side: 'left', showLeft: true, showRight: false,
    text: '「' + order.title + '」\n' + order.building.operator.name + '的收货单已备好。交付' +
      order.item + ' ×' + order.quantity + '，可获得 ' + order.total + ' 风贝和 20 经验。'
  };
  openDialogue([line], [
    { label: '确认交货 · +' + order.total + ' 风贝', gold: true, action() {
      if (!state.dialogue.open || state.dialogue.script[0] !== line) return;
      closeDialogue();
      const nearby = state.explorer?.active ? state.explorer.valid(target)
        : Math.hypot(state.char.x - ref.x, state.char.y - ref.y) <= ref.radius;
      const receipt = nearby && deliverCommission(state, order.buildingId, ref.id, TIME_MODES[state.timeIndex].id);
      if (!receipt) {
        const issue = deliveryBlocker(state, order, TIME_MODES[state.timeIndex].id);
        showToast(issue || '请回到' + order.desk + '附近，重新确认交货。', 3200);
        return;
      }
      const { resident, trade } = receipt;
      recordResidentMemory(resident, '第 ' + trade.dayIndex + ' 天，ASTRA 送来' + order.item +
        ' ×' + trade.quantity + '，店里付了 ' + trade.total + ' 风贝。');
      harborEvent(state, resident.shortName + '收下' + order.item + ' ×' + trade.quantity + '，你获得 ' + trade.total + ' 风贝。');
      gainExperience(20);
      updateQuestUI();
      saveGame();
      audio.playChime();
      openDialogue([{ ...line, speaker: resident.shortName + '的回执',
        text: order.thanks + '\n\n已入库 · ' + order.item + ' ×' + trade.quantity +
          '　收款 +' + trade.total + ' 风贝　经验 +20　信任 ' + resident.relationships.player.trust
      }], [{ label: '收下回执', action: closeDialogue }]);
    } },
    { label: '先看看柜台', action() { closeDialogue(); interactWith(target, true); } },
    { label: '稍后再来', action: closeDialogue }
  ]);
}

export function interactWith(target, skipDelivery = false) {
  if (!target || state.iris.active || state.dialogue.open) return;
  const { ref } = target;
  if (state.explorer?.active ? !state.explorer.valid(target)
      : (ref.sceneId && ref.sceneId !== state.currentSceneId) || Math.hypot(state.char.x - ref.x, state.char.y - ref.y) > ref.radius) {
    showToast('目标已离开交互范围。');
    return;
  }
  if (target.kind === 'portal') {
    const building = getBuildingForPortal(curScene().id, target.ref);
    if (building && !isBuildingOpen(building, TIME_MODES[state.timeIndex].id)) {
      showToast(building.opening.closedMessage, 2200);
      return;
    }
    startSceneTransition(ref.targetScene, ref.targetSpawn);
    state.iris.destination = target.destination;
  } else if (target.kind === 'npc') talkToResident(target.ref);
  else if (target.kind === 'resource') collectResourceNode(target.ref);
  else if (target.kind === 'lore') {
    const workstation = getWorkstationForHotspot(curScene().id, target.ref);
    const building = getBuildingForHotspot(curScene().id, target.ref) || workstation?.building;
    if (building && !isBuildingOpen(building, TIME_MODES[state.timeIndex].id)) {
      showToast(building.opening.closedMessage, 2200);
      return;
    }
    const order = activeCommission(state);
    if (!skipDelivery && order && building?.id === order.buildingId && ref.id === order.hotspotId &&
        getItemCount(state.inventory, order.itemId) >= order.quantity) {
      offerDelivery(target, order);
      return;
    }
    if (building?.id === 'horn_shop') {
      openTradeMenu(building, null, [
        { side: 'buy', itemId: 'windflower_potion', unitPrice: 15 },
        { side: 'buy', itemId: 'wool', unitPrice: 5 }
      ]);
      return;
    }
    if (building?.id === 'port_warehouse') {
      openTradeMenu(building, null, [
        { side: 'buy', itemId: 'iron_ore', unitPrice: 10 },
        { side: 'buy', itemId: 'timber', unitPrice: 6 },
        { side: 'buy', itemId: 'glass_bottle', unitPrice: 4 }
      ]);
      return;
    }
    if (workstation) {
      if (building.id === 'fish_market' && workstation.workstation.id === 'fish_counter') {
        openTradeMenu(building, workstation, [
          { side: 'buy', itemId: 'fish_raw', unitPrice: 12 },
          { side: 'sell', itemId: 'fish_raw', unitPrice: 8 }
        ]);
      } else if (building.id === 'seabreeze_inn' && workstation.workstation.id === 'front_desk') {
        openTradeMenu(building, workstation, [
          { side: 'buy', itemId: 'prepared_meal', unitPrice: 18 },
          { side: 'sell', itemId: 'flour', unitPrice: 7 }
        ]);
      } else if (workstation.workstation.id === 'millstone') {
        const inventory = state.inventories.buildings.windmill_mill;
        const activeJob = state.productionJobs.find(job => job.recipeId === 'windmill_flour');
        if (activeJob) {
          showToast(activeJob.status === 'blocked'
            ? '磨坊成品库存已满，清出空间后才能收取面粉。'
            : '石磨正在运转，剩余 ' + Math.ceil(activeJob.remainingMinutes) + ' 游戏分钟。', 2400);
        } else {
          const job = startProductionJob(
            state.productionJobs,
            'windmill_flour',
            inventory,
            'windmill-' + state.nextProductionJobId
          );
          if (!job) {
            showToast('磨坊库存有 ' + getItemCount(inventory, 'wheat_grain') + ' 份小麦；加工需要至少 2 份。', 2400);
          } else {
            state.nextProductionJobId += 1;
            showToast('磨粉已启动，30 游戏分钟后完成。', 2400);
          }
        }
      } else if (building.storageWorkstationId === workstation.workstation.id) {
        openBuildingStorage(building, workstation);
      } else {
        openDialogue([{
          speaker: `${workstation.building.name} · ${workstation.workstation.name}`,
          side: 'left',
          showLeft: true,
          showRight: false,
          text: workstation.workstation.description
        }]);
      }
      return;
    }
    if (ref.id === 'lighthouse_log' && readSignalLog()) return;
    if (target.ref.healWell) {
      state.char.hp = state.char.maxHp;
      state.char.hpTrail = state.char.maxHp;
      state.char.stamina = 100;
      updateHpUI();
      audio.playChime([523.25, 659.25, 783.99, 1046.5]);
    }
    if (target.ref.rest) {
      state.char.hp = state.char.maxHp;
      state.char.hpTrail = state.char.maxHp;
      state.char.hpTrailDelay = 0;
      state.char.stamina = 100;
      updateHpUI();
      audio.playChime([523.25, 659.25, 783.99]);
      showToast('你在客房休息片刻，生命值与耐力已恢复。', 2200);
    }
    openDialogue([{ speaker: target.ref.name, side: 'left', showLeft: true, showRight: false, text: target.ref.text }]);
  }
}

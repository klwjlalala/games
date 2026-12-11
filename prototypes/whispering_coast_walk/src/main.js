import { SCENES } from './config/scenes.js';
import { OUTDOOR_SPACES } from './world/definitions/spaces.js';
import { SPACE_CONNECTIONS } from './world/definitions/connections.js';
import { findSpaceRoute } from './world/queries/space-graph.js';
import { initProceduralFallbacks, loadDefaultAssets, refreshPortraitsUI } from './engine/assetLoader.js';
import { audio } from './engine/audio.js';
import { buildNavGrid, findPathAStar, screenToScene, updateSceneRect } from './engine/nav.js';
import { render } from './engine/render.js';
import { getWeatherIcon, getWeatherLabel } from './world/simulation/weather.js';
import { triggerAttack, triggerDash, triggerInteract, triggerJump, triggerWindSkill } from './game/combat.js';
import {
  advanceDialogue,
  closeDialogue,
  handleFreeChatSubmit,
  resetQuestAndEntities,
  startSceneTransition,
  updateHpUI,
  updateExpUI,
  updateQuestUI,
  updateTimeHeaderUI,
  updateQuickWarpUI,
  usePotion
} from './game/dialogue.js';
import {
  buildWorldSnapshot,
  commandResident,
  getResidentsInScene,
  initResidents,
  registerResidentBrain
} from './game/residents.js';
import { initLivingEnvironment, update } from './game/update.js';
import { loadGame, saveGame } from './game/save.js';
import { getAiRuntimeStatus, refreshAiProvider, setAiAutonomyEnabled, subscribeAiStatus } from './game/ai.js';
import { curScene, dom, initDom, showToast, state } from './state.js';

function setTouchControls(enabled) {
  state.touchControls = enabled;
  dom.btnTouch.classList.toggle('active', enabled);
  dom.joystickZone.classList.toggle('visible', enabled);
  dom.hudBottomLeft.classList.toggle('touch-shifted', enabled);
}

function updateJoystick(clientX, clientY) {
  const rect = dom.joystickZone.getBoundingClientRect();
  const cx = rect.left + rect.width * 0.5, cy = rect.top + rect.height * 0.5;
  const maxR = rect.width * 0.38;
  let dx = clientX - cx, dy = clientY - cy;
  const dist = Math.hypot(dx, dy);
  if (dist > maxR) { dx = (dx / dist) * maxR; dy = (dy / dist) * maxR; }
  dom.joystickKnob.style.transform = `translate(${dx}px, ${dy}px)`;
  state.joyVec.x = dx / maxR;
  state.joyVec.y = dy / maxR;
}

function commandMoveTo(clientX, clientY, withRipple) {
  audio.unlock();
  if (state.dialogue.open || state.iris.active || state.worldMapOpen) return;
  const { nx, ny } = screenToScene(clientX, clientY), sc = curScene();
  state.char.path = [];
  state.char.hasTarget = false;
  state.char.pendingInteract = null;

  const assignPath = (path, pendingInteract = null) => {
    if (path.length === 0) {
      if (withRipple) showToast('这个位置暂时无法到达', 1500);
      return false;
    }
    state.char.path = path;
    state.char.targetX = path[path.length - 1].x;
    state.char.targetY = path[path.length - 1].y;
    state.char.hasTarget = true;
    state.char.pendingInteract = pendingInteract;
    if (withRipple && !pendingInteract) {
      state.ripples.push({ x: state.char.targetX, y: state.char.targetY, age: 0, maxAge: 0.65 });
    }
    return true;
  };

  if (withRipple) {
    for (const portal of sc.portals) {
      if (Math.hypot(nx - portal.x, ny - portal.y) < 0.055) {
        assignPath(findPathAStar(state.char.x, state.char.y, portal.x, portal.y), { kind: 'portal', ref: portal });
        return;
      }
    }
    for (const res of getResidentsInScene(sc.id)) {
      if (Math.hypot(nx - res.x, ny - (res.y - 0.06)) < 0.065) {
        assignPath(findPathAStar(state.char.x, state.char.y, res.x + 0.04, res.y + 0.03), { kind: 'npc', ref: res });
        return;
      }
    }
    for (const node of state.resourceNodes) {
      if (node.sceneId === sc.id && !node.collected && Math.hypot(nx - node.x, ny - (node.y - 0.03)) < 0.05) {
        assignPath(findPathAStar(state.char.x, state.char.y, node.x, node.y), { kind: 'resource', ref: node });
        return;
      }
    }
  }

  assignPath(findPathAStar(state.char.x, state.char.y, nx, ny));
}

function renderWorldMap() {
  const currentScene = SCENES[state.currentSceneId];
  const currentSpaceId = currentScene.exteriorSceneId || state.currentSceneId;
  const targetSpaceId = state.worldMapSelectedSpaceId || currentSpaceId;
  const targetSpace = OUTDOOR_SPACES.find(space => space.id === targetSpaceId);
  const currentSpace = OUTDOOR_SPACES.find(space => space.id === currentSpaceId);
  const route = findSpaceRoute(OUTDOOR_SPACES, SPACE_CONNECTIONS, currentSpaceId, targetSpaceId);

  dom.worldMapLines.replaceChildren();
  for (const connection of SPACE_CONNECTIONS) {
    const from = OUTDOOR_SPACES.find(space => space.id === connection.from.spaceId);
    const to = OUTDOOR_SPACES.find(space => space.id === connection.to.spaceId);
    const line = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    line.setAttribute(
      'd',
      `M ${from.mapPosition.x * 1000} ${from.mapPosition.y * 620} L ${to.mapPosition.x * 1000} ${to.mapPosition.y * 620}`
    );
    dom.worldMapLines.append(line);
  }

  dom.worldMapOverlay.querySelectorAll('.world-map-node').forEach(node => {
    const space = OUTDOOR_SPACES.find(item => item.id === node.dataset.spaceId);
    const isCurrent = node.dataset.spaceId === currentSpaceId;
    const isSelected = node.dataset.spaceId === targetSpaceId;
    if (space) {
      node.style.left = `${space.mapPosition.x * 100}%`;
      node.style.top = `${space.mapPosition.y * 100}%`;
    }
    node.classList.toggle('current', isCurrent);
    node.classList.toggle('selected', isSelected);
    node.setAttribute('aria-pressed', String(isSelected));
  });

  if (!targetSpace || !currentSpace || !route) {
    dom.worldMapStatus.textContent = '当前区域与目标区域之间没有可用道路。';
    return;
  }

  if (route.length === 0) {
    const interiorNote = currentScene.type === 'interior' ? `你当前位于${currentScene.name}内部；室外所属区域为${currentSpace.name}。` : `当前位置：${currentSpace.name}。`;
    dom.worldMapStatus.textContent = `${interiorNote}请选择其他区域查看步行路线。`;
    return;
  }

  const routeNames = [currentSpace.name, ...route.map(step =>
    OUTDOOR_SPACES.find(space => space.id === step.toSpaceId)?.name || step.toSpaceId
  )];
  const firstStep = route[0];
  const exitPortal = SCENES[currentSpaceId].portals.find(portal => portal.id === firstStep.exitPortalId);
  const interiorNote = currentScene.type === 'interior' ? `你当前位于${currentScene.name}内部，请先从旅馆出口返回室外。 ` : '';
  dom.worldMapStatus.textContent = `${interiorNote}目标：${targetSpace.name}。路线：${routeNames.join(' → ')}。下一步：${exitPortal?.prompt || '沿道路前往相邻区域'}。`;
}

function setWorldMapOpen(open) {
  state.worldMapOpen = open;
  state.keys.clear();
  state.pointerDown = false;
  dom.worldMapOverlay.classList.toggle('visible', open);
  dom.worldMapOverlay.setAttribute('aria-hidden', String(!open));
  dom.btnWorldMap.classList.toggle('active', open);

  if (open) {
    if (state.dialogue.open) closeDialogue();
    state.worldMapSelectedSpaceId = SCENES[state.currentSceneId].exteriorSceneId || state.currentSceneId;
    renderWorldMap();
  } else {
    dom.btnWorldMap.focus();
  }
}

function toggleMusic() {
  audio.unlock();
  state.musicMuted = !state.musicMuted;
  audio.setMusicMuted(state.musicMuted);
  dom.btnMusic.classList.toggle('active', !state.musicMuted);
  dom.btnMusic.textContent = state.musicMuted ? '🎵 关乐' : '🎵 音乐';
}

function updateAiButton() {
  if (!dom.btnAiWorld) return;
  const status = getAiRuntimeStatus();
  dom.btnAiWorld.textContent = !status.checked
    ? '🤖 AI检测中'
    : (!status.configured ? '🤖 AI未连接' : (status.enabled ? '🤖 AI居民运行中' : '🤖 AI居民关闭'));
  dom.btnAiWorld.classList.toggle('active', status.enabled);
  dom.btnAiWorld.title = status.error
    ? (status.enabled ? 'AI 决策请求异常：' + status.error : status.error)
    : (status.enabled
      ? 'AI 正在为居民自主规划下一步，点击切回规则日程'
      : (status.configured ? '启用真实模型驱动的居民自主决策' : '请启动本地服务并配置模型 API'));
}

function bindEvents() {
  dom.joystickZone.addEventListener('pointerdown', e => {
    e.stopPropagation(); audio.unlock();
    state.joyVec.active = true; state.joyVec.pointerId = e.pointerId;
    dom.joystickZone.setPointerCapture(e.pointerId);
    updateJoystick(e.clientX, e.clientY);
  });
  dom.joystickZone.addEventListener('pointermove', e => {
    if (!state.joyVec.active || e.pointerId !== state.joyVec.pointerId) return;
    e.stopPropagation(); updateJoystick(e.clientX, e.clientY);
  });
  const resetJoy = e => {
    if (e.pointerId !== state.joyVec.pointerId) return;
    state.joyVec.active = false; state.joyVec.x = 0; state.joyVec.y = 0; state.joyVec.pointerId = null;
    dom.joystickKnob.style.transform = 'translate(0, 0)';
  };
  dom.joystickZone.addEventListener('pointerup', resetJoy);
  dom.joystickZone.addEventListener('pointercancel', resetJoy);

  dom.scene.addEventListener('pointerdown', e => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    state.pointerDown = true; dom.scene.setPointerCapture(e.pointerId);
    commandMoveTo(e.clientX, e.clientY, true);
  });
  dom.scene.addEventListener('pointermove', e => { if (state.pointerDown) commandMoveTo(e.clientX, e.clientY, false); });
  dom.scene.addEventListener('pointerup', e => {
    state.pointerDown = false;
    if (dom.scene.hasPointerCapture(e.pointerId)) dom.scene.releasePointerCapture(e.pointerId);
  });
  dom.scene.addEventListener('pointercancel', () => { state.pointerDown = false; });

  dom.dialoguePanel.addEventListener('click', (e) => {
    if (e.target.closest('#dialogueChatForm')) return;
    advanceDialogue();
  });

  dom.dialogueChatForm.addEventListener('submit', (e) => {
    e.preventDefault();
    e.stopPropagation();
    handleFreeChatSubmit(dom.dialogueChatInput.value);
  });

  window.addEventListener('keydown', e => {
    const inChatInput = document.activeElement === dom.dialogueChatInput;
    if (e.code === 'Escape') {
      if (state.worldMapOpen) setWorldMapOpen(false);
      else closeDialogue();
      return;
    }
    if (state.worldMapOpen || inChatInput) return;

    if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
      audio.unlock();
      state.keys.add(e.code);
    }
    if (e.code === 'Space') { e.preventDefault(); triggerJump(); }
    if (e.key === 'Shift') triggerDash();
    if (e.code === 'KeyF') triggerInteract();
    if (e.code === 'KeyJ') triggerAttack();
    if (e.code === 'KeyK') triggerWindSkill();
    if (e.code === 'KeyQ') usePotion();
    if (e.code === 'KeyN') toggleMusic();
    if (e.code === 'KeyB') { state.showDebug = !state.showDebug; dom.btnDebug.classList.toggle('active', state.showDebug); }
  });
  window.addEventListener('keyup', e => state.keys.delete(e.code));
  window.addEventListener('blur', () => { state.keys.clear(); state.pointerDown = false; });
  window.addEventListener('resize', updateSceneRect);

  dom.btnTimeCycle.addEventListener('click', () => {
    audio.unlock();
    state.worldClock.timeScale = state.worldClock.timeScale === 1 ? 4 : 1;
    updateTimeHeaderUI();
    showToast('世界时间流速：' + state.worldClock.timeScale + ' 游戏分钟/现实秒', 1500);
  });
  dom.btnWeather.addEventListener('click', () => {
    audio.unlock();
    const weather = state.weatherState;
    showToast(
      getWeatherIcon(weather.type) + ' ' + getWeatherLabel(weather.type)
      + ' · 强度 ' + Math.round(weather.intensity * 100) + '%'
      + ' · 预计 ' + Math.ceil(weather.remainingMinutes) + ' 游戏分钟后变化',
      2400
    );
  });
  dom.btnMusic.addEventListener('click', toggleMusic);
  dom.btnSound.addEventListener('click', () => {
    audio.unlock();
    state.soundMuted = !state.soundMuted;
    audio.setMuted(state.soundMuted);
    dom.btnSound.classList.toggle('active', !state.soundMuted);
    dom.btnSound.textContent = state.soundMuted ? '🔇 静音' : '🔊 音效';
  });
  dom.btnTouch.addEventListener('click', () => setTouchControls(!state.touchControls));
  dom.btnCamFollow.addEventListener('click', () => {
    state.cameraFollow = !state.cameraFollow;
    dom.btnCamFollow.classList.toggle('active', state.cameraFollow);
    showToast(state.cameraFollow ? '镜头微跟随已开启' : '镜头微跟随已关闭', 1400);
  });
  dom.btnQuickWarp.addEventListener('click', () => {
    audio.unlock();
    if (state.dialogue.open) closeDialogue();
    const scene = curScene();
    if (scene.type === 'interior') {
      const exit = scene.portals.find(portal => portal.kind === 'exit');
      if (exit) startSceneTransition(exit.targetScene, exit.targetSpawn);
      return;
    }
    startSceneTransition(state.currentSceneId === 'coast' ? 'town' : 'coast');
  });
  dom.btnWorldMap.addEventListener('click', () => setWorldMapOpen(!state.worldMapOpen));
  dom.btnAiWorld.addEventListener('click', async () => {
    const status = await refreshAiProvider();
    if (!status.configured) {
      showToast('AI 服务未连接：' + (status.error || '请检查本地模型配置'), 3000);
      updateAiButton();
      return;
    }
    const enabled = !status.enabled;
    if (!setAiAutonomyEnabled(enabled)) {
      showToast('无法切换 AI 居民模式。', 1800);
      return;
    }
    showToast(enabled ? 'AI 居民已接管自主决策。' : 'AI 自主决策已关闭，恢复规则日程。', 2200);
    updateAiButton();
  });
  dom.btnWorldMapClose.addEventListener('click', () => setWorldMapOpen(false));
  dom.worldMapOverlay.addEventListener('click', e => {
    if (e.target === dom.worldMapOverlay) setWorldMapOpen(false);
  });
  dom.worldMapOverlay.querySelectorAll('.world-map-node').forEach(node => {
    node.addEventListener('click', () => {
      state.worldMapSelectedSpaceId = node.dataset.spaceId;
      renderWorldMap();
    });
  });

  dom.btnResetQuest.addEventListener('click', () => {
    audio.unlock();
    resetQuestAndEntities();
    showToast('海岸风铃草与海风史莱姆已重新焕发生机！', 2200);
  });
  dom.btnDebug.addEventListener('click', () => {
    state.showDebug = !state.showDebug;
    dom.btnDebug.classList.toggle('active', state.showDebug);
  });
  dom.btnSave.addEventListener('click', () => {
    showToast(saveGame() ? '冒险进度已保存' : '保存失败：浏览器存储不可用', 1800);
  });
  window.addEventListener('pagehide', saveGame);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') saveGame();
  });

  dom.btnPotion.addEventListener('click', usePotion);
  dom.btnJump.addEventListener('click', triggerJump);
  dom.btnDash.addEventListener('click', triggerDash);
  dom.btnInteract.addEventListener('click', triggerInteract);
  dom.btnAttack.addEventListener('click', triggerAttack);
  dom.btnSkill.addEventListener('click', triggerWindSkill);
  dom.worldPromptBtn.addEventListener('click', e => { e.stopPropagation(); triggerInteract(); });
}

let journalRefreshAccum = 0;
let autoSaveAccum = 0;

function loop(ts) {
  if (!state.lastTime) state.lastTime = ts;
  const dt = Math.min(0.05, (ts - state.lastTime) / 1000);
  state.lastTime = ts;
  update(dt);
  journalRefreshAccum += dt;
  if (journalRefreshAccum >= 1.2) {
    journalRefreshAccum = 0;
    updateQuestUI();
  }
  autoSaveAccum += dt;
  if (autoSaveAccum >= 10) {
    autoSaveAccum = 0;
    saveGame();
  }
  render();
  requestAnimationFrame(loop);
}

function init() {
  initDom();
  initProceduralFallbacks();
  initResidents();
  resetQuestAndEntities();
  const restored = loadGame();
  buildNavGrid();
  initLivingEnvironment();
  updateSceneRect();
  updateHpUI();
  updateExpUI();
  updateTimeHeaderUI();
  audio.setRainVolume(state.weather === 'rain');
  updateQuickWarpUI();
  if (restored) showToast('已恢复上次冒险进度', 1800);
  updateQuestUI();
  refreshPortraitsUI();
  bindEvents();
  subscribeAiStatus(updateAiButton);
  refreshAiProvider().then(updateAiButton);

  // Expose standard hook for future Tier 1 / Tier 2 AI Agent brains
  window.__WHISPERING_WORLD__ = {
    getWorldSnapshot: () => buildWorldSnapshot(null),
    getResidents: () => state.residents.map(r => ({
      id: r.id,
      name: r.name,
      tier: r.tier,
      sceneId: r.sceneId,
      currentPoiId: r.currentPoiId,
      targetSceneId: r.targetSceneId,
      targetPoiId: r.targetPoiId,
      activity: r.activity,
      isMoving: r.isMoving,
      memoryCount: r.memory.length
    })),
    registerResidentBrain,
    commandResident,
    setAiAutonomyEnabled,
    getAiRuntimeStatus,
    chatWithResident: async (residentId, text) => {
      const resident = state.residents.find(item => item.id === residentId);
      if (!resident) throw new Error('Unknown resident: ' + residentId);
      const perception = resident.brain.perceive(resident);
      return resident.brain.respondToChat(resident, text, perception);
    },
    saveGame
  };

  if (('ontouchstart' in window || navigator.maxTouchPoints > 0) && window.innerWidth <= 900) {
    setTouchControls(true);
  }

  requestAnimationFrame(loop);
  loadDefaultAssets();
}

init();

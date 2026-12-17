import { SCENES } from './config/scenes.js';
import { bindTownPanel, updateTownPanel } from './game/town-panel.js';
import { startTownAgents } from './game/resident-agents.js';
import { getOutdoorSpace } from './world/definitions/spaces.js';
import { SPACE_CONNECTIONS } from './world/definitions/connections.js';
import { approachPath, routeTo, walkTo } from './game/travel.js';
import { initProceduralFallbacks, loadDefaultAssets, refreshPortraitsUI } from './engine/assetLoader.js';
import { audio } from './engine/audio.js';
import { buildNavGrid, findPathAStar, getResidentHeight, screenToScene, updateSceneRect } from './engine/nav.js';
import { getResourceAnchor, getWorkPose } from './engine/sceneLayers.js';
import { render } from './engine/render.js';
import { getWeatherIcon, getWeatherLabel } from './world/simulation/weather.js';
import { triggerAttack, triggerDash, triggerInteract, triggerJump, triggerWindSkill } from './game/combat.js';
import {
  applySceneSwitch,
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
import { advanceWhileAway, initLivingEnvironment, update } from './game/update.js';
import { loadGame, saveGame } from './game/save.js';
import { curScene, dom, initDom, showToast, state, tour, roomTourStop } from './state.js';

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
      const height = getResidentHeight(res);
      const pose = state.loadedFlags[sc.bgKey] && getWorkPose(res, sc);
      const x = pose ? pose.x / 1280 : res.x;
      const y = pose ? pose.foot / 720 : res.y;
      if (Math.abs(nx - x) < Math.max(0.026, height * 0.12) && ny <= y && ny >= y - height) {
        assignPath(approachPath(res), { kind: 'npc', ref: res });
        return;
      }
    }
    for (const node of state.resourceNodes) {
      const anchor = getResourceAnchor(node);
      if (node.sceneId === sc.id && !node.collected && Math.hypot(nx - anchor.x, ny - (anchor.y - 0.045)) < 0.061) {
        assignPath(findPathAStar(state.char.x, state.char.y, node.x, node.y), { kind: 'resource', ref: node });
        return;
      }
    }
  }

  if (withRipple) {
    for (const ref of sc.hotspots) {
      if (Math.hypot(nx - ref.x, ny - ref.y) < 0.05) {
        assignPath(approachPath(ref), { kind: 'lore', ref });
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
  const targetSpace = getOutdoorSpace(targetSpaceId);
  const currentSpace = getOutdoorSpace(currentSpaceId);
  const route = routeTo(targetSpaceId);
  dom.btnMapWalk.hidden = !route || currentScene.id === targetSpaceId;
  dom.btnMapWalk.textContent = '步行前往' + targetSpace.name;

  const routeIds = new Set(route?.map(step => step.connectionId));
  dom.worldMapLines.replaceChildren();
  for (const connection of SPACE_CONNECTIONS) {
    const from = getOutdoorSpace(connection.from.spaceId).mapPosition;
    const to = getOutdoorSpace(connection.to.spaceId).mapPosition;
    const points = [[from.x, from.y], ...connection.mapWaypoints, [to.x, to.y]];
    const line = document.createElementNS('http://www.w3.org/2000/svg', 'polyline');
    line.setAttribute('points', points.map(([x, y]) => `${x * 1586},${y * 992}`).join(' '));
    line.classList.toggle('on-route', routeIds.has(connection.id));
    dom.worldMapLines.append(line);
  }

  dom.worldMapOverlay.querySelectorAll('.world-map-node').forEach(node => {
    const space = getOutdoorSpace(node.dataset.spaceId);
    const isCurrent = node.dataset.spaceId === currentSpaceId;
    const isSelected = node.dataset.spaceId === targetSpaceId;
    if (space) {
      node.style.left = `${space.mapPosition.x * 100}%`;
      node.style.top = `${space.mapPosition.y * 100}%`;
    }
    node.classList.toggle('current', isCurrent);
    node.classList.toggle('selected', isSelected);
    node.setAttribute('aria-pressed', String(isSelected));
    node.setAttribute('aria-current', isCurrent ? 'location' : 'false');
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
    getOutdoorSpace(step.toSpaceId)?.name || step.toSpaceId
  )];
  const firstStep = route[0];
  const exitPortal = SCENES[currentSpaceId].portals.find(portal => portal.id === firstStep.exitPortalId);
  const interiorExit = currentScene.portals.find(portal => portal.kind === 'exit');
  const interiorNote = interiorExit ? `请先${interiorExit.prompt || '返回室外'}。` : '';
  dom.worldMapStatus.textContent = `${interiorNote}目标：${targetSpace.name}。路线：${routeNames.join(' → ')}。下一步：${exitPortal?.prompt || '沿道路前往相邻区域'}。`;
}

function setWorldMapOpen(open) {
  if (open && state.iris.active) return;
  state.worldMapOpen = open;
  state.keys.clear();
  state.pointerDown = false;
  dom.worldMapOverlay.classList.toggle('visible', open);
  dom.worldMapOverlay.setAttribute('aria-hidden', String(!open));
  dom.btnWorldMap.classList.toggle('active', open);

  if (open) {
    state.explorer?.cancel();
    state.char.path = [];
    state.char.hasTarget = false;
    state.char.pendingInteract = null;
    if (state.dialogue.open) closeDialogue();
    state.worldMapSelectedSpaceId = SCENES[state.currentSceneId].exteriorSceneId || state.currentSceneId;
    renderWorldMap();
    dom.btnWorldMapClose.focus();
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

function bindEvents() {
  document.querySelector('#btnView').addEventListener('click', () => {
    const url = new URL(location.href);
    url.hash = '';
    url.searchParams.delete('demo');
    url.searchParams.delete('light');
    url.searchParams.delete('art');
    if (state.explorer) url.searchParams.delete('view');
    else url.searchParams.set('view','3d');
    location.assign(url);
  });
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

  let pointerX = 0, pointerY = 0;
  dom.scene.addEventListener('pointerdown', e => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    pointerX = e.clientX; pointerY = e.clientY;
    state.pointerDown = true; dom.scene.setPointerCapture(e.pointerId);
    commandMoveTo(e.clientX, e.clientY, true);
  });
  dom.scene.addEventListener('pointermove', e => {
    if (state.pointerDown && Math.hypot(e.clientX - pointerX, e.clientY - pointerY) > 7) {
      commandMoveTo(e.clientX, e.clientY, false);
    }
  });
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
    if (dom.townPanel.open) return;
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
    if (state.explorer?.active) {
      if (e.key === 'Shift') state.keys.add(e.code);
      if (e.code === 'Space') { e.preventDefault(); state.explorer.jump(); }
      if (e.code === 'KeyF') triggerInteract();
      if (e.code === 'KeyV' && !e.repeat) state.explorer.toggleRoomView();
      if (e.code === 'KeyM') setWorldMapOpen(true);
      if (e.code === 'KeyQ') usePotion();
      return;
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
  dom.btnOptions.addEventListener('click', () => {
    document.querySelector('#roomGallery').hash = roomTourStop(state.currentSceneId) || '';
    dom.townOptions.hidden = !dom.townOptions.hidden;
    dom.btnOptions.setAttribute('aria-expanded', String(!dom.townOptions.hidden));
  });
  document.addEventListener('pointerdown', e => {
    if (!e.target.closest('#townOptions, #btnOptions')) {
      dom.townOptions.hidden = true;
      dom.btnOptions.setAttribute('aria-expanded', 'false');
    }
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
  dom.btnMapWalk.addEventListener('click', () => {
    setWorldMapOpen(false);
    walkTo(state.worldMapSelectedSpaceId);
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
    resetQuestAndEntities(true);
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
  dom.btnJump.addEventListener('click', () => state.explorer?.active ? state.explorer.jump() : triggerJump());
  dom.btnDash.addEventListener('click', () => { if (!state.explorer?.active) triggerDash(); });
  dom.btnDash.addEventListener('pointerdown', e => {
    if (!state.explorer?.active) return;
    dom.btnDash.setPointerCapture(e.pointerId);
    state.explorer.setRun(true);
  });
  dom.btnDash.addEventListener('lostpointercapture', () => state.explorer?.setRun(false));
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
    updateTownPanel();
  }
  autoSaveAccum += dt;
  if (autoSaveAccum >= 10) {
    autoSaveAccum = 0;
    saveGame();
  }
  state.explorer?.sync();
  if (state.explorer?.active) state.explorer.draw();
  else render();
  requestAnimationFrame(loop);
}

async function init() {
  initDom();
  initProceduralFallbacks();
  initResidents();
  resetQuestAndEntities();
  const restored = loadGame();
  if (tour) {
    const [id, x, z, yaw] = tour;
    const light = new URLSearchParams(location.search).get('light');
    if (light === 'sunset') state.worldClock.minuteOfDay = 18 * 60 + 26;
    if (light === 'night') state.timeIndex = 2;
    applySceneSwitch(id, SCENES[id].spawnDefault);
    if (x !== undefined) state.savedOutdoor = { x, z, yaw };
    dom.btnSave.style.display = 'none';
    showToast('全镇试玩 · 不写入存档', 2400);
  }
  buildNavGrid();
  initLivingEnvironment();
  updateSceneRect();
  const awaySeconds = restored ? (Date.now() - state.savedWallTime) / 1000 : 0;
  const awayMinutes = awaySeconds >= 15 ? Math.min(2 * 1440, awaySeconds * state.worldClock.timeScale) : 0;
  if (awayMinutes >= 1) {
    dom.loadingStatus.textContent = '正在推进离线期间的小镇日程…';
    await advanceWhileAway(awayMinutes);
    saveGame();
  }
  updateHpUI();
  updateExpUI();
  updateTimeHeaderUI();
  audio.setRainVolume(state.weather === 'rain');
  updateQuickWarpUI();
  if (state.saveNotice) showToast(state.saveNotice, 4200);
  else if (restored) showToast(awayMinutes >= 1
    ? '已恢复进度 · 小镇推进了 ' + Math.floor(awayMinutes) + ' 游戏分钟'
    : '已恢复上次冒险进度', 2600);
  updateQuestUI();
  refreshPortraitsUI();
  bindEvents();
  bindTownPanel();
  if (window.location.hash === '#world-map') setWorldMapOpen(true);

  // Expose standard hook for future Tier 1 / Tier 2 AI Agent brains
  window.__WHISPERING_WORLD__ = {
    getWorldSnapshot: () => buildWorldSnapshot(null),
    getAgents: () => structuredClone(state.agentDirector),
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
    saveGame
  };

  if (('ontouchstart' in window || navigator.maxTouchPoints > 0) && window.innerWidth <= 900) {
    setTouchControls(true);
  }

  if (new URLSearchParams(location.search).get('view') === '3d') {
    try {
      const {createExplorer} = await import('./open/explore.js');
      state.explorer = await createExplorer();
      document.querySelector('#btnView').textContent = '手绘模式';
    } catch (err) {
      console.error(err);
      showToast('无法启动 3D 探索，请检查 WebGL 2 支持。已返回手绘模式。', 7000);
    }
  }
  await loadDefaultAssets();
  updateQuestUI();
  if (['#orders', '#harbor'].includes(location.hash)) dom.btnTownPanel.click();
  requestAnimationFrame(loop);
  if (!tour) startTownAgents();
}

init();

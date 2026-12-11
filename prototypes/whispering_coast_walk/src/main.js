import { TIME_MODES } from './config/scenes.js';
import { initProceduralFallbacks, loadDefaultAssets, refreshPortraitsUI } from './engine/assetLoader.js';
import { audio } from './engine/audio.js';
import { buildNavGrid, findPathAStar, screenToScene, updateSceneRect } from './engine/nav.js';
import { render } from './engine/render.js';
import { triggerAttack, triggerDash, triggerInteract, triggerJump, triggerWindSkill } from './game/combat.js';
import {
  advanceDialogue,
  closeDialogue,
  handleFreeChatSubmit,
  resetQuestAndEntities,
  startSceneTransition,
  updateHpUI,
  updateQuestUI,
  updateTimeHeaderUI,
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
  if (state.dialogue.open || state.iris.active) return;
  const { nx, ny } = screenToScene(clientX, clientY), sc = curScene();
  state.char.pendingInteract = null;

  if (withRipple) {
    for (const portal of sc.portals) {
      if (Math.hypot(nx - portal.x, ny - portal.y) < 0.055) {
        state.char.pendingInteract = { kind: 'portal', ref: portal };
        state.char.path = findPathAStar(state.char.x, state.char.y, portal.x, portal.y);
        state.char.hasTarget = true;
        return;
      }
    }
    for (const res of getResidentsInScene(sc.id)) {
      if (Math.hypot(nx - res.x, ny - (res.y - 0.06)) < 0.065) {
        state.char.pendingInteract = { kind: 'npc', ref: res };
        state.char.path = findPathAStar(state.char.x, state.char.y, res.x + 0.04, res.y + 0.03);
        state.char.hasTarget = true;
        return;
      }
    }
    if (sc.id === 'coast') {
      for (const fl of state.flowers) {
        if (!fl.collected && Math.hypot(nx - fl.x, ny - (fl.y - 0.03)) < 0.05) {
          state.char.pendingInteract = { kind: 'flower', ref: fl };
          state.char.path = findPathAStar(state.char.x, state.char.y, fl.x, fl.y);
          state.char.hasTarget = true;
          return;
        }
      }
    }
  }

  const path = findPathAStar(state.char.x, state.char.y, nx, ny);
  if (path.length > 0) {
    state.char.path = path;
    state.char.targetX = path[path.length - 1].x;
    state.char.targetY = path[path.length - 1].y;
    state.char.hasTarget = true;
    if (withRipple) state.ripples.push({ x: state.char.targetX, y: state.char.targetY, age: 0, maxAge: 0.65 });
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
    if (e.code === 'Escape') { closeDialogue(); return; }
    if (inChatInput) return;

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
    state.timeIndex = (state.timeIndex + 1) % TIME_MODES.length;
    updateTimeHeaderUI();
    updateQuestUI();
    showToast(`已切换时段：${TIME_MODES[state.timeIndex].label}`, 1500);
  });
  dom.btnWeather.addEventListener('click', () => {
    audio.unlock();
    state.weather = state.weather === 'clear' ? 'rain' : 'clear';
    dom.btnWeather.textContent = state.weather === 'rain' ? '🌧️ 海岸骤雨' : '🌤️ 晴朗';
    dom.btnWeather.classList.toggle('active', state.weather === 'rain');
    audio.setRainVolume(state.weather === 'rain');
    updateTimeHeaderUI();
    updateQuestUI();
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
    startSceneTransition(state.currentSceneId === 'coast' ? 'town' : 'coast');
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

  dom.btnPotion.addEventListener('click', usePotion);
  dom.btnJump.addEventListener('click', triggerJump);
  dom.btnDash.addEventListener('click', triggerDash);
  dom.btnInteract.addEventListener('click', triggerInteract);
  dom.btnAttack.addEventListener('click', triggerAttack);
  dom.btnSkill.addEventListener('click', triggerWindSkill);
  dom.worldPromptBtn.addEventListener('click', e => { e.stopPropagation(); triggerInteract(); });
}

let journalRefreshAccum = 0;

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
  render();
  requestAnimationFrame(loop);
}

function init() {
  initDom();
  initProceduralFallbacks();
  buildNavGrid();
  initResidents();
  resetQuestAndEntities();
  initLivingEnvironment();
  updateSceneRect();
  updateHpUI();
  updateTimeHeaderUI();
  updateQuestUI();
  refreshPortraitsUI();
  bindEvents();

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
    commandResident
  };

  if (('ontouchstart' in window || navigator.maxTouchPoints > 0) && window.innerWidth <= 900) {
    setTouchControls(true);
  }

  requestAnimationFrame(loop);
  loadDefaultAssets();
}

init();

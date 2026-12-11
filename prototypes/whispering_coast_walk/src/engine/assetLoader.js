import { ASSET_MANIFEST } from '../config/assets.js';
import { SPRITES_DATA } from '../config/spritesData.js';
import { dom, showToast, state } from '../state.js';
import { updateSceneRect } from './nav.js';

function makeCanvas(w, h, drawFn) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  drawFn(c.getContext('2d'), w, h);
  return c;
}

function makeSimpleFallbackBg(isTown) {
  return makeCanvas(1280, 720, (g, w, h) => {
    const sky = g.createLinearGradient(0, 0, 0, h * 0.56);
    sky.addColorStop(0, '#3a8fd6');
    sky.addColorStop(1, '#c9eaf9');
    g.fillStyle = sky;
    g.fillRect(0, 0, w, h * 0.58);
    g.fillStyle = '#3aa8c9';
    g.fillRect(w * 0.52, h * 0.4, w * 0.48, h * 0.2);
    g.fillStyle = isTown ? '#d6c198' : '#7eb74f';
    g.fillRect(0, h * 0.52, w, h * 0.48);
  });
}

function makeSimpleFallbackSprite(w, h, fill, shape = 'capsule') {
  const c = makeCanvas(w, h, (g) => {
    g.fillStyle = fill;
    g.strokeStyle = '#1e293b';
    g.lineWidth = 3;
    if (shape === 'circle') {
      g.beginPath();
      g.ellipse(w * 0.5, h * 0.6, w * 0.34, h * 0.28, 0, 0, Math.PI * 2);
      g.fill();
      g.stroke();
    } else {
      g.beginPath();
      g.roundRect(w * 0.28, h * 0.14, w * 0.44, h * 0.78, 18);
      g.fill();
      g.stroke();
    }
  });
  return { canvas: c, width: w, height: h, anchorX: w * 0.5, footY: h - 4 };
}

function makeFallbackSheet(count, w, h, fill, shape = 'capsule') {
  const frames = [];
  for (let i = 0; i < count; i++) {
    frames.push(makeSimpleFallbackSprite(w, h, fill, shape));
  }
  return { frames, refHeight: h - 10 };
}

export function initProceduralFallbacks() {
  state.assets.bg = makeSimpleFallbackBg(false);
  state.assets.bg_town = makeSimpleFallbackBg(true);
  state.assets.fg_fence = null;
  state.assets.fg_signpost = null;
  state.assets.fg_bush = null;
  state.assets.fg_town_well = null;

  const astra = state.assets.characters.astra;
  astra.walkSheets = {
    side: makeFallbackSheet(6, 120, 200, '#5a98c4'),
    front: makeFallbackSheet(6, 120, 200, '#5a98c4'),
    back: makeFallbackSheet(6, 120, 200, '#5a98c4'),
    diag_front: makeFallbackSheet(6, 120, 200, '#5a98c4'),
    diag_back: makeFallbackSheet(6, 120, 200, '#5a98c4')
  };
  astra.actions.attack = makeFallbackSheet(6, 140, 200, '#38bdf8');
  astra.idleViews = null;
  astra.portrait = makeSimpleFallbackSprite(160, 160, '#5a98c4').canvas;

  state.assets.walkSheets = astra.walkSheets;
  state.assets.attackSheet = astra.actions.attack;
  state.assets.idleViews = null;
  state.assets.portraitAstra = astra.portrait;

  const linaFallback = makeSimpleFallbackSprite(120, 200, '#6b8e5a');
  const hornFallback = makeSimpleFallbackSprite(120, 200, '#9c6644');
  state.assets.characters.lina.fallbackSingle = linaFallback;
  state.assets.characters.horn.fallbackSingle = hornFallback;
  state.assets.npc_herbalist = linaFallback;
  state.assets.npc_merchant = hornFallback;

  state.assets.slimeSheet = makeFallbackSheet(4, 100, 100, '#38bdf8', 'circle');
  state.assets.item_windflower = makeSimpleFallbackSprite(90, 90, '#7dd3fc', 'circle');
  state.assets.item_potion = makeSimpleFallbackSprite(90, 90, '#38bdf8', 'circle').canvas;
}

function sliceRect(img, [sx, sy, sw, sh, ax, fy]) {
  const c = document.createElement('canvas');
  c.width = sw;
  c.height = sh;
  c.getContext('2d').drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
  return { canvas: c, width: sw, height: sh, anchorX: ax, footY: fy };
}

function buildSheetFromMeta(img, meta, expectedCount) {
  if (meta && Array.isArray(meta.frames) && meta.frames.length) {
    return {
      frames: meta.frames.map(rect => sliceRect(img, rect)),
      refHeight: meta.refHeight || meta.frames[0][3]
    };
  }
  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;
  const frames = [];
  for (let i = 0; i < expectedCount; i++) {
    const sx = Math.round((i * w) / expectedCount);
    const ex = Math.round(((i + 1) * w) / expectedCount);
    const sw = Math.max(1, ex - sx);
    frames.push(sliceRect(img, [sx, 0, sw, h, sw * 0.5, h - 1]));
  }
  return { frames, refHeight: h };
}

function buildSingleFromMeta(img, meta) {
  if (Array.isArray(meta)) return sliceRect(img, meta);
  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;
  return { canvas: img, width: w, height: h, anchorX: w * 0.5, footY: h - 2 };
}

export function drawPortraitToCanvas(targetCanvas, img, cropTopRatio = 1.0) {
  if (!targetCanvas || !img) return;
  const g = targetCanvas.getContext('2d');
  g.clearRect(0, 0, targetCanvas.width, targetCanvas.height);
  const sw = img.naturalWidth || img.width;
  const sh = (img.naturalHeight || img.height) * cropTopRatio;
  const sc = Math.min(targetCanvas.width / sw, targetCanvas.height / sh);
  const dw = sw * sc, dh = sh * sc;
  g.drawImage(img, 0, 0, sw, sh, (targetCanvas.width - dw) * 0.5, targetCanvas.height - dh, dw, dh);
}

export function refreshPortraitsUI() {
  if (state.assets.portraitAstra) {
    drawPortraitToCanvas(dom.portraitLeftCanvas, state.assets.portraitAstra, 1.0);
    const g = dom.hudAvatar.getContext('2d');
    g.clearRect(0, 0, 44, 44);
    const sw = state.assets.portraitAstra.naturalWidth || state.assets.portraitAstra.width;
    const sh = state.assets.portraitAstra.naturalHeight || state.assets.portraitAstra.height;
    const cropH = sh * 0.52;
    const cropW = cropH;
    const sx = Math.max(0, (sw - cropW) * 0.52);
    g.drawImage(state.assets.portraitAstra, sx, 0, Math.min(cropW, sw - sx), cropH, 0, 0, 44, 44);
  }
  if (state.assets.item_potion) {
    drawPortraitToCanvas(dom.hudPotionCanvas, state.assets.item_potion, 1.0);
  }
}

function applyManifestAsset(def, img) {
  state.loadedFlags[def.key] = true;
  const meta = SPRITES_DATA[def.key] || null;
  const charSet = def.charId ? state.assets.characters[def.charId] : null;

  if (def.kind === 'bg') {
    state.assets[def.key] = img;
    updateSceneRect();
  } else if (def.kind === 'fg') {
    state.assets[def.key] = img;
  } else if (def.kind === 'char_walk' && charSet) {
    charSet.walkSheets[def.dir] = buildSheetFromMeta(img, meta, def.frames || 6);
  } else if (def.kind === 'char_idle' && charSet) {
    const sheet = buildSheetFromMeta(img, meta, def.frames || 4);
    charSet.idleViews = sheet;
    if (def.charId === 'astra') state.assets.idleViews = sheet;
  } else if (def.kind === 'char_action' && charSet) {
    const sheet = buildSheetFromMeta(img, meta, def.frames || 6);
    charSet.actions[def.actionName] = sheet;
    if (def.charId === 'astra' && def.actionName === 'attack') state.assets.attackSheet = sheet;
  } else if (def.kind === 'portrait') {
    const c = buildSingleFromMeta(img, meta).canvas;
    state.assets.characters.astra.portrait = c;
    state.assets.portraitAstra = c;
    refreshPortraitsUI();
  } else if (def.kind === 'npc') {
    const single = buildSingleFromMeta(img, meta);
    state.assets[def.key] = single;
    if (charSet) {
      charSet.fallbackSingle = single;
      charSet.portrait = single.canvas;
    }
  } else if (def.kind === 'slime') {
    state.assets.slimeSheet = buildSheetFromMeta(img, meta, def.frames || 4);
  } else if (def.kind === 'item') {
    state.assets.item_windflower = buildSingleFromMeta(img, meta);
  } else if (def.kind === 'potion') {
    state.assets.item_potion = buildSingleFromMeta(img, meta).canvas;
    refreshPortraitsUI();
  }
}

export async function loadDefaultAssets() {
  // Only load optional character sheets that exist in SPRITES_DATA so zero 404 requests occur
  const activeManifest = ASSET_MANIFEST.filter(def => !def.optional || Boolean(SPRITES_DATA[def.key]));
  const total = activeManifest.length;
  let done = 0;
  let ok = 0;

  const updateProgress = (label) => {
    const pct = Math.round((done / Math.max(1, total)) * 100);
    dom.loadingBarFill.style.width = `${pct}%`;
    dom.loadingStatus.textContent = `${done} / ${total}${label ? ' · ' + label : ''}`;
  };
  updateProgress('准备资源');

  await Promise.all(activeManifest.map(def => new Promise((resolve) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      try {
        applyManifestAsset(def, img);
        ok++;
      } catch (err) {
        console.warn(`[AssetLoader] 资源解析失败 (${def.path}):`, err);
      }
      done++;
      updateProgress(def.label);
      resolve();
    };
    img.onerror = () => {
      console.warn(`[AssetLoader] 资源加载失败，使用程序占位图: ${def.path}`);
      done++;
      updateProgress(def.label);
      resolve();
    };
    img.src = def.path;
  })));

  updateSceneRect();
  refreshPortraitsUI();
  dom.loadingOverlay.classList.add('hidden');
  if (ok < total) {
    showToast(`已载入 ${ok}/${total} 项资源，缺失项已使用占位图`, 3200);
  }
}

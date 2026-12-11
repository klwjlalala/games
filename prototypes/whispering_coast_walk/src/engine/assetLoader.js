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

function drawGreyboxBuilding(g, x, y, w, h, roof, wall, label) {
  g.fillStyle = 'rgba(28, 42, 34, 0.20)';
  g.beginPath();
  g.ellipse(x + w * 0.52, y + h * 0.96, w * 0.62, h * 0.12, 0, 0, Math.PI * 2);
  g.fill();

  g.fillStyle = wall;
  g.fillRect(x, y + h * 0.30, w, h * 0.66);
  g.fillStyle = 'rgba(255,255,255,0.20)';
  g.fillRect(x + w * 0.08, y + h * 0.36, w * 0.08, h * 0.54);

  g.fillStyle = roof;
  g.beginPath();
  g.moveTo(x - w * 0.08, y + h * 0.34);
  g.lineTo(x + w * 0.5, y);
  g.lineTo(x + w * 1.08, y + h * 0.34);
  g.closePath();
  g.fill();
  g.strokeStyle = 'rgba(74, 48, 35, 0.55)';
  g.lineWidth = 5;
  g.stroke();

  g.fillStyle = '#594638';
  g.fillRect(x + w * 0.42, y + h * 0.62, w * 0.18, h * 0.34);
  g.fillStyle = '#bfe4e9';
  g.fillRect(x + w * 0.13, y + h * 0.48, w * 0.18, h * 0.16);
  g.fillRect(x + w * 0.69, y + h * 0.48, w * 0.18, h * 0.16);
  g.strokeStyle = 'rgba(75, 55, 42, 0.65)';
  g.lineWidth = 3;
  g.strokeRect(x + w * 0.13, y + h * 0.48, w * 0.18, h * 0.16);
  g.strokeRect(x + w * 0.69, y + h * 0.48, w * 0.18, h * 0.16);

  g.fillStyle = 'rgba(35, 45, 40, 0.76)';
  g.font = 'bold 19px sans-serif';
  g.textAlign = 'center';
  g.fillText(label, x + w * 0.5, y + h * 1.12);
}

function drawGreyboxRoad(g, points, width, fill = '#c8b28a') {
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.strokeStyle = 'rgba(92, 72, 51, 0.30)';
  g.lineWidth = width + 18;
  g.beginPath();
  points.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y));
  g.stroke();
  g.strokeStyle = fill;
  g.lineWidth = width;
  g.beginPath();
  points.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y));
  g.stroke();
  g.strokeStyle = 'rgba(255, 244, 211, 0.30)';
  g.lineWidth = Math.max(3, width * 0.08);
  g.stroke();
}

function makeGreyboxBackground(kind) {
  return makeCanvas(1280, 720, (g, w, h) => {
    const sky = g.createLinearGradient(0, 0, 0, h * 0.72);
    sky.addColorStop(0, '#77b8d6');
    sky.addColorStop(1, '#d9e8c8');
    g.fillStyle = sky;
    g.fillRect(0, 0, w, h);

    g.fillStyle = 'rgba(255,255,255,0.52)';
    for (const [x, y, rx, ry] of [[180, 105, 75, 22], [560, 82, 92, 25], [1040, 130, 80, 20]]) {
      g.beginPath();
      g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
      g.fill();
    }

    if (kind === 'inn_street') {
      g.fillStyle = '#9bbf8a';
      g.beginPath(); g.moveTo(0, 365); g.quadraticCurveTo(260, 280, 480, 360); g.quadraticCurveTo(840, 250, 1280, 360); g.lineTo(1280, 720); g.lineTo(0, 720); g.closePath(); g.fill();
      g.fillStyle = '#83ad78';
      g.fillRect(0, 445, w, 275);
      drawGreyboxRoad(g, [[640, 720], [625, 610], [640, 510], [620, 435]], 145);
      drawGreyboxRoad(g, [[620, 545], [410, 500], [260, 455]], 76, '#d4bf98');
      drawGreyboxRoad(g, [[645, 540], [845, 490], [1040, 455]], 76, '#d4bf98');
      drawGreyboxBuilding(g, 115, 190, 300, 240, '#a95745', '#e5c99a', '海风旅馆');
      drawGreyboxBuilding(g, 475, 250, 220, 175, '#9c6548', '#d8c39d', '锚与风酒馆');
      drawGreyboxBuilding(g, 825, 195, 285, 225, '#657b78', '#c5b18d', '铁匠铺');
      drawGreyboxBuilding(g, 1010, 355, 190, 145, '#8b6448', '#d5bd91', '木工坊');
      g.fillStyle = '#668b55';
      for (let i = 0; i < 9; i++) {
        const x = 55 + i * 145;
        g.beginPath(); g.arc(x, 610 + (i % 2) * 18, 22 + (i % 3) * 5, 0, Math.PI * 2); g.fill();
      }
      g.fillStyle = 'rgba(255,244,210,0.72)';
      g.fillRect(0, 675, w, 45);
    } else if (kind === 'old_pier') {
      const sea = g.createLinearGradient(0, 250, 0, 560);
      sea.addColorStop(0, '#4b9bb8');
      sea.addColorStop(1, '#1f6c88');
      g.fillStyle = sea;
      g.fillRect(0, 245, w, 330);
      g.strokeStyle = 'rgba(204,239,238,0.28)';
      g.lineWidth = 3;
      for (let i = 0; i < 13; i++) {
        const y = 285 + i * 20;
        g.beginPath(); g.moveTo(40 + (i % 3) * 60, y); g.quadraticCurveTo(420, y - 12, 790 + (i % 4) * 40, y); g.stroke();
      }
      g.fillStyle = '#87ad72';
      g.beginPath(); g.moveTo(0, 470); g.quadraticCurveTo(240, 405, 440, 485); g.quadraticCurveTo(760, 545, 1280, 455); g.lineTo(1280, 720); g.lineTo(0, 720); g.closePath(); g.fill();
      drawGreyboxRoad(g, [[250, 720], [340, 620], [490, 550], [650, 500], [870, 455], [1120, 445]], 90, '#b68c61');
      drawGreyboxRoad(g, [[675, 500], [760, 405], [910, 385]], 62, '#bd9569');
      g.fillStyle = '#8a6948';
      for (let i = 0; i < 12; i++) {
        const x = 660 + i * 40;
        g.fillRect(x, 438 + (i % 2) * 5, 13, 120);
      }
      drawGreyboxBuilding(g, 45, 285, 170, 150, '#b65f4e', '#e0c69c', '渔夫小屋');
      drawGreyboxBuilding(g, 245, 300, 210, 170, '#a95745', '#e5c99a', '旧港鱼市');
      drawGreyboxBuilding(g, 540, 280, 225, 180, '#6e7775', '#c9b995', '港口仓库');
      drawGreyboxBuilding(g, 1050, 165, 105, 250, '#f0eee1', '#e8dfc5', '灯塔');
      g.fillStyle = '#f4e5c2';
      g.fillRect(0, 690, w, 30);
    } else if (kind === 'windmill_hill') {
      g.fillStyle = '#80ad70';
      g.beginPath(); g.moveTo(0, 460); g.quadraticCurveTo(250, 300, 520, 400); g.quadraticCurveTo(850, 250, 1280, 390); g.lineTo(1280, 720); g.lineTo(0, 720); g.closePath(); g.fill();
      g.fillStyle = '#6f9d60';
      g.beginPath(); g.moveTo(0, 540); g.quadraticCurveTo(350, 400, 660, 510); g.quadraticCurveTo(970, 390, 1280, 520); g.lineTo(1280, 720); g.lineTo(0, 720); g.closePath(); g.fill();
      drawGreyboxRoad(g, [[640, 720], [620, 625], [560, 550], [510, 470], [520, 410]], 105, '#c6ae7e');
      drawGreyboxRoad(g, [[600, 590], [410, 545], [250, 520]], 62, '#d1ba8a');
      drawGreyboxRoad(g, [[635, 600], [830, 555], [1030, 520]], 62, '#d1ba8a');

      g.fillStyle = '#d3b65f';
      g.beginPath(); g.moveTo(335, 480); g.lineTo(520, 430); g.lineTo(555, 575); g.lineTo(360, 610); g.closePath(); g.fill();
      g.strokeStyle = 'rgba(119,91,43,0.42)';
      for (let i = 0; i < 12; i++) {
        g.beginPath(); g.moveTo(350 + i * 15, 495 + i * 6); g.lineTo(380 + i * 14, 600 - i * 2); g.stroke();
      }

      drawGreyboxBuilding(g, 110, 315, 220, 155, '#a5b7a0', '#d7e0c6', '草药温室');
      drawGreyboxBuilding(g, 865, 360, 205, 155, '#9c6548', '#d8c39d', '高地农舍');
      g.fillStyle = '#d8c6a0';
      g.fillRect(700, 330, 85, 205);
      g.fillStyle = '#8e6345';
      g.beginPath(); g.moveTo(675, 340); g.lineTo(742, 275); g.lineTo(810, 340); g.closePath(); g.fill();
      g.fillStyle = '#78583e';
      g.fillRect(730, 455, 30, 80);
      const hubX = 742, hubY = 315;
      g.strokeStyle = '#f0e5c6'; g.lineWidth = 17; g.lineCap = 'round';
      for (let i = 0; i < 4; i++) {
        const a = i * Math.PI / 2 + 0.2;
        g.beginPath(); g.moveTo(hubX, hubY); g.lineTo(hubX + Math.cos(a) * 170, hubY + Math.sin(a) * 170); g.stroke();
      }
      g.fillStyle = '#7d6045';
      g.beginPath(); g.arc(hubX, hubY, 18, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#dce8be';
      for (let i = 0; i < 8; i++) {
        const x = 90 + i * 150;
        g.beginPath(); g.ellipse(x, 630 + (i % 2) * 16, 32, 15, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#f3eee0';
        g.beginPath(); g.arc(x + 12, 620 + (i % 2) * 16, 11, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#dce8be';
      }
    }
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
  state.assets.bg_inn_street = makeGreyboxBackground('inn_street');
  state.assets.bg_old_pier = makeGreyboxBackground('old_pier');
  state.assets.bg_windmill_hill = makeGreyboxBackground('windmill_hill');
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

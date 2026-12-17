import { FENCE_LINE, GRID_COLS, GRID_ROWS, SIGN_BASE, WELL_BASE } from '../config/scenes.js';
import { getResidentsInScene } from '../game/residents.js';
import { getItemCount } from '../world/entities/inventory.js';
import { RESOURCE_DEFS } from '../world/definitions/resources.js';
import { curScene, dom, state } from '../state.js';
import { clipWorker, drawGroundItem, drawProp, getResourceAnchor, getWorkPose } from './sceneLayers.js';
import { pickEntityFrame } from './animator.js';
import { getActorScale, getCameraDrawRect, getDepthScale, getFenceDepthY, getResidentHeight, sceneToScreen } from './nav.js';

function drawSoftGlow(ctx, x, y, r, c0, c1) {
  const g = ctx.createRadialGradient(x, y, 2, x, y, r);
  g.addColorStop(0, c0);
  g.addColorStop(1, c1);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function drawResourceNode(ctx, node, camRect, time) {
  const definition = RESOURCE_DEFS[node.resourceId];
  const anchor = getResourceAnchor(node);
  const pos = sceneToScreen(anchor.x, anchor.y, camRect);
  const height = camRect.h * 0.115 * getDepthScale(node.y);
  const art = state.assets.itemIcons[definition.itemId];
  if (node.resourceId === 'fish_trap' || node.resourceId === 'greenhouse_herbs') {
    const basket = node.resourceId === 'fish_trap';
    const painted = drawProp(ctx, state.assets, basket ? 'fish_basket' : 'planter', pos, height * 1.25, layer => {
      if (!node.collected && art) {
        drawGroundItem(layer, art, { x: 0, y: basket ? -0.23 : -0.32 }, basket ? 0.75 : 1.08);
      }
    });
    if (painted) return;
  }
  if (node.collected) return;
  if (node.resourceId === 'iron_ore_cache' && drawProp(ctx, state.assets, 'ore_bin', pos, height * 1.08)) return;
  if (node.resourceId === 'timber_stack' && drawProp(ctx, state.assets, 'planks', pos, height * 1.27)) return;
  if (definition.itemId === 'windflower' && state.assets.item_windflower) {
    const sprite = state.assets.item_windflower;
    const scale = height / sprite.height;
    drawSoftGlow(ctx, pos.x, pos.y - height * 0.45, height * 0.72, 'rgba(125,211,252,0.38)', 'rgba(56,189,248,0)');
    ctx.drawImage(sprite.canvas, pos.x - sprite.anchorX * scale, pos.y - sprite.footY * scale + Math.sin(time * 2.8 + node.phase) * 2.5, sprite.width * scale, sprite.height * scale);
    return;
  }
  if (art) {
    drawGroundItem(ctx, art, pos, height * 0.64);
    return;
  }
  const radius = Math.max(7, height * 0.2);
  drawSoftGlow(ctx, pos.x, pos.y - radius * 0.5, radius * 2.8, 'rgba(255,255,255,0.24)', 'rgba(255,255,255,0)');
  ctx.save();
  ctx.translate(pos.x, pos.y);
  ctx.fillStyle = definition.color;
  ctx.beginPath();
  ctx.ellipse(0, -radius * 0.5, radius * 1.2, radius * 0.82, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.78)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 ' + Math.max(10, radius * 1.25) + 'px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(definition.glyph, 0, -radius * 0.5);
  ctx.restore();
}

function drawMarketCrate(ctx, camRect) {
  const shop = state.inventories.buildings.horn_shop;
  drawProp(ctx, state.assets, 'market_crate', sceneToScreen(0.159, 0.836, camRect), camRect.h * 0.137, layer => {
    for (const [item, x] of [['windflower_potion', -0.18], ['wool', 0.105]]) {
      const art = state.assets.itemIcons[item];
      if (art && getItemCount(shop, item)) drawGroundItem(layer, art, { x, y: -0.31 }, 0.44);
    }
  });
}

function drawWorktop(ctx, scene, rect, time) {
  const display = scene.stockDisplay;
  if (!display) return;
  const inventory = state.inventories.buildings[scene.buildingId];
  const quantity = getItemCount(inventory, display.item);
  const art = state.assets.itemIcons[display.item];
  const pos = sceneToScreen(display.x, display.y, rect);
  if (scene.id === 'fish_market_interior') {
    drawProp(ctx, state.assets, 'market_crate', pos, rect.h * 0.116);
    if (art) {
      // Fill the three painted ice trays as stock arrives.
      for (let i = 0; i < Math.min(quantity, 6); i++) {
        const fish = sceneToScreen(0.765 + (i % 3) * 0.073, i < 3 ? 0.475 : 0.499, rect);
        drawGroundItem(ctx, art, fish, rect.h * 0.076);
      }
    }
  } else if (quantity) {
    const sack = display.item === 'flour' && drawProp(ctx, state.assets, 'flour_sack', pos, rect.h * 0.092);
    if (!sack && art) drawGroundItem(ctx, art, pos, rect.h * 0.069);
  }
  if (!display.recipe || !state.productionJobs.some(job => job.status === 'running' && job.recipeId === display.recipe)) return;
  const forge = scene.id === 'blacksmith_interior';
  const origin = sceneToScreen(display.effectX, display.effectY, rect);
  ctx.save();
  if (forge) drawSoftGlow(ctx, origin.x, origin.y, rect.h * 0.145, 'rgba(255,148,40,0.46)', 'rgba(255,88,20,0)');
  for (let i = 0; i < 16; i++) {
    const t = (time * (forge ? 0.92 : 0.52) + i * 0.618) % 1;
    const x = origin.x + Math.sin(i * 23 + t * 3) * rect.h * (0.012 + 0.024 * t);
    const y = origin.y - t * rect.h * (forge ? 0.105 : 0.064);
    ctx.globalAlpha = Math.sin(t * Math.PI) * 0.74;
    ctx.fillStyle = forge ? '#ffe081' : '#fff7d6';
    ctx.beginPath();
    ctx.arc(x, y, rect.h * (forge ? 0.0022 : 0.0016), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawShadedSprite(ctx, sprite, refHeight, pos, targetH, flipX, el, shadeFactor = 0, opts = {}) {
  const {
    jumpPx = 0,
    squashX = 1,
    squashY = 1,
    bounce = 0,
    breath = 0,
    hitFlash = false,
    dashInvuln = false,
    shadowRxFrac = 0.21
  } = opts;
  const scale = targetH / refHeight;
  const jShrink = Math.max(0.45, 1 - (jumpPx / Math.max(1, targetH)) * 1.4);

  if (el.nightFactor > 0.1) {
    drawSoftGlow(ctx, pos.x, pos.y - targetH * 0.45 - jumpPx, targetH * 0.85, `rgba(253,212,118,${(0.32 * el.nightFactor).toFixed(3)})`, 'rgba(245,168,72,0)');
  }

  // Contact shadow with time-of-day stretch
  const sRx = targetH * shadowRxFrac * jShrink, sRy = targetH * 0.062 * jShrink;
  ctx.save();
  ctx.translate(pos.x + targetH * 0.18 * el.shadowStretchX, pos.y);
  ctx.scale(1 + Math.abs(el.shadowStretchX) * 0.5, sRy / sRx);
  drawSoftGlow(ctx, 0, 0, sRx, `rgba(14,24,24,${(el.shadowAlpha * jShrink).toFixed(3)})`, 'rgba(14,24,24,0)');
  ctx.restore();

  // Atmospheric Haze + Shade + Combat Flash
  const normY = opts.normY ?? 0.85;
  const hazeAlpha = Math.max(0, Math.min(1, (0.86 - normY) / 0.36)) * el.hazeBase;
  const shadeAlpha = shadeFactor * 0.26;
  let drawSource = sprite.canvas;

  if (hazeAlpha > 0.005 || shadeAlpha > 0.005 || hitFlash || dashInvuln) {
    const sc = dom.scratchCanvas, sctx = dom.scratchCtx;
    if (sc.width !== sprite.width || sc.height !== sprite.height) { sc.width = sprite.width; sc.height = sprite.height; }
    sctx.globalCompositeOperation = 'source-over';
    sctx.clearRect(0, 0, sprite.width, sprite.height);
    sctx.drawImage(sprite.canvas, 0, 0);
    sctx.globalCompositeOperation = 'source-atop';
    if (hazeAlpha > 0.005) {
      sctx.fillStyle = `rgba(${Math.round(el.hazeR)},${Math.round(el.hazeG)},${Math.round(el.hazeB)},${hazeAlpha.toFixed(3)})`;
      sctx.fillRect(0, 0, sprite.width, sprite.height);
    }
    if (shadeAlpha > 0.005) {
      sctx.fillStyle = `rgba(12,24,44,${shadeAlpha.toFixed(3)})`;
      sctx.fillRect(0, 0, sprite.width, sprite.height);
    }
    if (dashInvuln) {
      sctx.fillStyle = 'rgba(103,232,249,0.22)';
      sctx.fillRect(0, 0, sprite.width, sprite.height);
    }
    if (hitFlash) {
      sctx.fillStyle = 'rgba(239,68,68,0.58)';
      sctx.fillRect(0, 0, sprite.width, sprite.height);
    }
    sctx.globalCompositeOperation = 'source-over';
    drawSource = sc;
  }

  ctx.save();
  ctx.translate(pos.x, pos.y - bounce - jumpPx);
  ctx.scale((flipX ? -1 : 1) * (1 - breath * 0.4) * squashX, (1 + breath) * squashY);
  ctx.drawImage(drawSource, -sprite.anchorX * scale, -sprite.footY * scale, sprite.width * scale, sprite.height * scale);
  ctx.restore();
}

function drawPlayer(ctx, camRect, el) {
  const c = state.char;
  if (c.invulnTimer > 0 && Math.floor(c.invulnTimer * 16) % 2 === 0) return;

  const animSet = state.assets.characters.astra;
  let actionName = null;
  let actionProgress = 0;
  if (c.attackTimer > 0) {
    actionName = 'attack';
    actionProgress = 1 - c.attackTimer / c.attackDuration;
  } else if (c.actionTimer > 0 && c.actionName) {
    actionName = c.actionName;
    actionProgress = 1 - c.actionTimer / c.actionDuration;
  }

  const picked = pickEntityFrame(animSet, {
    dirKey: c.dirKey,
    flipX: c.flipX,
    facingAngle: c.facingAngle,
    isMoving: c.isMoving,
    isAirborne: c.z > 0,
    vz: c.vz,
    lastFrameIdx: c.lastFrameIdx,
    actionName,
    actionProgress: actionName ? actionProgress : null
  });
  if (!picked) return;

  const { frame: sprite, refHeight, flipX } = picked;
  const pos = sceneToScreen(c.x, c.y, camRect);
  const ds = getActorScale(c.y);
  const targetH = camRect.h * 0.295 * ds;
  const jumpPx = c.z * camRect.h * 0.65 * ds;

  if (c.levelUpTimer > 0) {
    const a = Math.min(1, c.levelUpTimer / 0.8);
    const grad = ctx.createLinearGradient(pos.x, pos.y, pos.x, pos.y - targetH * 2.4);
    grad.addColorStop(0, `rgba(253,224,71,${a * 0.55})`);
    grad.addColorStop(1, 'rgba(253,224,71,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(pos.x - targetH * 0.35, pos.y - targetH * 2.4, targetH * 0.7, targetH * 2.4);
  }

  const breath = c.isMoving || c.attackTimer > 0 || c.actionTimer > 0 ? 0 : Math.sin(c.idleTime * 2.4) * 0.007;
  const bounce = c.isMoving && c.z <= 0 ? Math.abs(Math.sin(c.walkPhase * Math.PI * 2)) * targetH * 0.014 : 0;

  drawShadedSprite(ctx, sprite, refHeight, pos, targetH, flipX, el, c.shadeFactor, {
    normY: c.y,
    jumpPx,
    squashX: c.squashX,
    squashY: c.squashY,
    bounce,
    breath,
    hitFlash: c.hitFlashTimer > 0,
    dashInvuln: c.dashInvulnTimer > 0
  });
}

function drawNpc(ctx, res, camRect, el, pose) {
  const animSet = state.assets.characters[res.id];
  const picked = pickEntityFrame(animSet, {
    dirKey: res.dirKey,
    flipX: res.flipX,
    facingAngle: res.facingAngle,
    isMoving: res.isMoving,
    lastFrameIdx: res.lastFrameIdx,
    actionName: res.animState === 'walk' || res.animState === 'idle' ? null : res.animState,
    actionProgress: null,
    actionTime: res.actionTime,
    actionFps: res.animState === 'gather' || res.animState === 'tend' ? 4.5 : 4.0
  });
  const sp = picked ? picked.frame : state.assets[res.assetKey];
  if (!sp) return;

  const refHeight = picked ? picked.refHeight : sp.height;
  const flipX = picked ? (picked.isAction && res.animState === 'talk' ? false : picked.flipX) : res.facingLeft;
  const pos = pose ? sceneToScreen(pose.x / 1280, pose.foot / 720, camRect) : sceneToScreen(res.x, res.y, camRect);
  if (pos.x < -40 || pos.x > state.viewW + 40) return;
  const targetH = camRect.h * getResidentHeight(res);
  const isSheetAnimated = Boolean(picked && animSet && (animSet.walkSheets?.front || animSet.idleViews || picked.isAction));
  const breath = res.isMoving || (picked && picked.isAction) ? 0 : Math.sin(state.elapsed * 2.2 + (res.id === 'horn' ? 1 : 0)) * 0.006;
  const bounce = res.isMoving
    ? (isSheetAnimated ? Math.abs(Math.sin(res.walkPhase * Math.PI * 2)) * targetH * 0.012 : Math.abs(Math.sin(res.walkBobPhase)) * targetH * 0.016)
    : 0;

  ctx.save();
  if (pose) clipWorker(ctx, pose, camRect);
  drawShadedSprite(ctx, sp, refHeight, pos, targetH, flipX, el, res.shadeFactor || 0, {
    normY: res.y,
    bounce,
    breath,
    shadowRxFrac: 0.20
  });
  ctx.restore();

  const stack = state.inventories.residents[res.id]?.items.find(item => res.id !== 'lina' || item.itemId !== 'windflower_potion');
  const cargo = state.assets.itemIcons[stack?.itemId];
  if (cargo && res.isMoving) {
    drawGroundItem(ctx, cargo, {
      x: pos.x + targetH * (flipX ? -0.17 : 0.17),
      y: pos.y - targetH * 0.42 - bounce
    }, targetH * 0.28);
  }

  // Subtle cozy status dot / star instead of aggressive quest exclamation
  if (!res.speechBubble && !(state.dialogue.open && state.dialogue.residentId === res.id)) {
    const my = pos.y - targetH * 1.1 + Math.sin(state.elapsed * 3.2 + (res.id === 'horn' ? 1.5 : 0)) * 3;
    const col = res.id === 'lina' ? '#86efac' : '#7dd3fc';
    ctx.save();
    ctx.textAlign = 'center';
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = 'rgba(10,18,32,0.82)';
    const mark = '✦ ' + res.shortName;
    ctx.font = 'bold 13px sans-serif';
    ctx.strokeText(mark, pos.x, my);
    ctx.fillStyle = col;
    ctx.fillText(mark, pos.x, my);
    ctx.restore();
  }

  // World Speech Bubble (autonomous barks)
  if (res.speechBubble && !(state.dialogue.open && state.dialogue.residentId === res.id)) {
    const text = res.shortName + ' · ' + res.speechBubble.text;
    const alpha = Math.min(1, res.speechBubble.timer * 1.4);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = '600 11.5px "PingFang SC", "Inter", sans-serif';
    const tw = ctx.measureText(text).width;
    const bw = Math.min(260, tw + 20), bh = 26;
    const bx = Math.max(10, Math.min(state.viewW - bw - 10, pos.x - bw * 0.5));
    const by = pos.y - targetH * 1.15 - bh;

    ctx.fillStyle = 'rgba(11, 19, 34, 0.90)';
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.55)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(bx, by, bw, bh, 10);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#f1f5f9';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, bx + bw * 0.5, by + bh * 0.5 + 0.5, bw - 14);
    ctx.restore();
  }
}

function drawSlime(ctx, sl, camRect) {
  const sheet = state.assets.slimeSheet;
  if (!sheet || !sheet.frames.length) return;
  const pos = sceneToScreen(sl.x, sl.y, camRect);
  const ds = getDepthScale(sl.y), targetH = camRect.h * 0.115 * ds;
  const frame = sheet.frames[sl.aiState === 'telegraph' ? 1 : (Math.floor(sl.hopPhase) % sheet.frames.length)];
  const scale = targetH / sheet.refHeight;

  ctx.save();
  ctx.translate(pos.x, pos.y);
  ctx.scale(1, 0.34);
  drawSoftGlow(ctx, 0, 0, targetH * 0.38, 'rgba(14,24,24,0.35)', 'rgba(14,24,24,0)');
  ctx.restore();

  ctx.save();
  if (sl.hitFlash > 0) ctx.filter = 'brightness(3.2) saturate(0.2)';
  else if (sl.aiState === 'telegraph') ctx.filter = 'sepia(0.8) hue-rotate(-50deg) saturate(2.8)';
  ctx.drawImage(frame.canvas, pos.x - frame.anchorX * scale, pos.y - frame.footY * scale, frame.width * scale, frame.height * scale);
  ctx.restore();

  if (sl.aiState === 'telegraph') {
    ctx.save();
    ctx.font = '900 16px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#f87171';
    ctx.fillText('!', pos.x, pos.y - targetH * 1.18);
    ctx.restore();
  }
  if (sl.hp < sl.maxHp) {
    const bw = Math.max(30, targetH * 0.65), bh = 5, bx = pos.x - bw * 0.5, by = pos.y - targetH * 1.08;
    ctx.fillStyle = 'rgba(0,0,0,0.65)'; ctx.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
    ctx.fillStyle = '#f87171'; ctx.fillRect(bx, by, bw * (sl.hp / sl.maxHp), bh);
  }
}

// The original 1920×1080 transparent sheet contains the well, pavement AND a
// separate wall. The base painting already has the pavement under everyone's feet.
// Follow the foundation and the transparent gap above the wall, never reapply tiles.
const townMasks = {
  roof: new Path2D('M1150 570 H1460 V680 H1150Z'),
  frame: new Path2D('M1150 679 H1460 V764 H1150Z'),
  stone: new Path2D('M1150 763 H1460 V829 L1422 838 L1422 867 L1399 889 L1360 897 Q1245 910 1182 871 L1180 817 L1150 811 Z'),
  wall: new Path2D('M960 956 H1490 L1548 934 L1610 870 L1760 810 V740 H1920 V1080 H960 Z')
};

function drawTownForeground(ctx, part, camRect) {
  const img = state.assets.fg_town_well;
  if (!img) return;
  ctx.save();
  ctx.translate(camRect.x, camRect.y);
  ctx.scale(camRect.w / 1920, camRect.h / 1080);
  ctx.clip(townMasks[part]);
  ctx.drawImage(img, 0, 0, 1920, 1080);
  ctx.restore();
}

function drawInnFurnitureFront(ctx, camRect, part) {
  const points = part === 'counter'
    ? [[0.105, 0.57], [0.34, 0.57], [0.33, 0.67], [0.11, 0.67]]
    : [[0.64, 0.665], [0.89, 0.665], [0.89, 0.72], [0.64, 0.72]];
  const screenPoints = points.map(([x, y]) => sceneToScreen(x, y, camRect));
  ctx.save();
  ctx.beginPath();
  screenPoints.forEach((point, index) => index
    ? ctx.lineTo(point.x, point.y)
    : ctx.moveTo(point.x, point.y));
  ctx.closePath();
  ctx.fillStyle = part === 'counter' ? '#65412d' : '#6b4934';
  ctx.fill();
  ctx.strokeStyle = 'rgba(42, 27, 20, 0.72)';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.restore();
}

function drawForegroundBushParallax(ctx, camRect) {
  const img = state.assets.fg_bush;
  if (!img) return;
  const { x: sx, y: sy } = state.sceneRect;
  const px = (camRect.x - sx) * 0.045;
  const py = (camRect.y - sy) * 0.03;
  const w = camRect.w * 1.02;
  const h = camRect.h * 1.02;
  // Anchor bottom-right expansion with slight parallax shift
  ctx.drawImage(img, camRect.x + px - (w - camRect.w), camRect.y + py - (h - camRect.h), w, h);
}

function drawWaterSparkles(ctx, camRect, el, t, well = false) {
  if (!state.waterSparkles.length) return;
  ctx.save();
  const isNight = el.nightFactor > 0.5;
  for (const sp of state.waterSparkles) {
    if (Boolean(sp.well) !== well) continue;
    const twinkle = Math.max(0, Math.sin(t * sp.speed + sp.phase));
    if (twinkle < 0.35) continue;
    const alpha = Math.pow((twinkle - 0.35) / 0.65, 1.5) * (state.weather === 'rain' ? 0.25 : 0.78);
    const pos = sceneToScreen(sp.x, sp.y, camRect);
    const rx = (6 + 5 * twinkle) * sp.size;
    ctx.fillStyle = isNight
      ? `rgba(191, 219, 254, ${(alpha * 0.72).toFixed(3)})`
      : (el.sunsetFactor > 0.4
          ? `rgba(254, 215, 170, ${alpha.toFixed(3)})`
          : `rgba(255, 255, 255, ${alpha.toFixed(3)})`);
    ctx.beginPath();
    ctx.ellipse(pos.x, pos.y, rx, 1.3 * sp.size, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawGodRays(ctx, sx, sy, sw, sh, el, t) {
  if (el.sunFactor <= 0.05 || state.weather === 'rain') return;
  const beams = curScene().sunbeams || [];
  if (!beams.length) return;

  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  const r = Math.round(255);
  const g = Math.round(248 - 70 * el.sunsetFactor);
  const b = Math.round(215 - 120 * el.sunsetFactor);
  for (let i = 0; i < beams.length; i++) {
    const bm = beams[i];
    const sway = Math.sin(t * 0.35 + i * 1.4) * sw * 0.015;
    const x0 = sx + bm.x * sw + sway;
    const bw = bm.w * sw;
    const alpha = bm.alpha * el.sunFactor * (0.85 + 0.15 * Math.sin(t * 0.6 + i));
    const grad = ctx.createLinearGradient(x0, sy, x0 + sw * 0.18, sy + sh * 0.78);
    grad.addColorStop(0, `rgba(${r},${g},${b},${alpha.toFixed(3)})`);
    grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(x0, sy);
    ctx.lineTo(x0 + bw, sy);
    ctx.lineTo(x0 + bw + sw * 0.22, sy + sh * 0.82);
    ctx.lineTo(x0 + sw * 0.14, sy + sh * 0.82);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawSlashArcs(ctx, camRect) {
  for (const arc of state.slashArcs) {
    const prog = arc.age / arc.maxAge;
    const alpha = Math.max(0, 1 - prog);
    const p = sceneToScreen(arc.x, arc.y, camRect);
    const rad = camRect.h * (arc.comboStep === 3 ? 0.155 : 0.125) * arc.ds * (0.82 + prog * 0.34);
    const sweepDir = arc.comboStep === 2 ? -1 : 1;
    const startA = arc.angle - 1.15 * sweepDir;
    const endA = arc.angle + 1.05 * sweepDir;

    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.scale(1, 0.72);
    ctx.lineCap = 'round';

    // Outer cyan/gold crescent glow
    ctx.strokeStyle = arc.comboStep === 3
      ? `rgba(253, 224, 71, ${(alpha * 0.85).toFixed(3)})`
      : `rgba(56, 189, 248, ${(alpha * 0.85).toFixed(3)})`;
    ctx.lineWidth = (arc.comboStep === 3 ? 13 : 9) * (1 - prog * 0.55) * arc.ds;
    ctx.beginPath();
    ctx.arc(0, 0, rad, startA, endA, sweepDir < 0);
    ctx.stroke();

    // Inner bright core
    ctx.strokeStyle = `rgba(255, 255, 255, ${(alpha * 0.92).toFixed(3)})`;
    ctx.lineWidth = (arc.comboStep === 3 ? 4.5 : 3.2) * (1 - prog * 0.6) * arc.ds;
    ctx.beginPath();
    ctx.arc(0, 0, rad * 0.98, startA + 0.15 * sweepDir, endA - 0.1 * sweepDir, sweepDir < 0);
    ctx.stroke();

    // Finisher double inner crescent
    if (arc.comboStep === 3) {
      ctx.strokeStyle = `rgba(45, 212, 191, ${(alpha * 0.72).toFixed(3)})`;
      ctx.lineWidth = 5 * (1 - prog * 0.5) * arc.ds;
      ctx.beginPath();
      ctx.arc(0, 0, rad * 0.76, startA - 0.1, endA + 0.1);
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawDebugOverlay(ctx, camRect, sc) {
  ctx.save();
  // Blocked nav grid cells
  ctx.fillStyle = 'rgba(239,68,68,0.16)';
  for (let r = 16; r < GRID_ROWS; r++) {
    for (let c = 0; c < GRID_COLS; c++) {
      if (state.navGrid[r * GRID_COLS + c] === 0) {
        const p0 = sceneToScreen(c / GRID_COLS, r / GRID_ROWS, camRect);
        ctx.fillRect(p0.x, p0.y, camRect.w / GRID_COLS, camRect.h / GRID_ROWS);
      }
    }
  }
  // Walkable polygon
  ctx.strokeStyle = 'rgba(74, 222, 128, 0.85)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  sc.walkablePoly.forEach((pt, i) => {
    const p = sceneToScreen(pt.x, pt.y, camRect);
    if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
  });
  ctx.closePath();
  ctx.stroke();

  // Obstacles
  ctx.strokeStyle = 'rgba(248, 113, 113, 0.85)';
  for (const obs of sc.obstacles) {
    ctx.beginPath();
    obs.forEach((pt, i) => {
      const p = sceneToScreen(pt.x, pt.y, camRect);
      if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
    });
    ctx.closePath();
    ctx.stroke();
  }

  // Fence depth line in coast
  if (sc.id === 'coast') {
    const f0 = sceneToScreen(FENCE_LINE.x0, FENCE_LINE.y0, camRect);
    const f1 = sceneToScreen(FENCE_LINE.x1, FENCE_LINE.y1, camRect);
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.9)';
    ctx.beginPath(); ctx.moveTo(f0.x, f0.y); ctx.lineTo(f1.x, f1.y); ctx.stroke();
  }

  // Interaction radii
  ctx.setLineDash([4, 4]);
  ctx.strokeStyle = 'rgba(253, 224, 71, 0.85)';
  [...sc.portals, ...getResidentsInScene(sc.id), ...sc.hotspots].forEach(obj => {
    const p = sceneToScreen(obj.x, obj.y, camRect);
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, obj.radius * camRect.w, obj.radius * camRect.h * 0.65, 0, 0, Math.PI * 2);
    ctx.stroke();
  });

  // Semantic POIs (purple dots + labels)
  ctx.setLineDash([]);
  ctx.font = '700 10.5px ui-monospace, Menlo, monospace';
  ctx.textAlign = 'center';
  for (const poi of Object.values(sc.pois || {})) {
    const p = sceneToScreen(poi.x, poi.y, camRect);
    ctx.fillStyle = 'rgba(192, 132, 252, 0.92)';
    ctx.beginPath(); ctx.arc(p.x, p.y, 4.5, 0, Math.PI * 2); ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(10, 18, 32, 0.88)';
    ctx.strokeText(poi.id, p.x, p.y - 9);
    ctx.fillStyle = '#e9d5ff';
    ctx.fillText(poi.id, p.x, p.y - 9);
  }

  // Resident active A* paths
  for (const res of getResidentsInScene(sc.id)) {
    if (!res.path || !res.path.length) continue;
    ctx.save();
    ctx.strokeStyle = 'rgba(45, 212, 191, 0.85)';
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    const r0 = sceneToScreen(res.x, res.y, camRect);
    ctx.moveTo(r0.x, r0.y);
    res.path.forEach(wp => { const pt = sceneToScreen(wp.x, wp.y, camRect); ctx.lineTo(pt.x, pt.y); });
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

export function renderMinimap() {
  const mctx = dom.mctx, w = dom.minimap.width, h = dom.minimap.height, sc = curScene();
  mctx.clearRect(0, 0, w, h);
  mctx.fillStyle = sc.type === 'interior' ? '#59412f' : '#255e80'; mctx.fillRect(0, 0, w, h);
  const mapY = (ny) => sc.type === 'interior' ? ((ny - 0.35) / 0.65) * h : ((ny - 0.45) / 0.55) * h;

  mctx.beginPath(); sc.walkablePoly.forEach((p, i) => i ? mctx.lineTo(p.x * w, mapY(p.y)) : mctx.moveTo(p.x * w, mapY(p.y))); mctx.closePath();
  mctx.fillStyle = sc.minimapColor || (sc.id === 'town' ? '#cbb286' : (sc.surfaceDefault === 'wood' ? '#b58a61' : '#5c9449')); mctx.fill();
  if (sc.dirtPoly.length) {
    mctx.beginPath(); sc.dirtPoly.forEach((p, i) => i ? mctx.lineTo(p.x * w, mapY(p.y)) : mctx.moveTo(p.x * w, mapY(p.y))); mctx.closePath();
    mctx.fillStyle = '#d4b47c'; mctx.fill();
  }
  for (const portal of sc.portals) {
    mctx.strokeStyle = portal.kind === 'door' || portal.kind === 'exit' ? '#fbbf24' : '#fde047'; mctx.lineWidth = 2; mctx.beginPath(); mctx.arc(portal.x * w, mapY(portal.y), 4.5, 0, Math.PI * 2); mctx.stroke();
  }
  for (const res of getResidentsInScene(sc.id)) {
    mctx.fillStyle = '#4ade80'; mctx.beginPath(); mctx.arc(res.x * w, mapY(res.y), 4, 0, Math.PI * 2); mctx.fill();
  }
  for (const node of state.resourceNodes) {
    if (node.sceneId !== sc.id || node.collected) continue;
    mctx.fillStyle = RESOURCE_DEFS[node.resourceId].color;
    mctx.beginPath();
    mctx.arc(node.x * w, mapY(node.y), 3.2, 0, Math.PI * 2);
    mctx.fill();
  }
  if (sc.id === 'coast') {
    mctx.fillStyle = '#f87171';
    state.slimes.forEach(sl => { if (sl.alive) { mctx.beginPath(); mctx.arc(sl.x * w, mapY(sl.y), 3.2, 0, Math.PI * 2); mctx.fill(); } });
  }
  const px = state.char.x * w, py = mapY(state.char.y);
  mctx.save(); mctx.translate(px, py); mctx.rotate(state.char.facingAngle);
  mctx.fillStyle = 'rgba(56,189,248,0.28)'; mctx.beginPath(); mctx.moveTo(0, 0); mctx.arc(0, 0, 18, -0.5, 0.5); mctx.closePath(); mctx.fill();
  mctx.fillStyle = '#38bdf8'; mctx.strokeStyle = '#ffffff'; mctx.lineWidth = 1.4;
  mctx.beginPath(); mctx.moveTo(7, 0); mctx.lineTo(-5, -4.5); mctx.lineTo(-3, 0); mctx.lineTo(-5, 4.5); mctx.closePath(); mctx.fill(); mctx.stroke();
  mctx.restore();
}

export function render() {
  const ctx = dom.ctx;
  ctx.save();
  ctx.scale(state.dpr, state.dpr);
  ctx.clearRect(0, 0, state.viewW, state.viewH);

  const { x: sx, y: sy, w: sw, h: sh } = state.sceneRect;
  const camRect = getCameraDrawRect(), el = state.envLight, sc = curScene(), t = state.elapsed;
  const indoors = sc.type === 'interior';

  ctx.save();
  ctx.beginPath();
  ctx.rect(sx, sy, sw, sh);
  ctx.clip();

  const bg = state.assets[sc.bgKey];
  if (bg) ctx.drawImage(bg, camRect.x, camRect.y, camRect.w, camRect.h);

  // Sea & well water shimmer
  drawWaterSparkles(ctx, camRect, el, t);

  // Ambient Drifting Cloud Shadows (Daytime & Clear Weather)
  if (!indoors && el.sunFactor > 0.1 && state.weather !== 'rain') {
    ctx.save();
    for (const cs of state.cloudShadows) {
      const cp = sceneToScreen(cs.x, cs.y, camRect);
      ctx.save(); ctx.translate(cp.x, cp.y); ctx.scale(1, cs.ry / cs.rx);
      drawSoftGlow(ctx, 0, 0, cs.rx * camRect.w, `rgba(18, 38, 62, ${(0.11 * el.sunFactor).toFixed(3)})`, 'rgba(18, 38, 62, 0)');
      ctx.restore();
    }
    ctx.restore();
  }

  // Ambient Gliding Coastal Seagulls
  if (!indoors && el.sunFactor > 0.1 && state.weather !== 'rain') {
    ctx.save();
    ctx.strokeStyle = el.sunsetFactor > 0.4 ? 'rgba(255, 224, 195, 0.72)' : 'rgba(255, 255, 255, 0.78)';
    ctx.lineWidth = 1.6;
    ctx.lineCap = 'round';
    for (const g of state.seagulls) {
      const gp = sceneToScreen(g.x, g.y, camRect);
      const flap = Math.sin(g.wingPhase) * g.size * 0.55;
      ctx.beginPath();
      ctx.moveTo(gp.x - g.size, gp.y - flap);
      ctx.quadraticCurveTo(gp.x - g.size * 0.45, gp.y - g.size * 0.45 - flap * 0.3, gp.x, gp.y);
      ctx.quadraticCurveTo(gp.x + g.size * 0.45, gp.y - g.size * 0.45 - flap * 0.3, gp.x + g.size, gp.y - flap);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Portals Glowing Ground Beacons + Rising Wind Motes
  const pulse = 0.65 + 0.35 * Math.sin(t * 3.5);
  for (const portal of sc.portals) {
    const pp = sceneToScreen(portal.x, portal.y, camRect);
    const isDoor = portal.kind === 'door' || portal.kind === 'exit';
    const glow = isDoor ? 'rgba(251,191,36,0.42)' : 'rgba(253,224,71,0.55)';
    const edge = isDoor ? 'rgba(251,191,36,0.92)' : `rgba(253,224,71,${0.55 + 0.35 * pulse})`;
    ctx.save(); ctx.translate(pp.x, pp.y); ctx.scale(1, 0.38);
    drawSoftGlow(ctx, 0, 0, camRect.h * (isDoor ? 0.042 : 0.055) * pulse, glow, 'rgba(253,224,71,0)');
    ctx.strokeStyle = edge; ctx.lineWidth = isDoor ? 2 : 2.5;
    ctx.beginPath();
    if (isDoor) ctx.ellipse(0, 0, camRect.h * 0.026 * pulse, camRect.h * 0.018 * pulse, 0, 0, Math.PI * 2);
    else ctx.arc(0, 0, camRect.h * 0.032 * pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    if (!isDoor) {
      for (const pm of state.portalMotes) {
        const prog = pm.age / pm.maxAge;
        const mp = sceneToScreen(portal.x + pm.offsetX, portal.y - pm.age * pm.speed, camRect);
        const ma = Math.sin(prog * Math.PI) * 0.85;
        ctx.fillStyle = `rgba(254, 240, 138, ${ma.toFixed(3)})`;
        ctx.beginPath(); ctx.arc(mp.x, mp.y, 1.8, 0, Math.PI * 2); ctx.fill();
      }
    }
  }

  // Golden Path Preview, Ripples, Landing Rings & Skill Waves
  if (state.char.path.length > 0) {
    ctx.save(); ctx.strokeStyle = 'rgba(253,224,71,0.72)'; ctx.lineWidth = 2.4; ctx.setLineDash([5, 7]);
    ctx.beginPath(); const p0 = sceneToScreen(state.char.x, state.char.y, camRect); ctx.moveTo(p0.x, p0.y);
    state.char.path.forEach(wp => { const p = sceneToScreen(wp.x, wp.y, camRect); ctx.lineTo(p.x, p.y); });
    ctx.stroke(); ctx.restore();
  }
  for (const r of state.ripples) {
    const p = sceneToScreen(r.x, r.y, camRect), prog = r.age / r.maxAge;
    ctx.save(); ctx.translate(p.x, p.y); ctx.scale(1, 0.36);
    ctx.strokeStyle = `rgba(253,224,71,${(1 - prog) * 0.85})`; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, camRect.h * 0.06 * getDepthScale(r.y) * (0.25 + 0.75 * prog), 0, Math.PI * 2); ctx.stroke(); ctx.restore();
  }
  for (const lr of state.landingRings) {
    const p = sceneToScreen(lr.x, lr.y, camRect), prog = lr.age / lr.maxAge;
    ctx.save(); ctx.translate(p.x, p.y); ctx.scale(1, 0.34);
    ctx.globalAlpha = 1 - prog;
    ctx.strokeStyle = lr.color; ctx.lineWidth = 2.5 * (1 - prog * 0.5);
    ctx.beginPath(); ctx.arc(0, 0, camRect.h * 0.055 * getDepthScale(lr.y) * (0.35 + 0.85 * prog), 0, Math.PI * 2); ctx.stroke(); ctx.restore();
  }
  for (const wv of state.skillWaves) {
    const p = sceneToScreen(wv.x, wv.y, camRect), prog = wv.age / wv.maxAge, rad = camRect.h * 0.34 * getDepthScale(wv.y) * prog;
    ctx.save(); ctx.translate(p.x, p.y); ctx.scale(1, 0.42);
    ctx.strokeStyle = `rgba(45,212,191,${(1 - prog) * 0.92})`; ctx.lineWidth = 5 * (1 - prog * 0.6);
    ctx.beginPath(); ctx.arc(0, 0, rad, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
  }

  // Dash Afterimages
  for (const af of state.afterimages) {
    const sheet = state.assets.walkSheets[af.dirKey] || state.assets.walkSheets.side;
    if (!sheet || !sheet.frames.length) continue;
    const sp = sheet.frames[af.frameIdx % sheet.frames.length];
    const pos = sceneToScreen(af.x, af.y, camRect);
    const ds = getActorScale(af.y), targetH = camRect.h * 0.295 * ds, scale = targetH / sheet.refHeight;
    const jumpPx = af.z * camRect.h * 0.65 * ds;
    const alpha = (1 - af.age / af.maxAge) * 0.36;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(pos.x, pos.y - jumpPx);
    ctx.scale(af.flipX ? -1 : 1, 1);
    ctx.filter = 'brightness(1.35) hue-rotate(15deg) saturate(1.4)';
    ctx.drawImage(sp.canvas, -sp.anchorX * scale, -sp.footY * scale, sp.width * scale, sp.height * scale);
    ctx.restore();
  }

  // Y-Sorting Queue
  const queue = [
    { type: 'player', y: state.char.y, ref: state.char }
  ];
  for (const res of getResidentsInScene(sc.id)) {
    const pose = state.loadedFlags[sc.bgKey] && getWorkPose(res, sc);
    queue.push({ type: 'npc', y: pose ? 0 : res.y, ref: res, pose });
  }
  if (indoors && state.loadedFlags[sc.bgKey]) {
    queue.push({ type: 'worktop', y: 0.01 });
  }
  if (sc.id === 'coast') {
    queue.push({ type: 'fg_fence', layer: 1, y: 0 });
    queue.push({ type: 'fg_signpost', y: SIGN_BASE.y });
    queue.push({ type: 'fg_bush', y: 0.985 });
    state.slimes.forEach(sl => { if (sl.alive) queue.push({ type: 'slime', y: sl.y, ref: sl }); });
  } else if (sc.id === 'town') {
    queue.push({ type: 'town_well', y: WELL_BASE.y });
    queue.push({ type: 'market_crate', y: 0.836 });
    queue.push({ type: 'town_wall', y: 0.96 });
  } else if (sc.id === 'inn_interior' && !state.loadedFlags.bg_inn_interior) {
    queue.push({ type: 'inn_counter_front', y: 0.67 });
    queue.push({ type: 'inn_bed_front', y: 0.72 });
  }
  for (const node of state.resourceNodes) {
    if (node.sceneId !== sc.id) continue;
    if (node.collected && !['fish_trap', 'greenhouse_herbs'].includes(node.resourceId)) continue;
    queue.push({ type: 'resource', y: getResourceAnchor(node).y, ref: node });
  }
  if (sc.id === 'coast') {
    // The slanted fence crosses several depths. Each actor belongs to its own
    // side of it, regardless of where the player or camera is standing.
    for (const item of queue) {
      if (item.layer === 1) continue;
      item.layer = item.ref && item.y < getFenceDepthY(item.ref.x) ? 0 : 2;
    }
  }
  queue.sort((a, b) => (a.layer ?? 0) - (b.layer ?? 0) || a.y - b.y);

  for (const item of queue) {
    if (item.type === 'player') drawPlayer(ctx, camRect, el);
    else if (item.type === 'npc') drawNpc(ctx, item.ref, camRect, el, item.pose);
    else if (item.type === 'worktop') drawWorktop(ctx, sc, camRect, t);
    else if (item.type === 'market_crate') drawMarketCrate(ctx, camRect);
    else if (item.type === 'resource') drawResourceNode(ctx, item.ref, camRect, t);
    else if (item.type === 'slime') drawSlime(ctx, item.ref, camRect);
    else if (item.type === 'town_well') {
      drawTownForeground(ctx, 'roof', camRect);
      drawTownForeground(ctx, 'frame', camRect);
      drawTownForeground(ctx, 'stone', camRect);
      drawWaterSparkles(ctx, camRect, el, t, true);
    } else if (item.type === 'town_wall') drawTownForeground(ctx, 'wall', camRect);
    else if (item.type === 'inn_counter_front') drawInnFurnitureFront(ctx, camRect, 'counter');
    else if (item.type === 'inn_bed_front') drawInnFurnitureFront(ctx, camRect, 'bed');
    else if (item.type === 'fg_bush') drawForegroundBushParallax(ctx, camRect);
    else if (state.assets[item.type]) ctx.drawImage(state.assets[item.type], camRect.x, camRect.y, camRect.w, camRect.h);
  }

  // Directional Sword Crescent Slash Arcs
  drawSlashArcs(ctx, camRect);

  // Ambient Drifting Wind Petals
  if (!indoors && state.weather !== 'rain') {
    for (const pt of state.petals) {
      const pp = sceneToScreen(pt.x, pt.y, camRect);
      ctx.save(); ctx.translate(pp.x, pp.y); ctx.rotate(pt.phase * 0.9);
      ctx.fillStyle = el.nightFactor > 0.5 ? 'rgba(186,230,253,0.42)' : pt.color;
      ctx.beginPath(); ctx.ellipse(0, 0, pt.size * 1.4, pt.size * 0.7, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  }

  // Particles & EXP Orbs
  for (const p of state.particles) {
    const sp = sceneToScreen(p.x, p.y, camRect), a = 1 - p.age / p.maxAge;
    ctx.save(); ctx.translate(sp.x, sp.y);
    if (p.type === 'dust' || p.type === 'water') {
      ctx.fillStyle = p.type === 'water' ? `rgba(125,211,252,${a * 0.85})` : `rgba(244,226,184,${a * 0.72})`;
      ctx.beginPath(); ctx.arc(0, 0, p.size * (0.7 + (1 - a) * 0.7), 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.rotate(p.rot);
      ctx.fillStyle = p.type === 'wind_petal' ? `rgba(94,234,212,${a * 0.9})` : (p.type === 'petal' ? `rgba(255,245,196,${a * 0.85})` : `rgba(134,210,102,${a * 0.85})`);
      ctx.fillRect(-p.size * 0.7, -p.size * 0.35, p.size * 1.4, p.size * 0.7);
    }
    ctx.restore();
  }
  for (const orb of state.expOrbs) {
    const op = sceneToScreen(orb.x, orb.y, camRect);
    drawSoftGlow(ctx, op.x, op.y, 12, 'rgba(56,189,248,0.9)', 'rgba(56,189,248,0)');
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(op.x, op.y, 3.2, 0, Math.PI * 2); ctx.fill();
  }

  // God Rays (Clear Morning/Sunset)
  if (!indoors) drawGodRays(ctx, sx, sy, sw, sh, el, t);

  // Smooth Interpolated Time-of-Day Tint + Night Stars/Fireflies/Lanterns
  if (el.tintA > 0.005) {
    ctx.fillStyle = `rgba(${Math.round(el.tintR)},${Math.round(el.tintG)},${Math.round(el.tintB)},${el.tintA.toFixed(3)})`;
    ctx.fillRect(sx, sy, sw, sh);
  }
  if (el.nightFactor > 0.03) {
    const nf = el.nightFactor;
    for (const nl of (sc.nightLights || [])) {
      const wp = sceneToScreen(nl.x, nl.y, camRect);
      const flick = 0.88 + 0.12 * Math.sin(t * 4.2 + nl.x * 20);
      drawSoftGlow(ctx, wp.x, wp.y, camRect.h * nl.r * flick, `rgba(${nl.color},${(0.45 * nf * flick).toFixed(3)})`, `rgba(${nl.color},0)`);
      if (nl.lantern) {
        ctx.fillStyle = `rgba(255, 246, 200, ${(0.85 * nf).toFixed(3)})`;
        ctx.beginPath(); ctx.arc(wp.x, wp.y, 2.2, 0, Math.PI * 2); ctx.fill();
      }
    }
    for (const st of state.stars) {
      const sp = sceneToScreen(st.x, st.y, camRect);
      const a = (0.3 + 0.7 * Math.abs(Math.sin(t * 2.2 + st.phase))) * nf;
      ctx.fillStyle = `rgba(255,255,235,${a.toFixed(3)})`;
      ctx.beginPath(); ctx.arc(sp.x, sp.y, st.r, 0, Math.PI * 2); ctx.fill();
    }
    for (const ff of state.fireflies) {
      const fp = sceneToScreen(ff.x + Math.sin(t * ff.speed + ff.phase) * 0.015, ff.y + Math.cos(t * ff.speed * 0.8 + ff.phase) * 0.012, camRect);
      const a = (0.4 + 0.6 * Math.sin(t * 3.5 + ff.phase)) * 0.55 * nf;
      drawSoftGlow(ctx, fp.x, fp.y, 8, `rgba(253,224,71,${Math.max(0, a).toFixed(3)})`, 'rgba(253,224,71,0)');
    }
  }

  // Weather overlays remain scoped to outdoor harbor scenes.
  if (!indoors && state.weather === 'fog') {
    const alpha = 0.06 + state.weatherState.intensity * 0.13;
    ctx.fillStyle = 'rgba(205,216,225,' + alpha.toFixed(3) + ')';
    ctx.fillRect(sx, sy, sw, sh);
  } else if (!indoors && state.weather === 'cloudy') {
    const alpha = 0.035 + state.weatherState.intensity * 0.07;
    ctx.fillStyle = 'rgba(35,48,66,' + alpha.toFixed(3) + ')';
    ctx.fillRect(sx, sy, sw, sh);
  } else if (!indoors && state.weather === 'windy') {
    const alpha = 0.035 + state.weatherState.intensity * 0.08;
    ctx.strokeStyle = 'rgba(220,235,245,' + alpha.toFixed(3) + ')';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const x = sx + ((i * 137 + t * 38) % (sw + 70)) - 35;
      const y = sy + ((i * 79 + t * 17) % sh);
      ctx.moveTo(x, y);
      ctx.lineTo(x + 24 + state.weatherState.intensity * 22, y - 2);
    }
    ctx.stroke();
  }

  // Rain Weather Overlay & Puddle Splashes
  if (state.weather === 'rain' && !indoors) {
    const rainIntensity = state.weatherState.intensity;
    ctx.fillStyle = 'rgba(28, 54, 88,' + (0.10 + rainIntensity * 0.16).toFixed(3) + ')'; ctx.fillRect(sx, sy, sw, sh);
    ctx.strokeStyle = 'rgba(205, 232, 255,' + (0.2 + rainIntensity * 0.34).toFixed(3) + ')'; ctx.lineWidth = 1.25;
    ctx.beginPath();
    for (const rd of state.rainDrops) {
      const p0 = sceneToScreen(rd.x, rd.y, camRect);
      ctx.moveTo(p0.x, p0.y); ctx.lineTo(p0.x - rd.len * 0.24, p0.y + rd.len);
    }
    ctx.stroke();
    for (const sp of state.rainSplashes) {
      const p = sceneToScreen(sp.x, sp.y, camRect), prog = sp.age / sp.maxAge;
      const ds = getDepthScale(sp.y);
      ctx.strokeStyle = `rgba(210,238,255,${(1 - prog) * 0.58})`; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.ellipse(p.x, p.y, (3 + prog * 7) * ds, (1 + prog * 2.5) * ds, 0, 0, Math.PI * 2); ctx.stroke();
    }
    if (state.lightningAlpha > 0) {
      ctx.fillStyle = `rgba(230,244,255,${state.lightningAlpha})`; ctx.fillRect(sx, sy, sw, sh);
    }
  }

  // Floating Texts
  for (const ft of state.floatingTexts) {
    const fp = sceneToScreen(ft.x, ft.y, camRect), a = 1 - ft.age / ft.maxAge;
    ctx.save(); ctx.globalAlpha = a; ctx.font = `800 ${ft.size}px Inter, sans-serif`; ctx.textAlign = 'center';
    ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(10,18,32,0.85)'; ctx.strokeText(ft.text, fp.x, fp.y);
    ctx.fillStyle = ft.color; ctx.fillText(ft.text, fp.x, fp.y); ctx.restore();
  }

  // Debug Overlay
  if (state.showDebug) drawDebugOverlay(ctx, camRect, sc);

  // Iris Wipe Overlay
  if (state.iris.active) {
    const maxR = Math.hypot(sw, sh) * 0.72;
    const r = Math.max(0, maxR * (1 - state.iris.progress));
    const cp = sceneToScreen(state.char.x, state.char.y - 0.06, camRect);
    ctx.save();
    ctx.fillStyle = '#04070d';
    ctx.beginPath(); ctx.rect(sx, sy, sw, sh);
    ctx.arc(cp.x, cp.y, r, 0, Math.PI * 2, true);
    ctx.fill(); ctx.restore();
  }

  ctx.restore();
  ctx.restore();

  // Floating World Prompt
  if (state.char.nearInteract && !state.dialogue.open && !state.iris.active) {
    const ni = state.char.nearInteract, hp = sceneToScreen(ni.x, ni.y, camRect);
    // Keep interaction hints above the player and the speaker at every depth.
    const hero = sceneToScreen(state.char.x, state.char.y, camRect);
    hp.y = Math.min(hp.y, hero.y - camRect.h * 0.32 * getActorScale(state.char.y) - 8);
    hp.x = hero.x;
    if (ni.kind === 'npc') {
      const pose = state.loadedFlags[sc.bgKey] && getWorkPose(ni.ref, sc);
      const speaker = sceneToScreen(ni.ref.x, pose ? pose.foot / 720 : ni.ref.y, camRect);
      hp.y = Math.min(hp.y, speaker.y - camRect.h * 0.32 * getActorScale(ni.ref.y) - 20);
    }
    dom.worldPrompt.style.left = `${Math.max(112, Math.min(state.viewW - 112, hp.x))}px`;
    dom.worldPrompt.style.top = `${hp.y}px`;
    dom.worldPromptText.textContent = ni.prompt;
    dom.worldPrompt.classList.add('visible');
  } else {
    dom.worldPrompt.classList.remove('visible');
  }
  renderMinimap();
}

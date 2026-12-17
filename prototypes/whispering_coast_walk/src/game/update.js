import { TIME_MODES } from '../config/scenes.js';
import { recordMillRun } from '../world/simulation/town-life.js';
import { BUILDINGS } from '../world/definitions/buildings.js';
import { getBuildingForHotspot, getBuildingForPortal, getWorkstationForHotspot, isBuildingOpen } from '../world/queries/buildings.js';
import { updateResourceNodes } from '../world/entities/resource-nodes.js';
import { advanceWorldClock } from '../world/simulation/world-clock.js';
import { harborEvent } from '../world/simulation/harbor.js';
import { advanceWeather, getWeatherLabel } from '../world/simulation/weather.js';
import { advanceProductionJobs } from '../world/simulation/production.js';
import { advanceStridePhase } from '../engine/animator.js';
import { audio } from '../engine/audio.js';
import { getActorScale, getCameraDrawRect, getDepthScale, isWalkablePoint, pointInPolygon } from '../engine/nav.js';
import { curScene, dom, showToast, state } from '../state.js';
import { walkTo } from './travel.js';
import { interactWith, damagePlayer, spawnFootParticles, triggerPerfectDodge, update8Direction } from './combat.js';
import {
  applySceneSwitch,
  initSceneAtmospherePoints,
  renderDialogueLine,
  updateTimeHeaderUI,
  gainExperience,
  updateHpUI
} from './dialogue.js';
import { getResidentsInScene, updateResidents } from './residents.js';

let lastClockDisplayKey = '';

export function initLivingEnvironment() {
  state.petals = Array.from({ length: 18 }, (_, i) => ({
    x: Math.random(), y: Math.random(),
    vx: 0.012 + Math.random() * 0.014, vy: 0.004 + Math.random() * 0.008,
    size: 1.8 + Math.random() * 2, phase: Math.random() * Math.PI * 2,
    color: i % 3 === 0 ? 'rgba(255,245,195,0.7)' : 'rgba(255,255,255,0.65)'
  }));
  state.seagulls = Array.from({ length: 5 }, (_, i) => ({
    x: 0.15 + i * 0.18, y: 0.12 + (i % 3) * 0.07,
    vx: 0.014 + Math.random() * 0.012, wingPhase: Math.random() * Math.PI * 2, size: 5 + Math.random() * 4
  }));
  state.cloudShadows = Array.from({ length: 3 }, (_, i) => ({
    x: i * 0.42, y: 0.58 + (i % 2) * 0.22,
    rx: 0.22 + (i % 2) * 0.08, ry: 0.09 + (i % 2) * 0.03,
    vx: 0.016 + i * 0.004, vy: 0.004
  }));
  state.stars = Array.from({ length: 50 }, () => ({
    x: Math.random(), y: Math.random() * 0.40,
    r: 0.8 + Math.random() * 1.4, phase: Math.random() * Math.PI * 2
  }));
  state.fireflies = Array.from({ length: 22 }, () => ({
    x: 0.05 + Math.random() * 0.9, y: 0.52 + Math.random() * 0.44,
    phase: Math.random() * Math.PI * 2, speed: 0.8 + Math.random() * 1.2
  }));
  state.rainDrops = Array.from({ length: 135 }, () => ({
    x: Math.random() * 1.25, y: Math.random(),
    speed: 1.35 + Math.random() * 0.65, len: 14 + Math.random() * 14
  }));
  initSceneAtmospherePoints();
}

function advanceTownRules(dt, quiet = false) {
  const minutes = dt * state.worldClock.timeScale;
  advanceWorldClock(state.worldClock, dt);
  const weatherChanged = advanceWeather(state.weatherState, minutes);
  if (weatherChanged) {
    const tips = { rain: '雨水催着小麦和风铃草生长。', fog: '渔笼收获变慢，出门留意潮声。', windy: '风急浪高，渔笼要多等一会儿。' };
    harborEvent(state, '天气转为' + getWeatherLabel(state.weather) + '。' + (tips[state.weather] || '海湾的视野清爽起来了。'));
  }
  const clockDisplayKey = state.worldClock.dayIndex + ':' + Math.floor(state.worldClock.minuteOfDay);
  if (!quiet && (weatherChanged || clockDisplayKey !== lastClockDisplayKey)) {
    lastClockDisplayKey = clockDisplayKey;
    updateTimeHeaderUI();
    if (weatherChanged) audio.setRainVolume(state.weather === 'rain');
  }

  updateResourceNodes(state.resourceNodes, minutes * 60, state.weatherState);
  for (const job of advanceProductionJobs(state.productionJobs, state.inventories.buildings, minutes)) {
    const maintained = job.recipeId === 'windmill_flour' && recordMillRun(state);
    harborEvent(state, BUILDINGS[job.buildingId].name + '完成了「' + job.name + '」，成品已入库。');
    if (quiet) continue;
    showToast(maintained ? '奥林用了一套备件维护石磨。'
      : job.name + '完成，成品已存入' + BUILDINGS[job.buildingId].name + '库存。', 2600);
  }
}

export async function advanceWhileAway(minutes) {
  if (minutes < 1) return;
  for (const r of state.residents) r.walkPosition = null;
  const timeScale = state.worldClock.timeScale;
  // Match the active loop's maximum frame delta while keeping startup responsive.
  const step = Math.min(0.05, 0.2 / timeScale);
  let remaining = minutes / timeScale;
  let frames = 0;
  while (remaining > 1e-7) {
    const dt = Math.min(step, remaining);
    advanceTownRules(dt, true);
    updateResidents(dt);
    remaining -= dt;
    frames += 1;
    if (frames % 900 === 0) await new Promise(resolve => setTimeout(resolve, 0));
  }
  state.particles.length = 0;
}

export function update(dt) {
  state.elapsed += dt;
  advanceTownRules(dt);

  // Smooth Time-of-Day Lighting Interpolation
  const targetLight = TIME_MODES[state.timeIndex];
  const lightLerp = 1 - Math.exp(-3.2 * dt);
  const el = state.envLight;
  for (const key of [
    'hazeR', 'hazeG', 'hazeB', 'hazeBase',
    'tintR', 'tintG', 'tintB', 'tintA',
    'shadowStretchX', 'shadowAlpha',
    'nightFactor', 'sunFactor', 'sunsetFactor'
  ]) {
    el[key] += (targetLight[key] - el[key]) * lightLerp;
  }

  // Iris Wipe Transition
  if (state.iris.active) {
    if (state.iris.phase === 'closing') {
      state.iris.progress += dt * 2.6;
      if (state.iris.progress >= 1) {
        state.iris.progress = 1;
        applySceneSwitch(state.iris.targetScene, state.iris.targetSpawn);
        state.iris.phase = 'opening';
      }
    } else {
      state.iris.progress -= dt * 2.4;
      if (state.iris.progress <= 0) {
        state.iris.progress = 0;
        state.iris.active = false;
        state.explorer?.sync();
        const destination = state.iris.destination;
        if (destination && !dom.townPanel.open) walkTo(destination.sceneId, destination.stop);
      }
    }
    return;
  }

  // Dialogue Typewriter
  if (state.dialogue.open) {
    const d = state.dialogue, line = d.script[d.index];
    if (line && d.shownChars < line.text.length) {
      d.charTimer += dt;
      if (d.charTimer >= 0.026) {
        d.charTimer = 0;
        d.shownChars++;
        if (d.shownChars % 3 === 0) audio.playTextBlip();
        renderDialogueLine();
      }
    }
  }

  if (state.hitStopTimer > 0) { state.hitStopTimer = Math.max(0, state.hitStopTimer - dt); return; }

  const c = state.char;
  c.idleTime += dt;
  state.cam.trauma = Math.max(0, state.cam.trauma - dt * 2.6);
  if (c.attackTimer > 0) c.attackTimer = Math.max(0, c.attackTimer - dt);
  if (c.actionTimer > 0) {
    c.actionTimer = Math.max(0, c.actionTimer - dt);
    if (c.actionTimer === 0) c.actionName = null;
  }
  if (c.comboWindow > 0) c.comboWindow = Math.max(0, c.comboWindow - dt);
  if (c.skillCooldown > 0) c.skillCooldown = Math.max(0, c.skillCooldown - dt);
  if (c.levelUpTimer > 0) c.levelUpTimer = Math.max(0, c.levelUpTimer - dt);
  if (c.invulnTimer > 0) c.invulnTimer = Math.max(0, c.invulnTimer - dt);
  if (c.dashInvulnTimer > 0) c.dashInvulnTimer = Math.max(0, c.dashInvulnTimer - dt);
  if (c.hitFlashTimer > 0) c.hitFlashTimer = Math.max(0, c.hitFlashTimer - dt);

  // Squash & stretch spring recovery
  c.squashX += (1 - c.squashX) * Math.min(1, dt * 12);
  c.squashY += (1 - c.squashY) * Math.min(1, dt * 12);

  // HP Damage Trail bar update
  if (c.hpTrailDelay > 0) {
    c.hpTrailDelay = Math.max(0, c.hpTrailDelay - dt);
  } else if (c.hpTrail > c.hp) {
    c.hpTrail = Math.max(c.hp, c.hpTrail - 46 * dt);
    updateHpUI();
  }

  if (c.dashTimer <= 0 && c.z <= 0) c.stamina = Math.min(100, c.stamina + 26 * dt);
  dom.staminaText.textContent = Math.round(c.stamina);
  dom.staminaArc.setAttribute('stroke-dashoffset', (87.96 * (1 - c.stamina / 100)).toFixed(1));
  if (c.skillCooldown > 0) {
    dom.skillCdOverlay.textContent = c.skillCooldown.toFixed(1);
    dom.skillCdOverlay.classList.add('active');
  } else {
    dom.skillCdOverlay.classList.remove('active');
  }

  if (state.explorer?.active) {
    updateResidents(dt);
    state.explorer.update(dt);
    return;
  }

  // Jump physics + landing squash & dust ring
  if (c.z > 0 || c.vz !== 0) {
    c.z += c.vz * dt;
    c.vz -= 0.92 * dt;
    if (c.z <= 0) {
      c.z = 0; c.vz = 0;
      c.squashX = 1.18; c.squashY = 0.84;
      state.landingRings.push({ x: c.x, y: c.y, age: 0, maxAge: 0.36, color: 'rgba(255, 248, 225, 0.65)' });
      const surf = spawnFootParticles(c.x, c.y, getDepthScale(c.y), 5);
      audio.playFootstep(surf, getDepthScale(c.y) * 1.2);
    }
  }

  // Movement (Keyboard + Virtual Joystick + A* Path)
  let kx = 0, ky = 0;
  if (!state.dialogue.open && !state.worldMapOpen && !dom.townPanel.open) {
    if (state.keys.has('KeyA') || state.keys.has('ArrowLeft')) kx -= 1;
    if (state.keys.has('KeyD') || state.keys.has('ArrowRight')) kx += 1;
    if (state.keys.has('KeyW') || state.keys.has('ArrowUp')) ky -= 1;
    if (state.keys.has('KeyS') || state.keys.has('ArrowDown')) ky += 1;
    if (state.joyVec.active) { kx += state.joyVec.x; ky += state.joyVec.y; }
  }

  const depthScale = getDepthScale(c.y), baseSpeed = 0.148 * depthScale;
  let desiredVx = 0, desiredVy = 0;

  if (c.dashTimer > 0) {
    c.dashTimer = Math.max(0, c.dashTimer - dt);
    desiredVx = c.dashDirX * 0.42 * depthScale;
    desiredVy = c.dashDirY * 0.42 * depthScale;
    if (Math.random() < 0.72) {
      state.afterimages.push({ x: c.x, y: c.y, z: c.z, dirKey: c.dirKey, flipX: c.flipX, frameIdx: c.lastFrameIdx, age: 0, maxAge: 0.24 });
    }
  } else if (Math.hypot(kx, ky) > 0.12) {
    const len = Math.hypot(kx, ky);
    desiredVx = (kx / len) * baseSpeed;
    desiredVy = (ky / len) * baseSpeed * 0.72;
    c.path = []; c.hasTarget = false; c.pendingInteract = null;
    update8Direction(kx, ky);
  } else if (c.path.length > 0 && !state.dialogue.open) {
    const wp = c.path[0], dx = wp.x - c.x, dy = wp.y - c.y, dist = Math.hypot(dx, dy);
    if (dist < 0.009) {
      c.path.shift();
      if (c.path.length === 0) {
        c.hasTarget = false;
        if (c.pendingInteract) {
          const pi = c.pendingInteract; c.pendingInteract = null;
          // A resident may have left for work since this leg was planned.
          const moved = pi.kind === 'npc' && (pi.ref.sceneId !== state.currentSceneId ||
            Math.hypot(c.x - pi.ref.x, c.y - pi.ref.y) > pi.ref.radius);
          if (moved && pi.stop?.residentId && (pi.stop.retries || 0) < 5) {
            walkTo(pi.ref.sceneId, { ...pi.stop, retries: (pi.stop.retries || 0) + 1 });
          } else interactWith(pi);
        }
      }
    } else {
      const arrive = c.path.length === 1 ? Math.min(1, dist / 0.025) : 1;
      const spd = baseSpeed * (0.4 + 0.6 * arrive);
      desiredVx = (dx / dist) * spd;
      desiredVy = (dy / dist) * spd;
      update8Direction(dx, dy);
    }
  }

  const blend = 1 - Math.exp(-((desiredVx !== 0 || desiredVy !== 0) ? 14 : 16) * dt);
  c.vx += (desiredVx - c.vx) * blend;
  c.vy += (desiredVy - c.vy) * blend;
  const prevX = c.x, prevY = c.y;
  if (Math.hypot(c.vx, c.vy) > 0.001) {
    const nx = c.x + c.vx * dt, ny = c.y + c.vy * dt;
    if (isWalkablePoint(nx, ny)) { c.x = nx; c.y = ny; }
    else if (isWalkablePoint(nx, c.y)) c.x = nx;
    else if (isWalkablePoint(c.x, ny)) c.y = ny;
  }
  c.isMoving = Math.hypot(c.x - prevX, c.y - prevY) > 1e-5;

  if (c.isMoving && c.z <= 0.001) {
    const camRect = getCameraDrawRect();
    advanceStridePhase(c, prevX, prevY, getActorScale(c.y), camRect, 0.295, () => {
      const surf = spawnFootParticles(c.x, c.y, depthScale, 2);
      audio.playFootstep(surf, depthScale);
    });
  }

  // Autonomous Residents Update
  updateResidents(dt);

  // Shade & Dynamic Cinema Camera (Look-ahead + Dialogue Zoom-in)
  const sc = curScene();
  let inShade = false;
  for (const poly of sc.shadeZones) if (pointInPolygon(c.x, c.y, poly)) { inShade = true; break; }
  c.shadeFactor += ((inShade ? 1 : 0) - c.shadeFactor) * Math.min(1, dt * 5);

  const talkingRes = state.dialogue.open && state.dialogue.residentId
    ? state.residents.find(r => r.id === state.dialogue.residentId)
    : null;
  const targetCamX = talkingRes ? (c.x + talkingRes.x) * 0.5 : c.x;
  const targetCamY = talkingRes ? (c.y + talkingRes.y) * 0.5 - 0.03 : c.y;
  const targetZoom = talkingRes ? 1.15 : (state.cameraFollow ? 1.07 : 1.0);
  const targetLookX = talkingRes ? 0 : Math.max(-0.035, Math.min(0.035, c.vx * 0.22));
  const targetLookY = talkingRes ? 0 : Math.max(-0.025, Math.min(0.025, c.vy * 0.16));

  const camLerp = 1 - Math.exp(-3.8 * dt);
  state.cam.x += (targetCamX - state.cam.x) * camLerp;
  state.cam.y += (targetCamY - state.cam.y) * camLerp;
  state.cam.zoom += (targetZoom - state.cam.zoom) * (1 - Math.exp(-4.5 * dt));
  state.cam.lookX += (targetLookX - state.cam.lookX) * (1 - Math.exp(-3.0 * dt));
  state.cam.lookY += (targetLookY - state.cam.lookY) * (1 - Math.exp(-3.0 * dt));

  // Active Slime AI (Coast only)
  if (state.currentSceneId === 'coast' && !state.dialogue.open && !state.worldMapOpen && !dom.townPanel.open) {
    for (const sl of state.slimes) {
      if (!sl.alive) continue;
      if (sl.hitFlash > 0) sl.hitFlash = Math.max(0, sl.hitFlash - dt);
      const distToPlayer = Math.hypot(c.x - sl.x, c.y - sl.y);
      if (distToPlayer < 0.16) sl.aggro = true;
      else if (distToPlayer > 0.30) sl.aggro = false;

      sl.hopPhase = (sl.hopPhase + dt * (sl.aiState === 'telegraph' ? 8 : 3.6)) % 4;
      sl.aiTimer -= dt;

      if (sl.aiState === 'patrol') {
        if (sl.aggro && distToPlayer < 0.17 && sl.aiTimer <= 0) {
          sl.aiState = 'telegraph'; sl.aiTimer = 0.55;
          const d = distToPlayer || 0.01;
          sl.lungeDirX = (c.x - sl.x) / d; sl.lungeDirY = (c.y - sl.y) / d;
        } else if (sl.aiTimer <= 0) {
          sl.aiTimer = 1.3 + Math.random() * 1.4;
          const toHomeX = sl.homeX - sl.x, toHomeY = sl.homeY - sl.y;
          const ang = Math.hypot(toHomeX, toHomeY) > 0.08 ? Math.atan2(toHomeY, toHomeX) : Math.random() * Math.PI * 2;
          sl.vx += Math.cos(ang) * 0.045; sl.vy += Math.sin(ang) * 0.032;
        }
      } else if (sl.aiState === 'telegraph') {
        if (sl.aiTimer <= 0) {
          sl.aiState = 'lunge'; sl.aiTimer = 0.42;
          sl.vx = sl.lungeDirX * 0.24; sl.vy = sl.lungeDirY * 0.18;
        }
      } else if (sl.aiState === 'lunge') {
        if (distToPlayer < 0.06 && c.dashInvulnTimer > 0) {
          triggerPerfectDodge(sl);
        } else if (distToPlayer < 0.055) {
          damagePlayer(12 + Math.floor(Math.random() * 5), sl.x, sl.y);
        }
        if (sl.aiTimer <= 0) { sl.aiState = 'patrol'; sl.aiTimer = 1.25; }
      }

      const nx = sl.x + sl.vx * dt, ny = sl.y + sl.vy * dt;
      if (isWalkablePoint(nx, ny)) { sl.x = nx; sl.y = ny; }
      sl.vx *= Math.exp(-4.2 * dt);
      sl.vy *= Math.exp(-4.2 * dt);
    }
  }

  // EXP Orbs
  for (let i = state.expOrbs.length - 1; i >= 0; i--) {
    const orb = state.expOrbs[i]; orb.age += dt;
    if (orb.age > 0.25) {
      const dx = c.x - orb.x, dy = (c.y - 0.05) - orb.y, d = Math.hypot(dx, dy) || 0.001;
      orb.vx += (dx / d) * 1.4 * dt; orb.vy += (dy / d) * 1.4 * dt;
      if (d < 0.025) {
        state.expOrbs.splice(i, 1);
        gainExperience(10);
        continue;
      }
    }
    orb.x += orb.vx * dt; orb.y += orb.vy * dt;
  }

  // Nearest Interactable
  let near = null, minD = Infinity;
  for (const portal of sc.portals) {
    const dPort = Math.hypot(c.x - portal.x, c.y - portal.y);
    if (dPort < portal.radius && dPort < minD) {
      const building = getBuildingForPortal(sc.id, portal);
      const isOpen = !building || isBuildingOpen(building, TIME_MODES[state.timeIndex].id);
      near = {
        kind: 'portal',
        x: portal.x,
        y: portal.y - 0.07,
        prompt: isOpen ? portal.prompt : `${building.name}已打烊`,
        ref: portal
      };
      minD = dPort;
    }
  }
  for (const res of getResidentsInScene(sc.id)) {
    const dNpc = Math.hypot(c.x - res.x, c.y - res.y);
    if (dNpc < res.radius && dNpc < minD) {
      near = { kind: 'npc', x: res.x, y: res.y - 0.14, prompt: `与${res.name}攀谈`, ref: res };
      minD = dNpc;
    }
  }
  for (const node of state.resourceNodes) {
    if (node.sceneId !== sc.id || node.collected) continue;
    const d = Math.hypot(c.x - node.x, c.y - node.y);
    if (d < node.radius && d < minD) {
      near = { kind: 'resource', x: node.x, y: node.y - 0.07, prompt: node.prompt, ref: node };
      minD = d;
    }
  }
  for (const hs of sc.hotspots) {
    const d = Math.hypot(c.x - hs.x, c.y - hs.y);
    if (d < hs.radius && d < minD) {
      const workstation = getWorkstationForHotspot(sc.id, hs);
      const building = getBuildingForHotspot(sc.id, hs) || workstation?.building;
      const isOpen = !building || isBuildingOpen(building, TIME_MODES[state.timeIndex].id);
      near = {
        kind: 'lore',
        x: hs.x,
        y: hs.y - 0.12,
        prompt: building && !isOpen ? `${building.name}已打烊` : hs.prompt,
        ref: hs
      };
      minD = d;
    }
  }
  c.nearInteract = near;
  dom.btnInteract.classList.toggle('glow', Boolean(near));

  // Rain Weather, Puddle Splashes & Coastal Thunder
  if (state.weather === 'rain' && curScene().type !== 'interior') {
    for (const rd of state.rainDrops) {
      rd.x -= rd.speed * 0.24 * dt; rd.y += rd.speed * dt;
      if (rd.y > 1.02) {
        if (Math.random() < 0.34) {
          const sx = Math.random();
          const sy = 0.52 + Math.random() * 0.45;
          if (isWalkablePoint(sx, sy)) {
            state.rainSplashes.push({ x: sx, y: sy, age: 0, maxAge: 0.32 });
          }
        }
        rd.y = -0.05; rd.x = Math.random() * 1.25;
      }
    }
    for (let i = state.rainSplashes.length - 1; i >= 0; i--) {
      state.rainSplashes[i].age += dt;
      if (state.rainSplashes[i].age >= state.rainSplashes[i].maxAge) state.rainSplashes.splice(i, 1);
    }
    state.lightningCooldown -= dt;
    if (state.lightningCooldown <= 0) {
      state.lightningAlpha = 0.30;
      state.lightningCooldown = 7 + Math.random() * 9;
      audio.playThunder();
    }
    if (state.lightningAlpha > 0) state.lightningAlpha = Math.max(0, state.lightningAlpha - dt * 1.4);
  } else {
    state.lightningAlpha = 0;
  }

  // VFX Updates
  for (let i = state.ripples.length - 1; i >= 0; i--) { state.ripples[i].age += dt; if (state.ripples[i].age >= state.ripples[i].maxAge) state.ripples.splice(i, 1); }
  for (let i = state.particles.length - 1; i >= 0; i--) { const p = state.particles[i]; p.age += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += dt * 4.5; if (p.age >= p.maxAge) state.particles.splice(i, 1); }
  for (let i = state.afterimages.length - 1; i >= 0; i--) { state.afterimages[i].age += dt; if (state.afterimages[i].age >= state.afterimages[i].maxAge) state.afterimages.splice(i, 1); }
  for (let i = state.skillWaves.length - 1; i >= 0; i--) { state.skillWaves[i].age += dt; if (state.skillWaves[i].age >= state.skillWaves[i].maxAge) state.skillWaves.splice(i, 1); }
  for (let i = state.slashArcs.length - 1; i >= 0; i--) { state.slashArcs[i].age += dt; if (state.slashArcs[i].age >= state.slashArcs[i].maxAge) state.slashArcs.splice(i, 1); }
  for (let i = state.landingRings.length - 1; i >= 0; i--) { state.landingRings[i].age += dt; if (state.landingRings[i].age >= state.landingRings[i].maxAge) state.landingRings.splice(i, 1); }
  for (let i = state.floatingTexts.length - 1; i >= 0; i--) { const ft = state.floatingTexts[i]; ft.age += dt; ft.y -= 0.035 * dt; if (ft.age >= ft.maxAge) state.floatingTexts.splice(i, 1); }
  for (const pm of state.portalMotes) { pm.age += dt; if (pm.age >= pm.maxAge) { pm.age = 0; pm.offsetX = (Math.random() - 0.5) * 0.045; } }
  for (const pt of state.petals) { pt.phase += dt * 1.8; pt.x += (pt.vx + Math.sin(pt.phase) * 0.005) * dt; pt.y += (pt.vy + Math.cos(pt.phase * 0.8) * 0.004) * dt; if (pt.x > 1.04) pt.x = -0.04; if (pt.y > 1.04) pt.y = -0.04; }
  for (const g of state.seagulls) { g.wingPhase += dt * 5.2; g.x += g.vx * dt; g.y += Math.sin(g.wingPhase * 0.3) * 0.003 * dt; if (g.x > 1.08) { g.x = -0.08; g.y = 0.08 + Math.random() * 0.22; } }
  for (const cs of state.cloudShadows) { cs.x += cs.vx * dt; cs.y += cs.vy * dt; if (cs.x - cs.rx > 1.05) { cs.x = -cs.rx - 0.1; cs.y = 0.55 + Math.random() * 0.35; } }
}

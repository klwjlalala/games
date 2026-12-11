export function vectorTo8Dir(dx, dy) {
  const rad = Math.atan2(dy, dx);
  let deg = rad * (180 / Math.PI);
  if (deg < 0) deg += 360;

  let dirKey = 'side';
  let flipX = false;
  if (deg >= 67.5 && deg < 112.5) { dirKey = 'front'; flipX = false; }
  else if (deg >= 112.5 && deg < 157.5) { dirKey = 'diag_front'; flipX = false; }
  else if (deg >= 157.5 && deg < 202.5) { dirKey = 'side'; flipX = false; }
  else if (deg >= 202.5 && deg < 247.5) { dirKey = 'diag_back'; flipX = false; }
  else if (deg >= 247.5 && deg < 292.5) { dirKey = 'back'; flipX = false; }
  else if (deg >= 292.5 && deg < 337.5) { dirKey = 'diag_back'; flipX = true; }
  else if (deg >= 337.5 || deg < 22.5) { dirKey = 'side'; flipX = true; }
  else { dirKey = 'diag_front'; flipX = true; }

  return { dirKey, flipX, angle: rad };
}

export function updateEntityDirection(entity, dx, dy, dt = 0, hysteresis = 0) {
  if (Math.hypot(dx, dy) < 1e-5) return;
  const next = vectorTo8Dir(dx, dy);
  entity.facingAngle = next.angle;

  if (hysteresis > 0 && entity.dirHoldTimer > 0 && (next.dirKey !== entity.dirKey || next.flipX !== entity.flipX)) {
    entity.dirHoldTimer = Math.max(0, entity.dirHoldTimer - dt);
    return;
  }

  if (next.dirKey !== entity.dirKey || next.flipX !== entity.flipX) {
    entity.dirKey = next.dirKey;
    entity.flipX = next.flipX;
    entity.dirHoldTimer = hysteresis;
  }
}

export function advanceStridePhase(entity, prevX, prevY, depthScale, camRect, refHFrac, onFootstep) {
  const stepPx = Math.hypot((entity.x - prevX) * camRect.w, (entity.y - prevY) * camRect.h * 1.25);
  if (stepPx <= 1e-4) return;
  const stridePx = Math.max(12, camRect.h * refHFrac * depthScale * 0.92);
  entity.walkPhase = (entity.walkPhase + stepPx / stridePx) % 1;
  const fi = Math.floor(entity.walkPhase * 6) % 6;
  if (fi !== entity.lastFrameIdx) {
    entity.lastFrameIdx = fi;
    if ((fi === 0 || fi === 3) && onFootstep) {
      onFootstep(fi);
    }
  }
}

export function pickEntityFrame(animSet, opts = {}) {
  if (!animSet) return null;
  const {
    dirKey = 'front',
    flipX = false,
    facingAngle = Math.PI / 2,
    isMoving = false,
    isAirborne = false,
    vz = 0,
    lastFrameIdx = 0,
    actionName = null,
    actionProgress = null,
    actionTime = 0,
    actionFps = 6
  } = opts;

  // 1. Active one-shot or looping action sheet
  if (actionName && animSet.actions && animSet.actions[actionName]) {
    const sheet = animSet.actions[actionName];
    if (sheet && sheet.frames && sheet.frames.length) {
      let idx;
      if (actionName === 'attack') {
        const prog = actionProgress ?? 0;
        idx = Math.min(sheet.frames.length - 1, Math.floor(prog * sheet.frames.length));
        return {
          frame: sheet.frames[idx],
          refHeight: sheet.refHeight,
          flipX: Math.cos(facingAngle) > 0,
          isAction: true
        };
      }
      if (actionProgress !== null && actionProgress !== undefined) {
        idx = Math.min(sheet.frames.length - 1, Math.floor(actionProgress * sheet.frames.length));
      } else {
        idx = Math.floor(actionTime * actionFps) % sheet.frames.length;
      }
      return {
        frame: sheet.frames[idx],
        refHeight: sheet.refHeight,
        flipX: actionName === 'gather' || actionName === 'drink' ? flipX : (actionName === 'talk' ? false : flipX),
        isAction: true
      };
    }
  }

  // 1b. Airborne jump animation sheet
  if (isAirborne && animSet.actions?.jump?.frames?.length) {
    const sheet = animSet.actions.jump;
    const rawIdx = vz > 0.16 ? 0 : (vz > 0.04 ? 1 : (vz >= -0.08 ? 2 : 3));
    const idx = Math.min(sheet.frames.length - 1, rawIdx);
    const cosA = Math.cos(facingAngle);
    const jumpFlipX = cosA > 0.15 ? true : (cosA < -0.15 ? false : flipX);
    return {
      frame: sheet.frames[idx],
      refHeight: sheet.refHeight,
      flipX: jumpFlipX,
      isAction: true
    };
  }

  // 2. 8-direction walk cycle
  const walkSheet = animSet.walkSheets?.[dirKey]
    || animSet.walkSheets?.side
    || animSet.walkSheets?.front;

  if (!isMoving && !isAirborne && animSet.idleViews && animSet.idleViews.frames.length === 4) {
    const map = { front: 0, diag_front: 1, side: 2, diag_back: 3, back: 3 };
    const idleIdx = map[dirKey] ?? 0;
    return {
      frame: animSet.idleViews.frames[idleIdx],
      refHeight: animSet.idleViews.refHeight,
      flipX,
      isAction: false
    };
  }

  if (walkSheet && walkSheet.frames && walkSheet.frames.length) {
    const idx = (isMoving || isAirborne)
      ? (lastFrameIdx % walkSheet.frames.length)
      : Math.min(1, walkSheet.frames.length - 1);
    return {
      frame: walkSheet.frames[idx],
      refHeight: walkSheet.refHeight,
      flipX,
      isAction: false
    };
  }

  // 3. Fallback single static sprite
  if (animSet.fallbackSingle) {
    return {
      frame: animSet.fallbackSingle,
      refHeight: animSet.fallbackSingle.height,
      flipX,
      isAction: false
    };
  }
  return null;
}

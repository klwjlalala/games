import { FENCE_LINE, GRID_COLS, GRID_ROWS } from '../config/scenes.js';
import { curScene, dom, state } from '../state.js';

export function pointInPolygon(px, py, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x, yi = poly[i].y, xj = poly[j].x, yj = poly[j].y;
    const intersect = ((yi > py) !== (yj > py)) && (px < (xj - xi) * (py - yi) / ((yj - yi) || 1e-9) + xi);
    if (intersect) inside = !inside;
  }
  return inside;
}

export function isWalkablePoint(nx, ny, scene = curScene()) {
  if (nx < 0.01 || nx > 0.99 || ny < 0.01 || ny > 0.99) return false;
  if (!pointInPolygon(nx, ny, scene.walkablePoly)) return false;
  for (const obs of scene.obstacles) {
    if (pointInPolygon(nx, ny, obs)) return false;
  }
  return true;
}

const residentNavGrids = new WeakMap();

function fillNavGrid(grid, scene) {
  for (let r = 0; r < GRID_ROWS; r++) {
    for (let c = 0; c < GRID_COLS; c++) {
      grid[r * GRID_COLS + c] = isWalkablePoint((c + 0.5) / GRID_COLS, (r + 0.5) / GRID_ROWS, scene) ? 1 : 0;
    }
  }
  return grid;
}

export function buildNavGrid() {
  fillNavGrid(state.navGrid, curScene());
}

function navigationGrid(scene) {
  if (scene === curScene()) return state.navGrid;
  if (!residentNavGrids.has(scene)) {
    residentNavGrids.set(scene, fillNavGrid(new Uint8Array(GRID_COLS * GRID_ROWS), scene));
  }
  return residentNavGrids.get(scene);
}

export function cellToNorm(c, r) {
  return { x: (c + 0.5) / GRID_COLS, y: (r + 0.5) / GRID_ROWS };
}

export function normToCell(nx, ny) {
  return {
    c: Math.max(0, Math.min(GRID_COLS - 1, Math.floor(nx * GRID_COLS))),
    r: Math.max(0, Math.min(GRID_ROWS - 1, Math.floor(ny * GRID_ROWS)))
  };
}

function findNearestWalkableCell(c0, r0, grid) {
  if (grid[r0 * GRID_COLS + c0] === 1) return { c: c0, r: r0 };
  let best = null, bestD = Infinity;
  for (let rad = 1; rad <= 22; rad++) {
    for (let dr = -rad; dr <= rad; dr++) {
      for (let dc = -rad; dc <= rad; dc++) {
        if (Math.abs(dr) !== rad && Math.abs(dc) !== rad) continue;
        const c = c0 + dc, r = r0 + dr;
        if (c < 0 || c >= GRID_COLS || r < 0 || r >= GRID_ROWS) continue;
        if (grid[r * GRID_COLS + c] === 1) {
          const d = dc * dc + dr * dr;
          if (d < bestD) { bestD = d; best = { c, r }; }
        }
      }
    }
    if (best) return best;
  }
  return null;
}

export function hasLineOfSight(ax, ay, bx, by, scene = curScene()) {
  // Sampling can miss a thin slice of the fence at a corner. Check the segment
  // against every boundary before allowing a shortcut between walkable points.
  const dx = bx - ax, dy = by - ay;
  function crosses(poly) {
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const p = poly[j], q = poly[i];
      const ex = q.x - p.x, ey = q.y - p.y;
      const det = dx * ey - dy * ex;
      if (Math.abs(det) < 1e-12) continue;
      const t = ((p.x - ax) * ey - (p.y - ay) * ex) / det;
      const u = ((p.x - ax) * dy - (p.y - ay) * dx) / det;
      if (t > 0 && t < 1 && u >= 0 && u <= 1) return true;
    }
    return false;
  }
  return !crosses(scene.walkablePoly) && !scene.obstacles.some(crosses);
}

export function findPathAStar(startX, startY, goalX, goalY, scene = curScene()) {
  if (![startX, startY, goalX, goalY].every(Number.isFinite)) return [];
  if (!isWalkablePoint(startX, startY, scene)) return [];
  const grid = navigationGrid(scene);

  const s0 = normToCell(startX, startY), g0 = normToCell(goalX, goalY);
  const sCell = findNearestWalkableCell(s0.c, s0.r, grid);
  const gCell = findNearestWalkableCell(g0.c, g0.r, grid);
  if (!sCell || !gCell) return [];

  const finalGoal = isWalkablePoint(goalX, goalY, scene) ? { x: goalX, y: goalY } : cellToNorm(gCell.c, gCell.r);
  if (!isWalkablePoint(finalGoal.x, finalGoal.y, scene)) return [];
  if (hasLineOfSight(startX, startY, finalGoal.x, finalGoal.y, scene)) return [finalGoal];

  const total = GRID_COLS * GRID_ROWS;
  const gScore = new Float32Array(total).fill(Infinity);
  const fScore = new Float32Array(total).fill(Infinity);
  const cameFrom = new Int32Array(total).fill(-1);
  const closed = new Uint8Array(total);
  const open = [];
  const startIdx = sCell.r * GRID_COLS + sCell.c;
  const goalIdx = gCell.r * GRID_COLS + gCell.c;
  gScore[startIdx] = 0;
  fScore[startIdx] = Math.hypot(gCell.c - sCell.c, gCell.r - sCell.r);
  open.push(startIdx);

  const dirs = [[1,0,1],[-1,0,1],[0,1,1],[0,-1,1],[1,1,1.414],[1,-1,1.414],[-1,1,1.414],[-1,-1,1.414]];
  let found = false;
  while (open.length > 0) {
    let bestPos = 0;
    for (let i = 1; i < open.length; i++) if (fScore[open[i]] < fScore[open[bestPos]]) bestPos = i;
    const curr = open.splice(bestPos, 1)[0];
    if (curr === goalIdx) { found = true; break; }
    closed[curr] = 1;
    const cc = curr % GRID_COLS, cr = (curr - cc) / GRID_COLS;
    for (const [dc, dr, cost] of dirs) {
      const nc = cc + dc, nr = cr + dr;
      if (nc < 0 || nc >= GRID_COLS || nr < 0 || nr >= GRID_ROWS) continue;
      const nIdx = nr * GRID_COLS + nc;
      if (closed[nIdx] || grid[nIdx] === 0) continue;
      if (dc !== 0 && dr !== 0 && (grid[cr * GRID_COLS + nc] === 0 || grid[nr * GRID_COLS + cc] === 0)) continue;
      const tg = gScore[curr] + cost;
      if (tg < gScore[nIdx]) {
        cameFrom[nIdx] = curr;
        gScore[nIdx] = tg;
        fScore[nIdx] = tg + Math.hypot(gCell.c - nc, gCell.r - nr);
        if (!open.includes(nIdx)) open.push(nIdx);
      }
    }
  }
  if (!found) return [];

  const rawPts = [];
  let curr = goalIdx;
  while (curr !== -1 && curr !== startIdx) {
    const cc = curr % GRID_COLS, cr = (curr - cc) / GRID_COLS;
    rawPts.push(cellToNorm(cc, cr));
    curr = cameFrom[curr];
  }
  rawPts.reverse();
  if (rawPts.length > 0) rawPts[rawPts.length - 1] = finalGoal;

  const smoothed = [];
  let anchor = { x: startX, y: startY }, i = 0;
  while (i < rawPts.length) {
    let furthest = -1;
    for (let j = rawPts.length - 1; j >= i; j--) {
      if (hasLineOfSight(anchor.x, anchor.y, rawPts[j].x, rawPts[j].y, scene)) {
        furthest = j;
        break;
      }
    }
    if (furthest < 0) return [];
    smoothed.push(rawPts[furthest]);
    anchor = rawPts[furthest];
    i = furthest + 1;
  }
  return smoothed;
}

export function getDepthScale(ny) {
  const t = Math.max(0, Math.min(1, (ny - 0.50) / (0.96 - 0.50)));
  return 0.26 + (1.18 - 0.26) * Math.pow(t, 1.15);
}

// Height of a standing adult at 70% and 95% of each painted scene.
// Keep the simulation's speed curve independent of the artwork.
const ROOM_HEIGHTS = [0.355, 0.47];
export function getActorScale(ny, scene = curScene()) {
  const heights = scene.type === 'interior' ? ROOM_HEIGHTS : scene.actorHeight;
  if (!heights) return getDepthScale(ny);
  const [far, near] = heights;
  return (far + (near - far) * ((ny - 0.70) / 0.25)) / 0.295;
}

export function getResidentHeight(resident) {
  return (resident.id === 'nia' ? 0.237 : 0.285) * getActorScale(resident.y);
}

export function getFenceDepthY(nx) {
  const t = Math.max(0, Math.min(1, (nx - FENCE_LINE.x0) / (FENCE_LINE.x1 - FENCE_LINE.x0)));
  return FENCE_LINE.y0 + (FENCE_LINE.y1 - FENCE_LINE.y0) * t;
}

export function updateSceneRect() {
  state.viewW = window.innerWidth;
  state.viewH = window.innerHeight;
  state.dpr = Math.min(window.devicePixelRatio || 1, 2);
  dom.scene.width = Math.round(state.viewW * state.dpr);
  dom.scene.height = Math.round(state.viewH * state.dpr);
  dom.scene.style.width = `${state.viewW}px`;
  dom.scene.style.height = `${state.viewH}px`;

  const bg = state.assets[curScene().bgKey];
  const imgW = bg ? (bg.naturalWidth || bg.width || 1920) : 1920;
  const imgH = bg ? (bg.naturalHeight || bg.height || 1080) : 1080;
  const imgAspect = imgW / imgH, viewAspect = state.viewW / state.viewH;
  let w, h, x, y;
  if (viewAspect < 1.12) {
    // Keep a usable vertical play area and pan horizontally with the traveler on phones.
    w = state.viewW;
    h = Math.max(w / imgAspect, state.viewH * 0.72);
    x = 0;
    y = (state.viewH - h) * 0.5;
  } else if (viewAspect > imgAspect) {
    h = state.viewH; w = h * imgAspect; x = (state.viewW - w) * 0.5; y = 0;
  } else {
    w = state.viewW; h = w / imgAspect; x = 0; y = (state.viewH - h) * 0.5;
  }
  state.sceneRect = { x, y, w, h };
}

export function getCameraDrawRect() {
  const { x: sx, y: sy, w: sw, h: sh } = state.sceneRect;
  const z = state.cam.zoom;
  const bg = state.assets[curScene().bgKey];
  const aspect = bg?.width && bg?.height ? bg.width / bg.height : 16 / 9;
  const zh = sh * z, zw = Math.max(sw, sh * aspect) * z;
  const focusX = state.cam.x + state.cam.lookX;
  const focusY = state.cam.y + state.cam.lookY;
  let ox = sx + sw * 0.5 - focusX * zw;
  let oy = sy + sh * 0.5 - focusY * zh;
  ox = Math.max(sx + sw - zw, Math.min(sx, ox));
  oy = Math.max(sy + sh - zh, Math.min(sy, oy));

  if (state.cam.trauma > 0.001) {
    const mag = state.cam.trauma * state.cam.trauma * 9.0;
    const t = state.elapsed * 42;
    ox += (Math.sin(t * 1.7) * 0.6 + (Math.random() - 0.5) * 0.8) * mag;
    oy += (Math.cos(t * 2.1) * 0.6 + (Math.random() - 0.5) * 0.8) * mag;
  }
  return { x: ox, y: oy, w: zw, h: zh };
}

export function screenToScene(clientX, clientY) {
  const rect = dom.scene.getBoundingClientRect();
  const camRect = getCameraDrawRect();
  return {
    nx: (clientX - rect.left - camRect.x) / camRect.w,
    ny: (clientY - rect.top - camRect.y) / camRect.h
  };
}

export function sceneToScreen(nx, ny, camRect = getCameraDrawRect()) {
  return { x: camRect.x + nx * camRect.w, y: camRect.y + ny * camRect.h };
}

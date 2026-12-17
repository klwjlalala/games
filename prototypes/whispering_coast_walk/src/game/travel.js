import { SCENES } from '../config/scenes.js';
import { findPathAStar, isWalkablePoint } from '../engine/nav.js';
import { curScene, showToast, state } from '../state.js';
import { SPACE_CONNECTIONS } from '../world/definitions/connections.js';
import { OUTDOOR_SPACES } from '../world/definitions/spaces.js';
import { findSpaceRoute } from '../world/queries/space-graph.js';

export function routeTo(sceneId) {
  const here = curScene();
  const there = SCENES[sceneId];
  if (!there) return null;
  return findSpaceRoute(OUTDOOR_SPACES, SPACE_CONNECTIONS,
    here.exteriorSceneId || here.id, there.exteriorSceneId || there.id);
}

// Leave room for both silhouettes at a conversation or an occupied workstation.
export function approachPath(ref) {
  const c = state.char;
  const occupants = state.residents.filter(r => r.sceneId === state.currentSceneId &&
    Math.hypot(r.x - ref.x, r.y - ref.y) < 0.10);
  if (occupants.length) {
    const side = c.x < ref.x ? -1 : 1;
    const offset = Math.min(0.082, ref.radius - 0.014);
    for (const sign of [side, -side]) {
      const x = ref.x + sign * offset, y = ref.y + 0.012;
      if (!isWalkablePoint(x, y) || occupants.some(r => Math.abs(r.x - x) < 0.06)) continue;
      const path = findPathAStar(c.x, c.y, x, y);
      if (path.length) return path;
    }
  }
  return findPathAStar(c.x, c.y, ref.x, ref.y);
}

// Only plan one leg at a time. Crossing the actual portal rebuilds the navigation grid.
export function walkTo(sceneId, stop = null) {
  if (state.iris.active || state.dialogue.open || state.worldMapOpen) return;
  if (stop?.residentId) {
    const person = state.residents.find(r => r.id === stop.residentId);
    if (person) sceneId = person.sceneId;
  }
  if (state.explorer?.active) return state.explorer.navigate(sceneId, stop);
  const scene = curScene();
  const c = state.char;
  c.path = [];
  c.hasTarget = false;
  c.pendingInteract = null;
  if (scene.id === sceneId) {
    if (!stop) return;
    const ref = stop.residentId ? state.residents.find(r => r.id === stop.residentId && r.sceneId === sceneId)
      : stop.nodeId ? state.resourceNodes.find(node => node.id === stop.nodeId && node.sceneId === sceneId)
      : scene.hotspots.find(point => point.id === stop.hotspotId);
    if (stop.nodeId && (!ref || ref.collected)) return showToast('这里已被采过，请查看委托里的最新货源。');
    if (!ref) return showToast('居民已离开，请在手记中查看最新去向。');
    c.path = approachPath(ref);
    if (!c.path.length) return showToast('无法到达，请换个位置重试。');
    c.hasTarget = true;
    c.targetX = c.path.at(-1).x;
    c.targetY = c.path.at(-1).y;
    c.pendingInteract = { kind: stop.residentId ? 'npc' : stop.nodeId ? 'resource' : 'lore', ref, stop };
    return;
  }
  const route = routeTo(sceneId);
  const portal = scene.type === 'interior' ? scene.portals.find(p => p.kind === 'exit')
    : route?.length ? scene.portals.find(p => p.id === route[0].exitPortalId)
      : scene.portals.find(p => p.targetScene === sceneId);
  if (!portal || !route) return showToast('找不到通往目的地的道路。');
  const path = findPathAStar(c.x, c.y, portal.x, portal.y);
  if (!path.length) return showToast('无法走到出口，请换个位置重试。');
  c.path = path;
  c.hasTarget = true;
  c.targetX = portal.x;
  c.targetY = portal.y;
  c.pendingInteract = { kind: 'portal', ref: portal, destination: { sceneId, stop } };
  showToast('步行前往' + SCENES[sceneId].name + ' · 手动移动可取消');
}

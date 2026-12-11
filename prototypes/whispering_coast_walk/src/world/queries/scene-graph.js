export function findSceneRoute(scenes, startSceneId, targetSceneId) {
  if (!scenes[startSceneId] || !scenes[targetSceneId]) return null;
  if (startSceneId === targetSceneId) return [];

  const queue = [startSceneId];
  const visited = new Set(queue);
  const previous = new Map();

  for (let index = 0; index < queue.length; index++) {
    const sceneId = queue[index];
    for (const portal of scenes[sceneId].portals || []) {
      const nextSceneId = portal.targetScene;
      if (!scenes[nextSceneId] || visited.has(nextSceneId)) continue;
      if (!portal.targetSpawn || !Number.isFinite(portal.x) || !Number.isFinite(portal.y)) continue;

      visited.add(nextSceneId);
      previous.set(nextSceneId, {
        fromSceneId: sceneId,
        toSceneId: nextSceneId,
        portalId: portal.id,
        exitPosition: { x: portal.x, y: portal.y },
        arrivalPosition: { x: portal.targetSpawn.x, y: portal.targetSpawn.y },
        kind: portal.kind || 'path'
      });

      if (nextSceneId === targetSceneId) {
        const route = [];
        let cursor = targetSceneId;
        while (cursor !== startSceneId) {
          const step = previous.get(cursor);
          if (!step) return null;
          route.push(step);
          cursor = step.fromSceneId;
        }
        return route.reverse();
      }

      queue.push(nextSceneId);
    }
  }

  return null;
}

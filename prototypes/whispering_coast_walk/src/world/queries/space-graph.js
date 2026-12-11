function buildAdjacency(spaces, connections) {
  const knownSpaces = new Set(spaces.map(space => space.id));
  const adjacency = new Map(spaces.map(space => [space.id, []]));

  for (const connection of connections) {
    const { from, to } = connection;
    if (!knownSpaces.has(from.spaceId) || !knownSpaces.has(to.spaceId)) continue;

    adjacency.get(from.spaceId).push({
      connectionId: connection.id,
      nextSpaceId: to.spaceId,
      exitPortalId: from.portalId,
      arrivalPortalId: to.portalId,
      travelMinutes: connection.travelMinutes
    });

    if (connection.bidirectional) {
      adjacency.get(to.spaceId).push({
        connectionId: connection.id,
        nextSpaceId: from.spaceId,
        exitPortalId: to.portalId,
        arrivalPortalId: from.portalId,
        travelMinutes: connection.travelMinutes
      });
    }
  }

  return adjacency;
}

export function getAdjacentSpaces(spaces, connections, spaceId) {
  const adjacency = buildAdjacency(spaces, connections);
  return (adjacency.get(spaceId) || []).map(edge => ({ ...edge }));
}

export function getReachableSpaces(spaces, connections, startSpaceId) {
  const adjacency = buildAdjacency(spaces, connections);
  if (!adjacency.has(startSpaceId)) return [];

  const visited = new Set([startSpaceId]);
  const queue = [startSpaceId];
  const reachable = [];

  while (queue.length) {
    const current = queue.shift();
    for (const edge of adjacency.get(current)) {
      if (visited.has(edge.nextSpaceId)) continue;
      visited.add(edge.nextSpaceId);
      queue.push(edge.nextSpaceId);
      reachable.push({
        spaceId: edge.nextSpaceId,
        viaConnectionId: edge.connectionId,
        exitPortalId: edge.exitPortalId,
        arrivalPortalId: edge.arrivalPortalId
      });
    }
  }

  return reachable;
}

export function findSpaceRoute(spaces, connections, startSpaceId, targetSpaceId) {
  const adjacency = buildAdjacency(spaces, connections);
  if (!adjacency.has(startSpaceId) || !adjacency.has(targetSpaceId)) return null;
  if (startSpaceId === targetSpaceId) return [];

  const distance = new Map(spaces.map(space => [space.id, Infinity]));
  const previous = new Map();
  const unvisited = new Set(spaces.map(space => space.id));
  distance.set(startSpaceId, 0);

  while (unvisited.size) {
    let current = null;
    let bestDistance = Infinity;

    for (const spaceId of unvisited) {
      const candidate = distance.get(spaceId);
      if (candidate < bestDistance) {
        current = spaceId;
        bestDistance = candidate;
      }
    }

    if (current === null || bestDistance === Infinity) break;
    if (current === targetSpaceId) break;
    unvisited.delete(current);

    for (const edge of adjacency.get(current)) {
      if (!unvisited.has(edge.nextSpaceId)) continue;
      const nextDistance = bestDistance + edge.travelMinutes;
      if (nextDistance >= distance.get(edge.nextSpaceId)) continue;

      distance.set(edge.nextSpaceId, nextDistance);
      previous.set(edge.nextSpaceId, {
        previousSpaceId: current,
        edge
      });
    }
  }

  if (!previous.has(targetSpaceId)) return null;

  const route = [];
  let cursor = targetSpaceId;
  while (cursor !== startSpaceId) {
    const step = previous.get(cursor);
    if (!step) return null;

    route.push({
      fromSpaceId: step.previousSpaceId,
      toSpaceId: cursor,
      connectionId: step.edge.connectionId,
      exitPortalId: step.edge.exitPortalId,
      arrivalPortalId: step.edge.arrivalPortalId,
      travelMinutes: step.edge.travelMinutes
    });
    cursor = step.previousSpaceId;
  }

  return route.reverse();
}

export function validateWorldDefinition(spaces, connections) {
  const errors = [];
  const warnings = [];
  const spaceById = new Map();

  for (const space of spaces) {
    if (!space.id || typeof space.id !== 'string') {
      errors.push('Every space must have a non-empty string id.');
      continue;
    }
    if (spaceById.has(space.id)) errors.push(`Duplicate space id: ${space.id}`);
    spaceById.set(space.id, space);

    if (!['outdoor', 'interior'].includes(space.type)) {
      errors.push(`Space ${space.id} has an unsupported type.`);
    }
    if (!['playable', 'greybox', 'planned'].includes(space.status)) {
      errors.push(`Space ${space.id} has an unsupported status.`);
    }
    if (!Array.isArray(space.poiIds)) errors.push(`Space ${space.id} must define poiIds.`);
    if (!Array.isArray(space.portalIds)) errors.push(`Space ${space.id} must define portalIds.`);

    for (const [field, point] of [['mapPosition', space.mapPosition], ['spawn', space.spawn]]) {
      if (!point || !Number.isFinite(point.x) || !Number.isFinite(point.y)
        || point.x < 0 || point.x > 1 || point.y < 0 || point.y > 1) {
        errors.push(`Space ${space.id} must define a normalized ${field} point.`);
      }
    }

    const portalIds = Array.isArray(space.portalIds) ? space.portalIds : [];
    if (new Set(portalIds).size !== portalIds.length) {
      errors.push(`Space ${space.id} contains duplicate portal ids.`);
    }

    const poiIds = Array.isArray(space.poiIds) ? space.poiIds : [];
    if (new Set(poiIds).size !== poiIds.length) {
      errors.push(`Space ${space.id} contains duplicate POI ids.`);
    }

    if (space.status === 'playable' && (!space.legacySceneId || !space.backgroundKey)) {
      errors.push(`Playable space ${space.id} must reference its legacy scene and background during migration.`);
    }
  }

  const connectionIds = new Set();
  const usedPortals = new Set();

  for (const connection of connections) {
    if (!connection.id || connectionIds.has(connection.id)) {
      errors.push(`Missing or duplicate connection id: ${connection.id || '(empty)'}`);
      continue;
    }
    connectionIds.add(connection.id);

    const { from, to } = connection;
    if (!from || !to) {
      errors.push(`Connection ${connection.id} must define from and to endpoints.`);
      continue;
    }
    if (from.spaceId === to.spaceId) {
      errors.push(`Connection ${connection.id} cannot connect a space to itself.`);
    }

    for (const endpoint of [from, to]) {
      const space = spaceById.get(endpoint.spaceId);
      if (!space) {
        errors.push(`Connection ${connection.id} references unknown space ${endpoint.spaceId}.`);
        continue;
      }
      if (!space.portalIds?.includes(endpoint.portalId)) {
        errors.push(`Connection ${connection.id} references unknown portal ${endpoint.portalId} in ${endpoint.spaceId}.`);
      }

      const portalKey = `${endpoint.spaceId}:${endpoint.portalId}`;
      if (usedPortals.has(portalKey)) {
        errors.push(`Portal ${portalKey} is assigned to more than one connection.`);
      }
      usedPortals.add(portalKey);
    }

    if (typeof connection.bidirectional !== 'boolean') {
      errors.push(`Connection ${connection.id} must explicitly declare bidirectional.`);
    }
    if (!Number.isFinite(connection.travelMinutes) || connection.travelMinutes <= 0) {
      errors.push(`Connection ${connection.id} must have a positive travelMinutes value.`);
    }
    if (!['existing', 'greybox', 'planned'].includes(connection.status)) {
      errors.push(`Connection ${connection.id} has an unsupported status.`);
    }
  }

  if (spaceById.size > 1) {
    const adjacency = new Map([...spaceById.keys()].map(id => [id, []]));
    for (const connection of connections) {
      if (!connection.from || !connection.to) continue;
      if (!adjacency.has(connection.from.spaceId) || !adjacency.has(connection.to.spaceId)) continue;
      adjacency.get(connection.from.spaceId).push(connection.to.spaceId);
      if (connection.bidirectional) adjacency.get(connection.to.spaceId).push(connection.from.spaceId);
    }

    const start = spaceById.keys().next().value;
    const visited = new Set([start]);
    const queue = [start];
    while (queue.length) {
      const current = queue.shift();
      for (const next of adjacency.get(current)) {
        if (visited.has(next)) continue;
        visited.add(next);
        queue.push(next);
      }
    }

    for (const spaceId of spaceById.keys()) {
      if (!visited.has(spaceId)) errors.push(`Space ${spaceId} is disconnected from the world graph.`);
    }
  }

  for (const space of spaces) {
    if (space.status === 'planned') {
      warnings.push(`Space ${space.id} has a world definition but is not yet playable.`);
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings
  };
}

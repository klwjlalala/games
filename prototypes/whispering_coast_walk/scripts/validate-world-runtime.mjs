import { SCENES } from '../src/config/scenes.js';
import { OUTDOOR_SPACES } from '../src/world/definitions/spaces.js';
import { SPACE_CONNECTIONS } from '../src/world/definitions/connections.js';
import { findSpaceRoute } from '../src/world/queries/space-graph.js';
import { validateWorldDefinition } from '../src/world/validation/validate-world.js';

function pointInPolygon(point, polygon) {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const a = polygon[i], b = polygon[j];
    const crosses = (a.y > point.y) !== (b.y > point.y)
      && point.x < ((b.x - a.x) * (point.y - a.y)) / ((b.y - a.y) || 1e-9) + a.x;
    if (crosses) inside = !inside;
  }
  return inside;
}

function isWalkable(point, scene) {
  if (!point || !Number.isFinite(point.x) || !Number.isFinite(point.y)) return false;
  if (point.x < 0.01 || point.x > 0.99 || point.y < 0.01 || point.y > 0.99) return false;
  if (!pointInPolygon(point, scene.walkablePoly)) return false;
  return !(scene.obstacles || []).some(obstacle => pointInPolygon(point, obstacle));
}

function sameIds(actual, expected) {
  return [...actual].sort().join('|') === [...expected].sort().join('|');
}

const errors = [];
const warnings = [];
const topology = validateWorldDefinition(OUTDOOR_SPACES, SPACE_CONNECTIONS);
errors.push(...topology.errors);
warnings.push(...topology.warnings);

for (const space of OUTDOOR_SPACES) {
  const scene = SCENES[space.id];
  if (!scene) {
    errors.push(`Missing runtime scene: ${space.id}`);
    continue;
  }

  if (scene.bgKey !== space.backgroundKey) {
    errors.push(`Background key mismatch for ${space.id}: ${scene.bgKey} / ${space.backgroundKey}`);
  }
  if (!isWalkable(scene.spawnDefault, scene)) {
    errors.push(`Spawn point is blocked or outside walkable ground: ${space.id}`);
  }
  if (!isWalkable(space.spawn, scene)) {
    errors.push(`World registry spawn is blocked or outside walkable ground: ${space.id}`);
  }
  if (space.spawn.x !== scene.spawnDefault.x || space.spawn.y !== scene.spawnDefault.y) {
    errors.push(`World registry spawn differs from runtime scene spawn: ${space.id}`);
  }

  const poiIds = Object.keys(scene.pois || {});
  const portalIds = (scene.portals || []).map(portal => portal.id);
  if (!sameIds(poiIds, space.poiIds)) {
    errors.push(`POI registry mismatch for ${space.id}`);
  }
  if (!sameIds(portalIds, space.portalIds)) {
    errors.push(`Portal registry mismatch for ${space.id}`);
  }

  for (const poi of Object.values(scene.pois || {})) {
    if (!isWalkable(poi, scene)) errors.push(`POI is not walkable: ${space.id}/${poi.id}`);
  }

  for (const portal of scene.portals || []) {
    if (!isWalkable(portal, scene)) {
      errors.push(`Portal is not walkable: ${space.id}/${portal.id}`);
    }
    const target = SCENES[portal.targetScene];
    if (!target) {
      errors.push(`Portal target scene does not exist: ${space.id}/${portal.id}`);
      continue;
    }
    if (!isWalkable(portal.targetSpawn, target)) {
      errors.push(`Portal arrival point is not walkable: ${space.id}/${portal.id} -> ${portal.targetScene}`);
    }
  }
}

for (const connection of SPACE_CONNECTIONS) {
  const fromScene = SCENES[connection.from.spaceId];
  const toScene = SCENES[connection.to.spaceId];
  const fromPortal = fromScene?.portals.find(portal => portal.id === connection.from.portalId);
  const toPortal = toScene?.portals.find(portal => portal.id === connection.to.portalId);

  if (!fromPortal || fromPortal.targetScene !== connection.to.spaceId) {
    errors.push(`Connection source portal mismatch: ${connection.id}`);
  }
  if (connection.bidirectional && (!toPortal || toPortal.targetScene !== connection.from.spaceId)) {
    errors.push(`Connection reverse portal mismatch: ${connection.id}`);
  }
}

for (const start of OUTDOOR_SPACES) {
  for (const target of OUTDOOR_SPACES) {
    if (start.id === target.id) continue;
    if (!findSpaceRoute(OUTDOOR_SPACES, SPACE_CONNECTIONS, start.id, target.id)) {
      errors.push(`No world route from ${start.id} to ${target.id}`);
    }
  }
}

for (const warning of warnings) console.warn(`[world warning] ${warning}`);
for (const error of errors) console.error(`[world error] ${error}`);

if (errors.length) {
  console.error(`World runtime validation failed with ${errors.length} error(s).`);
  process.exitCode = 1;
} else {
  console.log(
    `World runtime valid: ${OUTDOOR_SPACES.length} scenes, ${SPACE_CONNECTIONS.length} connections, all POIs and portal arrivals walkable.`
  );
}

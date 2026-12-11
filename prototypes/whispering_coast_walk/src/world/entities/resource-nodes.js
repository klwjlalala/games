import { RESOURCE_DEFS } from '../definitions/resources.js';
import { addItem, canAddItems } from './inventory.js';
import { getResourceGrowthRate, getResourceYield } from '../simulation/weather.js';

export function createResourceNode(resourceId, spawn) {
  const definition = RESOURCE_DEFS[resourceId];
  if (!definition) throw new Error('Unknown resource definition: ' + resourceId);
  if (!spawn || !spawn.id || !spawn.sceneId || !Number.isFinite(spawn.x) || !Number.isFinite(spawn.y)) {
    throw new Error('Resource node requires a stable id, scene and position: ' + resourceId);
  }
  return { ...spawn, entityType: 'resource-node', resourceId, prompt: spawn.prompt || definition.actionLabel, collected: false, regrowRemaining: null, phase: Number.isFinite(spawn.phase) ? spawn.phase : Math.random() * Math.PI * 2 };
}

export function harvestResourceNode(node, inventory, weatherState = null) {
  if (node.collected) return 0;
  const definition = RESOURCE_DEFS[node.resourceId];
  if (!definition) throw new Error('Unknown resource node type: ' + node.resourceId);
  const yieldCount = getResourceYield(definition.id, definition.yield, weatherState);
  if (!canAddItems(inventory, definition.itemId, yieldCount)) return 0;
  const added = addItem(inventory, definition.itemId, yieldCount);
  if (added !== yieldCount) throw new Error('Resource harvest was not atomic: ' + node.id);
  node.collected = true;
  node.regrowRemaining = definition.regrowSeconds;
  return added;
}

export function updateResourceNodes(nodes, dt, weatherState = null) {
  if (!Number.isFinite(dt) || dt < 0) throw new Error('Resource update delta must be non-negative.');
  for (const node of nodes) {
    if (!node.collected) continue;
    const definition = RESOURCE_DEFS[node.resourceId];
    if (!definition) throw new Error('Unknown resource node type: ' + node.resourceId);
    if (definition.regrowSeconds === null) continue;
    if (!Number.isFinite(node.regrowRemaining)) throw new Error('Collected resource node has no regeneration timer: ' + node.id);
    node.regrowRemaining = Math.max(0, node.regrowRemaining - dt * getResourceGrowthRate(definition.id, weatherState));
    if (node.regrowRemaining > 0) continue;
    node.collected = false;
    node.regrowRemaining = null;
  }
}

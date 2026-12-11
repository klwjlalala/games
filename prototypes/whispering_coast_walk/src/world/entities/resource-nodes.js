import { RESOURCE_DEFS } from '../definitions/resources.js';
import { addItem, canAddItems } from './inventory.js';

export function createResourceNode(resourceId, spawn) {
  if (!RESOURCE_DEFS[resourceId]) throw new Error(`Unknown resource definition: ${resourceId}`);
  return {
    ...spawn,
    resourceId,
    collected: false,
    regrowAt: null,
    phase: Number.isFinite(spawn.phase) ? spawn.phase : Math.random() * Math.PI * 2
  };
}

export function harvestResourceNode(node, inventory, now = Date.now()) {
  if (node.collected) return 0;

  const definition = RESOURCE_DEFS[node.resourceId];
  if (!definition) throw new Error(`Unknown resource node type: ${node.resourceId}`);
  if (!canAddItems(inventory, definition.itemId, definition.yield)) return 0;

  const added = addItem(inventory, definition.itemId, definition.yield);
  if (added !== definition.yield) throw new Error(`Resource harvest was not atomic: ${node.id}`);

  node.collected = true;
  node.regrowAt = now + definition.regrowMs;
  return added;
}

export function updateResourceNodes(nodes, now = Date.now()) {
  for (const node of nodes) {
    if (!node.collected) continue;

    const definition = RESOURCE_DEFS[node.resourceId];
    if (!definition) throw new Error(`Unknown resource node type: ${node.resourceId}`);
    if (!Number.isFinite(node.regrowAt)) node.regrowAt = now + definition.regrowMs;
    if (now < node.regrowAt) continue;

    node.collected = false;
    node.regrowAt = null;
  }
}

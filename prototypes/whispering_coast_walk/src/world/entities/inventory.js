import { ITEMS } from '../definitions/items.js';

export function createInventory(id, slotCapacity = 24) {
  if (!id || !Number.isInteger(slotCapacity) || slotCapacity < 1) throw new Error('Inventory requires an id and a positive slot capacity.');
  return { id, slotCapacity, items: [] };
}

export function createInventoryRegistry({ residentIds = [], buildingIds = [], playerSlotCapacity = 24, residentSlotCapacity = 12, buildingSlotCapacity = 36 } = {}) {
  return {
    player: createInventory('player:astra', playerSlotCapacity),
    residents: Object.fromEntries(residentIds.map(id => [id, createInventory('resident:' + id, residentSlotCapacity)])),
    buildings: Object.fromEntries(buildingIds.map(id => [id, createInventory('building:' + id, buildingSlotCapacity)]))
  };
}

export function getItemCount(inventory, itemId) {
  return inventory.items.reduce((count, stack) => stack.itemId === itemId ? count + stack.quantity : count, 0);
}

export function canAddItems(inventory, itemId, quantity) {
  const item = ITEMS[itemId];
  if (!item) throw new Error('Unknown item: ' + itemId);
  if (!Number.isInteger(quantity) || quantity < 0) throw new Error('Item quantity must be a non-negative integer.');
  if (quantity === 0) return true;
  let available = 0;
  for (const stack of inventory.items) if (stack.itemId === itemId) available += item.maxStack - stack.quantity;
  available += (inventory.slotCapacity - inventory.items.length) * item.maxStack;
  return available >= quantity;
}

export function addItem(inventory, itemId, quantity) {
  const item = ITEMS[itemId];
  if (!item) throw new Error('Unknown item: ' + itemId);
  if (!Number.isInteger(quantity) || quantity < 0) throw new Error('Item quantity must be a non-negative integer.');
  if (quantity === 0) return 0;
  let remaining = quantity;
  for (const stack of inventory.items) {
    if (stack.itemId !== itemId || stack.quantity >= item.maxStack) continue;
    const added = Math.min(remaining, item.maxStack - stack.quantity);
    stack.quantity += added;
    remaining -= added;
    if (remaining === 0) return quantity;
  }
  while (remaining > 0 && inventory.items.length < inventory.slotCapacity) {
    const added = Math.min(remaining, item.maxStack);
    inventory.items.push({ itemId, quantity: added });
    remaining -= added;
  }
  return quantity - remaining;
}

export function removeItem(inventory, itemId, quantity) {
  if (!Number.isInteger(quantity) || quantity < 1) throw new Error('Removal quantity must be a positive integer.');
  if (getItemCount(inventory, itemId) < quantity) return false;
  let remaining = quantity;
  for (let index = inventory.items.length - 1; index >= 0 && remaining > 0; index--) {
    const stack = inventory.items[index];
    if (stack.itemId !== itemId) continue;
    const removed = Math.min(remaining, stack.quantity);
    stack.quantity -= removed;
    remaining -= removed;
    if (stack.quantity === 0) inventory.items.splice(index, 1);
  }
  return true;
}

export function transferItems(source, target, itemId, quantity) {
  if (source === target) throw new Error('Cannot transfer items into the same inventory.');
  if (!Number.isInteger(quantity) || quantity < 1) throw new Error('Transfer quantity must be a positive integer.');
  if (getItemCount(source, itemId) < quantity || !canAddItems(target, itemId, quantity)) return 0;
  if (!removeItem(source, itemId, quantity)) return 0;
  const moved = addItem(target, itemId, quantity);
  if (moved !== quantity) throw new Error('Inventory transfer lost items after capacity validation.');
  return moved;
}

export function serializeInventory(inventory) {
  return inventory.items.map(stack => ({ itemId: stack.itemId, quantity: stack.quantity }));
}

export function restoreInventory(inventory, savedItems) {
  inventory.items = [];
  for (const stack of savedItems) {
    if (!stack || !ITEMS[stack.itemId] || !Number.isInteger(stack.quantity) || stack.quantity < 1) throw new Error('Saved inventory contains an invalid item stack.');
    if (addItem(inventory, stack.itemId, stack.quantity) !== stack.quantity) throw new Error('Saved inventory exceeds capacity: ' + inventory.id);
  }
}

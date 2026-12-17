import { ITEMS } from '../definitions/items.js';
import { addItem, canAddItems, getItemCount, removeItem } from '../entities/inventory.js';

// Preserve balances and the next sequence number independently of recent receipt history.
const RECEIPT_LIMIT = 2048;

const INITIAL_RESIDENT_BALANCES = {
  lina: 65,
  horn: 240,
  mara: 130,
  garrick: 110,
  barton: 85,
  finn: 55,
  orin: 75,
  nia: 25
};

const INITIAL_BUILDING_BALANCES = {
  seabreeze_inn: 220,
  blacksmith_shop: 140,
  fish_market: 130,
  windmill_mill: 95,
  herb_greenhouse: 90,
  horn_shop: 280,
  port_warehouse: 40
};

export function createEconomyState() {
  const wallets = { player: { balance: 80 }, 'town:cooperative': { balance: 160 } };
  for (const [id, balance] of Object.entries(INITIAL_RESIDENT_BALANCES)) wallets['resident:' + id] = { balance };
  for (const [id, balance] of Object.entries(INITIAL_BUILDING_BALANCES)) wallets['building:' + id] = { balance };
  return { wallets, ledger: [], nextTransactionId: 1 };
}

export function getWalletBalance(economy, walletId) {
  const wallet = economy.wallets[walletId];
  if (!wallet) throw new Error('Unknown wallet: ' + walletId);
  return wallet.balance;
}

export function executeTrade(economy, {
  buyerWalletId, sellerWalletId, buyerInventory, sellerInventory, itemId, quantity, unitPrice, context
}) {
  if (buyerWalletId === sellerWalletId) throw new Error('A trade requires two different wallets.');
  if (!Number.isInteger(quantity) || quantity < 1) throw new Error('Trade quantity must be a positive integer.');
  if (!Number.isInteger(unitPrice) || unitPrice < 0) throw new Error('Trade unit price must be a non-negative integer.');

  const buyerWallet = economy.wallets[buyerWalletId];
  const sellerWallet = economy.wallets[sellerWalletId];
  if (!buyerWallet || !sellerWallet) throw new Error('Trade wallet is missing.');
  const total = quantity * unitPrice;
  if (buyerWallet.balance < total) return null;
  if (getItemCount(sellerInventory, itemId) < quantity || !canAddItems(buyerInventory, itemId, quantity)) return null;

  if (!removeItem(sellerInventory, itemId, quantity)) throw new Error('Trade stock changed after validation.');
  if (addItem(buyerInventory, itemId, quantity) !== quantity) throw new Error('Trade inventory transfer was not atomic.');
  buyerWallet.balance -= total;
  sellerWallet.balance += total;

  const record = {
    id: 'trade-' + economy.nextTransactionId,
    dayIndex: context.dayIndex,
    minuteOfDay: context.minuteOfDay,
    buyerWalletId,
    sellerWalletId,
    itemId,
    quantity,
    unitPrice,
    total
  };
  if (context.residentId) {
    record.residentId = context.residentId;
    record.sceneId = context.sceneId;
    record.poiId = context.poiId;
    record.buyerInventoryId = buyerInventory.id;
    record.sellerInventoryId = sellerInventory.id;
  }
  economy.nextTransactionId += 1;
  economy.ledger.push(record);
  return record;
}

export function executePayment(economy, { payerId, payeeId, amount, reason, clock }) {
  const payer = economy.wallets[payerId];
  const payee = economy.wallets[payeeId];
  if (!payer || !payee || payer === payee || !Number.isInteger(amount) || amount <= 0) return null;
  if (payer.balance < amount) return null;

  payer.balance -= amount;
  payee.balance += amount;
  const record = {
    id: 'payment-' + economy.nextTransactionId, type: 'payment', reason,
    buyerWalletId: payerId, sellerWalletId: payeeId, total: amount,
    dayIndex: clock.dayIndex, minuteOfDay: clock.minuteOfDay
  };
  economy.nextTransactionId += 1;
  economy.ledger.push(record);
  return record;
}

export function serializeEconomy(economy) {
  return {
    wallets: Object.fromEntries(Object.entries(economy.wallets).map(([id, wallet]) => [id, { balance: wallet.balance }])),
    ledger: economy.ledger.slice(-RECEIPT_LIMIT).map(record => ({ ...record })),
    nextTransactionId: economy.nextTransactionId
  };
}

export function restoreEconomy(economy, saved) {
  if (!saved || !saved.wallets || !Array.isArray(saved.ledger)) throw new Error('Saved economy state is invalid.');
  for (const [walletId, wallet] of Object.entries(saved.wallets)) {
    if (!economy.wallets[walletId] || !Number.isFinite(wallet.balance) || wallet.balance < 0) throw new Error('Saved wallet is invalid: ' + walletId);
    economy.wallets[walletId].balance = wallet.balance;
  }
  const ids = new Set();
  economy.ledger = saved.ledger.slice(-RECEIPT_LIMIT).map(record => {
    if (!record || typeof record.id !== 'string' || !Number.isInteger(record.total) || record.total < 0
      || !Number.isFinite(record.dayIndex) || !Number.isFinite(record.minuteOfDay)
      || !economy.wallets[record.buyerWalletId] || !economy.wallets[record.sellerWalletId]) throw new Error('Saved trade record is invalid.');
    const sequence = Number(record.id.split('-').at(-1));
    if (ids.has(record.id) || !Number.isSafeInteger(sequence) || sequence < 1 ||
        sequence >= saved.nextTransactionId || record.buyerWalletId === record.sellerWalletId) {
      throw new Error('Invalid saved receipt sequence or counterparty.');
    }
    ids.add(record.id);
    if (record.type === 'payment') {
      if (typeof record.reason !== 'string' || record.total <= 0) throw new Error('Saved payment record is invalid.');
    } else if (!Object.hasOwn(ITEMS, record.itemId) || !Number.isInteger(record.quantity) || record.quantity < 1 ||
      !Number.isInteger(record.unitPrice) || record.unitPrice < 0 || record.total !== record.quantity * record.unitPrice) {
      throw new Error('Saved trade record is invalid.');
    }
    return { ...record };
  });
  if (!Number.isInteger(saved.nextTransactionId) || saved.nextTransactionId < 1) throw new Error('Saved next transaction id is invalid.');
  economy.nextTransactionId = saved.nextTransactionId;
}

const FIELDS = ['familiarity', 'trust', 'affinity', 'respect', 'commercialCredit'];

function clamp(value) {
  return Math.max(0, Math.min(100, value));
}

export function createRelationshipState(initial = {}) {
  return Object.fromEntries(FIELDS.map(field => [
    field,
    Number.isFinite(initial[field]) ? clamp(initial[field]) : 0
  ]));
}

export function restoreRelationshipState(saved) {
  if (!saved || typeof saved !== 'object') throw new Error('Saved resident relationship is invalid.');
  return createRelationshipState(saved);
}

export function advanceRelationship(relationship, gameMinutes, { socializing = false } = {}) {
  if (!Number.isFinite(gameMinutes) || gameMinutes < 0) throw new Error('Relationship delta must be non-negative.');
  if (!socializing || gameMinutes === 0) return relationship;
  relationship.familiarity = clamp(relationship.familiarity + gameMinutes * 0.025);
  relationship.affinity = clamp(relationship.affinity + gameMinutes * 0.012);
  relationship.trust = clamp(relationship.trust + gameMinutes * 0.004);
  return relationship;
}

export function applyRelationshipEvent(relationship, event, quality = 1) {
  if (!Number.isFinite(quality) || quality < 0) throw new Error('Relationship event quality must be non-negative.');
  const changes = {
    conversation: { familiarity: 1.5, affinity: 0.8, trust: 0.2 },
    help: { familiarity: 2, trust: 3, affinity: 1.5, respect: 2 },
    cooperation: { familiarity: 1, trust: 2, respect: 2.5 },
    trade_completed: { familiarity: 0.5, trust: 1, respect: 0.5, commercialCredit: 2 },
    trade_failed: { trust: -2, commercialCredit: -3 },
    conflict: { trust: -4, affinity: -3, respect: -1 }
  }[event];
  if (!changes) throw new Error('Unknown resident relationship event: ' + event);
  for (const [field, amount] of Object.entries(changes)) {
    relationship[field] = clamp(relationship[field] + amount * quality);
  }
  return relationship;
}

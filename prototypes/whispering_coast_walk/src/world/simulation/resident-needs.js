function clamp(value) {
  return Math.max(0, Math.min(100, value));
}

function weight(profile, key) {
  return Number.isFinite(profile?.[key]) ? profile[key] : 1;
}

export function advanceResidentNeeds(needs, profile, {
  gameMinutes,
  resting = false,
  indoor = false,
  adverseWeather = false,
  socializing = false
}) {
  if (!Number.isFinite(gameMinutes) || gameMinutes < 0) throw new Error('Resident need delta must be non-negative.');

  needs.hunger = clamp(needs.hunger + gameMinutes * 0.035 * weight(profile, 'hunger'));
  needs.energy = clamp(needs.energy + gameMinutes * (resting ? 0.18 : -0.028) * weight(profile, 'energy'));
  needs.social = clamp(needs.social + gameMinutes * (socializing ? -0.12 : 0.018) * weight(profile, 'social'));

  if (indoor) {
    needs.comfort = clamp(needs.comfort + gameMinutes * 0.025 * weight(profile, 'comfort'));
    needs.safety = clamp(needs.safety + gameMinutes * 0.02 * weight(profile, 'safety'));
  } else if (adverseWeather) {
    needs.comfort = clamp(needs.comfort - gameMinutes * 0.045 * weight(profile, 'comfort'));
    needs.safety = clamp(needs.safety - gameMinutes * 0.055 * weight(profile, 'safety'));
  }

  return needs;
}

export function chooseResidentNeedAction(needs, profile, { foodStock = 0, adverseWeather = false } = {}) {
  const candidates = [];

  if (adverseWeather && (needs.safety < 70 || needs.comfort < 35)) {
    const score = 35 + (100 - needs.safety) * 1.25 + (100 - needs.comfort) * 0.35;
    candidates.push({ action: 'shelter', score });
  }
  if (needs.hunger >= 65 && foodStock > 0) {
    candidates.push({ action: 'eat', score: needs.hunger * 1.1 * weight(profile, 'hunger') });
  }
  if (needs.energy <= 35) {
    candidates.push({ action: 'rest', score: (100 - needs.energy) * 1.15 * weight(profile, 'energy') });
  }
  if (needs.social >= 80) {
    candidates.push({ action: 'social', score: needs.social * 0.9 * weight(profile, 'social') });
  }

  candidates.sort((a, b) => b.score - a.score);
  return candidates[0]?.score >= 75 ? candidates[0].action : null;
}

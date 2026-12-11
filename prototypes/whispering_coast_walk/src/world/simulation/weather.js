const WEATHER_RULES = {
  clear: { label: '晴朗', icon: '☀️', duration: [180, 360], intensity: [0, 0] },
  cloudy: { label: '阴天', icon: '☁️', duration: [120, 240], intensity: [0.2, 0.55] },
  rain: { label: '降雨', icon: '🌧️', duration: [45, 120], intensity: [0.35, 0.85] },
  windy: { label: '大风', icon: '💨', duration: [60, 180], intensity: [0.35, 0.9] },
  fog: { label: '海雾', icon: '🌫️', duration: [45, 150], intensity: [0.25, 0.75] }
};

const WEATHER_TRANSITIONS = {
  clear: [['cloudy', 0.45], ['windy', 0.2], ['fog', 0.1], ['clear', 0.25]],
  cloudy: [['clear', 0.35], ['rain', 0.35], ['windy', 0.2], ['fog', 0.1]],
  rain: [['cloudy', 0.5], ['clear', 0.25], ['windy', 0.25]],
  windy: [['clear', 0.45], ['cloudy', 0.35], ['fog', 0.2]],
  fog: [['clear', 0.55], ['cloudy', 0.35], ['windy', 0.1]]
};

const RESOURCE_YIELD_FACTORS = {
  fish_trap: { rain: 0.8, windy: 0.55, fog: 0.85 },
  wheat_plot: { rain: 1.1, windy: 0.9, fog: 0.95 },
  windflower_patch: { rain: 1.05, windy: 0.9, fog: 0.95 }
};

const RESOURCE_GROWTH_FACTORS = {
  fish_trap: { rain: 0.9, windy: 0.7, fog: 0.9 },
  wheat_plot: { rain: 1.25, windy: 0.85, fog: 0.95 },
  windflower_patch: { rain: 1.2, windy: 0.85, fog: 0.95 }
};

function randomRange(range, random) {
  return range[0] + (range[1] - range[0]) * random();
}

function chooseNextWeather(type, random) {
  const options = WEATHER_TRANSITIONS[type];
  const roll = random();
  let cumulative = 0;
  for (const [nextType, weight] of options) {
    cumulative += weight;
    if (roll < cumulative) return nextType;
  }
  return options[options.length - 1][0];
}

export function createWeatherState({
  type = 'clear',
  intensity = 0,
  remainingMinutes = 240,
  region = 'windmill_harbor'
} = {}) {
  if (!WEATHER_RULES[type]) throw new Error('Unknown weather type: ' + type);
  if (!Number.isFinite(intensity) || intensity < 0 || intensity > 1) throw new Error('Weather intensity must be between 0 and 1.');
  if (!Number.isFinite(remainingMinutes) || remainingMinutes <= 0) throw new Error('Weather duration must be positive.');
  if (typeof region !== 'string' || !region) throw new Error('Weather requires a region id.');
  return { type, intensity, remainingMinutes, region };
}

export function setWeatherType(weatherState, type, random = Math.random) {
  const rule = WEATHER_RULES[type];
  if (!rule) throw new Error('Unknown weather type: ' + type);
  weatherState.type = type;
  weatherState.intensity = randomRange(rule.intensity, random);
  weatherState.remainingMinutes = randomRange(rule.duration, random);
  return weatherState;
}

export function restoreWeatherState(weatherState, saved) {
  if (!saved || !WEATHER_RULES[saved.type]) throw new Error('Saved weather state has an unknown type.');
  if (!Number.isFinite(saved.intensity) || saved.intensity < 0 || saved.intensity > 1) throw new Error('Saved weather intensity is invalid.');
  if (!Number.isFinite(saved.remainingMinutes) || saved.remainingMinutes <= 0) throw new Error('Saved weather duration is invalid.');
  if (typeof saved.region !== 'string' || !saved.region) throw new Error('Saved weather region is invalid.');
  weatherState.type = saved.type;
  weatherState.intensity = saved.intensity;
  weatherState.remainingMinutes = saved.remainingMinutes;
  weatherState.region = saved.region;
}

export function advanceWeather(weatherState, gameMinutes, random = Math.random) {
  if (!Number.isFinite(gameMinutes) || gameMinutes < 0) throw new Error('Weather update delta must be non-negative.');
  let remaining = gameMinutes;
  let changed = false;
  while (remaining > 0) {
    const elapsed = Math.min(remaining, weatherState.remainingMinutes);
    weatherState.remainingMinutes -= elapsed;
    remaining -= elapsed;
    if (weatherState.remainingMinutes > 1e-8) break;
    setWeatherType(weatherState, chooseNextWeather(weatherState.type, random), random);
    changed = true;
  }
  return changed;
}

export function getWeatherLabel(type) {
  const rule = WEATHER_RULES[type];
  if (!rule) throw new Error('Unknown weather type: ' + type);
  return rule.label;
}

export function getWeatherIcon(type) {
  const rule = WEATHER_RULES[type];
  if (!rule) throw new Error('Unknown weather type: ' + type);
  return rule.icon;
}

export function isAdverseWeather(type) {
  return type === 'rain' || type === 'windy' || type === 'fog';
}

export function getResourceYield(resourceId, baseYield, weatherState = null) {
  const type = weatherState?.type || 'clear';
  const intensity = weatherState?.intensity || 0;
  const factor = RESOURCE_YIELD_FACTORS[resourceId]?.[type] ?? 1;
  return Math.max(1, Math.floor(baseYield * (1 + (factor - 1) * intensity)));
}

export function getResourceGrowthRate(resourceId, weatherState = null) {
  const type = weatherState?.type || 'clear';
  const intensity = weatherState?.intensity || 0;
  const factor = RESOURCE_GROWTH_FACTORS[resourceId]?.[type] ?? 1;
  return 1 + (factor - 1) * intensity;
}

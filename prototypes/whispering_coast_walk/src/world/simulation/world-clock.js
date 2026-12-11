export function createWorldClock({
  dayIndex = 1,
  minuteOfDay = 9 * 60 + 30,
  timeScale = 1,
  season = 'summer'
} = {}) {
  if (!Number.isInteger(dayIndex) || dayIndex < 1) throw new Error('World day index must be a positive integer.');
  if (!Number.isFinite(minuteOfDay) || minuteOfDay < 0 || minuteOfDay >= 1440) throw new Error('World minute must be within the current day.');
  if (!Number.isFinite(timeScale) || timeScale <= 0) throw new Error('World time scale must be positive.');
  if (typeof season !== 'string' || !season) throw new Error('World season must have a stable id.');
  return { dayIndex, minuteOfDay, timeScale, season };
}

export function advanceWorldClock(clock, realDeltaSeconds) {
  if (!Number.isFinite(realDeltaSeconds) || realDeltaSeconds < 0) throw new Error('World clock delta must be non-negative.');
  const totalMinutes = clock.minuteOfDay + realDeltaSeconds * clock.timeScale;
  const elapsedDays = Math.floor(totalMinutes / 1440);
  clock.dayIndex += elapsedDays;
  clock.minuteOfDay = totalMinutes - elapsedDays * 1440;
  return elapsedDays;
}

export function getTimeModeIndex(clock) {
  if (clock.minuteOfDay >= 20 * 60 || clock.minuteOfDay < 6 * 60) return 2;
  if (clock.minuteOfDay >= 17 * 60) return 1;
  return 0;
}

export function setTimeMode(clock, modeIndex) {
  const modeMinutes = [9 * 60 + 30, 17 * 60 + 30, 21 * 60];
  if (!Number.isInteger(modeIndex) || modeIndex < 0 || modeIndex >= modeMinutes.length) throw new Error('Unknown legacy time mode: ' + modeIndex);
  clock.minuteOfDay = modeMinutes[modeIndex];
}

export function formatWorldTime(clock) {
  const minute = Math.floor(clock.minuteOfDay);
  return String(Math.floor(minute / 60)).padStart(2, '0') + ':' + String(minute % 60).padStart(2, '0');
}

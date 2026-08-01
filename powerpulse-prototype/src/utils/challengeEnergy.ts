import { getTariffPeriod, estimateCostForUsage } from './tariffs';

/**
 * Calculate kWh accumulated during a time period for a given power level.
 * 
 * kWh = (power_in_watts / 1000) * time_in_hours
 * 
 * For example: 1000W for 1 hour = 1 kWh
 */
function calculateKWhFromPower(watts: number, elapsedMs: number): number {
  const elapsedHours = elapsedMs / (1000 * 60 * 60);
  const kW = watts / 1000;
  return kW * elapsedHours;
}

/**
 * Calculate cost with dynamic tariff switching.
 * 
 * This function handles the case where a challenge spans across day/night boundaries.
 * It calculates cost in two parts:
 * 1. Remaining time in current period at current rate
 * 2. Time in next period at next rate (if period changes)
 * 
 * The challenge screen only knows the current load, so it assumes that load
 * was constant during the elapsed challenge interval and splits that interval
 * across day/night tariff windows.
 */
function getChallengeElapsedMs(startedAt: number | undefined): number {
  if (!startedAt) return 0;
  return Date.now() - startedAt;
}

export function calculateChallengeEnergy(params: {
  startedAt: number | undefined;
  currentLoadW: number;
  monthToDateKWh?: number;
}): {
  kWh: number;
  costEur: number;
  currentTariff: 'day' | 'night';
} {
  const { startedAt, currentLoadW, monthToDateKWh = 0 } = params;

  const elapsedMs = getChallengeElapsedMs(startedAt);
  const kWh = calculateKWhFromPower(currentLoadW, elapsedMs);
  const currentTariff = getTariffPeriod();
  const split = splitElapsedByTariff(startedAt, Date.now(), currentLoadW);
  
  const costEur = estimateCostForUsage({
    dayKWh: split.dayKWh,
    nightKWh: split.nightKWh,
    monthToDateKWh,
  });

  return {
    kWh,
    costEur,
    currentTariff,
  };
}

function splitElapsedByTariff(startedAt: number | undefined, endedAt: number, watts: number) {
  if (!startedAt || endedAt <= startedAt) return { dayKWh: 0, nightKWh: 0 };

  let cursor = startedAt;
  let dayMs = 0;
  let nightMs = 0;

  while (cursor < endedAt) {
    const current = new Date(cursor);
    const nextBoundary = nextTariffBoundary(current).getTime();
    const segmentEnd = Math.min(endedAt, nextBoundary);
    const segmentMs = segmentEnd - cursor;
    if (getTariffPeriod(current) === 'day') {
      dayMs += segmentMs;
    } else {
      nightMs += segmentMs;
    }
    cursor = segmentEnd;
  }

  return {
    dayKWh: calculateKWhFromPower(watts, dayMs),
    nightKWh: calculateKWhFromPower(watts, nightMs),
  };
}

function nextTariffBoundary(date: Date) {
  const dayStart = new Date(date);
  dayStart.setHours(8, 0, 0, 0);
  const nightStart = new Date(date);
  nightStart.setHours(22, 0, 0, 0);

  if (date.getTime() < dayStart.getTime()) return dayStart;
  if (date.getTime() < nightStart.getTime()) return nightStart;

  dayStart.setDate(dayStart.getDate() + 1);
  return dayStart;
}

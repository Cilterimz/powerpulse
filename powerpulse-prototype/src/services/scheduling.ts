import type { Appliance } from '../models/appliance';
import type { ApplianceSchedule } from '../models/analytics';
import { estimateCostForSegments, splitUsageByTariff } from '../utils/tariffs';

export function nextNightTariffStart(now = new Date()) {
  const start = new Date(now);
  start.setMinutes(0, 0, 0);
  while (start.getTime() <= now.getTime() || start.getTime() - now.getTime() < 60 * 60 * 1000) {
    start.setTime(start.getTime() + 60 * 60 * 1000);
  }
  while (splitUsageByTariff(start, start.getTime() + 60 * 1000, 1)[0]?.period !== 'night') {
    start.setTime(start.getTime() + 60 * 60 * 1000);
  }
  return start.getTime();
}

export function recommendScheduleStart(appliance: Appliance, now = new Date()) {
  if (appliance.wattage >= 700) return nextNightTariffStart(now);
  const start = new Date(now.getTime() + 60 * 60 * 1000);
  start.setMinutes(0, 0, 0);
  return start.getTime();
}

export function buildSchedule(appliance: Appliance, durationMinutes = 60): ApplianceSchedule {
  const startAt = recommendScheduleStart(appliance);
  const endAt = startAt + durationMinutes * 60 * 1000;
  const segments = splitUsageByTariff(startAt, endAt, appliance.wattage);
  const currentSegments = splitUsageByTariff(Date.now(), Date.now() + durationMinutes * 60 * 1000, appliance.wattage);
  const currentCostEur = estimateCostForSegments(currentSegments);
  const lowTariffSegments = segments.map((segment) => ({ ...segment, period: 'night' as const }));
  const lowCostEur = estimateCostForSegments(lowTariffSegments);
  return {
    id: `${appliance.id}-${Date.now()}`,
    applianceId: appliance.id,
    applianceName: appliance.name,
    startAt,
    durationMinutes,
    createdAt: Date.now(),
    status: 'scheduled',
    estimatedCostEur: currentCostEur,
    lowTariffCostEur: lowCostEur,
    potentialSavingEur: Math.max(0, currentCostEur - lowCostEur),
  };
}

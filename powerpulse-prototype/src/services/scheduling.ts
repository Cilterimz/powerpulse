import type { Appliance } from '../models/appliance';
import type { ApplianceSchedule } from '../models/analytics';

export function nextNightTariffStart(now = new Date()) {
  const start = new Date(now);
  start.setHours(22, 0, 0, 0);
  if (start.getTime() <= now.getTime()) {
    start.setDate(start.getDate() + 1);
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
  return {
    id: `${appliance.id}-${Date.now()}`,
    applianceId: appliance.id,
    applianceName: appliance.name,
    startAt: recommendScheduleStart(appliance),
    durationMinutes,
    createdAt: Date.now(),
    status: 'scheduled',
  };
}

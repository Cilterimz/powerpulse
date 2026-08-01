import type { Appliance } from '../models/appliance';

export type EnergyByTariff = {
  dayKWh: number;
  nightKWh: number;
  totalKWh: number;
};

export function clampDutyCycle(value: number | undefined) {
  if (value === undefined || !Number.isFinite(value)) return 1;
  return Math.max(0, Math.min(1, value));
}

export function effectiveRunningWatts(appliance: Appliance) {
  return Math.max(0, appliance.wattage) * clampDutyCycle(appliance.dutyCycle);
}

export function totalLoadW(appliances: Appliance[]) {
  return appliances.reduce(
    (sum, a) => sum + (a.isOn ? effectiveRunningWatts(a) : Math.max(0, a.standbyWattage ?? 0)),
    0
  );
}

/**
 * Convert W and minutes to kWh.
 * kWh = (W * hours) / 1000 = (W * minutes) / (1000 * 60)
 */
export function energyKWhFromWattsMinutes(watts: number, minutes: number) {
  return (Math.max(0, watts) * Math.max(0, minutes)) / (1000 * 60);
}

export function todayEnergyKWh(appliances: Appliance[]) {
  return appliances.reduce((sum, a) => sum + applianceEnergyKWh(a), 0);
}

export function applianceEnergyKWh(a: Appliance) {
  return energyKWhFromWattsMinutes(effectiveRunningWatts(a), a.todayMinutes);
}

export function applianceEnergyByTariff(a: Appliance): EnergyByTariff {
  const dayKWh = energyKWhFromWattsMinutes(effectiveRunningWatts(a), a.todayDayMinutes ?? 0);
  const nightKWh = energyKWhFromWattsMinutes(effectiveRunningWatts(a), a.todayNightMinutes ?? 0);
  const trackedTotal = dayKWh + nightKWh;
  if (trackedTotal > 0 || !a.todayMinutes) {
    return { dayKWh, nightKWh, totalKWh: trackedTotal };
  }

  // Backward compatibility for persisted data created before tariff minute buckets existed.
  const fallbackTotal = applianceEnergyKWh(a);
  return { dayKWh: fallbackTotal, nightKWh: 0, totalKWh: fallbackTotal };
}

export function householdEnergyByTariff(appliances: Appliance[]): EnergyByTariff {
  return appliances.reduce<EnergyByTariff>(
    (sum, appliance) => {
      const point = applianceEnergyByTariff(appliance);
      return {
        dayKWh: sum.dayKWh + point.dayKWh,
        nightKWh: sum.nightKWh + point.nightKWh,
        totalKWh: sum.totalKWh + point.totalKWh,
      };
    },
    { dayKWh: 0, nightKWh: 0, totalKWh: 0 }
  );
}

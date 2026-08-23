import type { Appliance } from '../models/appliance';
import type {
  BillPrediction,
  CarbonEstimate,
  DailyUsagePoint,
  HealthAlert,
  HouseholdComparison,
  HourlyUsagePoint,
  MonthlySnapshot,
} from '../models/analytics';
import { applianceEnergyByTariff, applianceEnergyKWh, totalLoadW, type EnergyByTariff } from '../utils/energy';
import { estimateCostForUsage, getTariffPeriod } from '../utils/tariffs';
import { toISODate } from '../utils/time';

const CO2_KG_PER_KWH = 0.45;
const TREE_CO2_KG_PER_MONTH = 1.83;
const AVERAGE_HOUSEHOLD_DAILY_KWH = 11.2;

function daysInCurrentMonth(now = new Date()) {
  return new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
}

function dayOfMonth(now = new Date()) {
  return now.getDate();
}

export function buildTodaySnapshot(params: {
  appliances: Appliance[];
  monthToDateKWh: number;
  existing?: DailyUsagePoint;
  now?: Date;
}): DailyUsagePoint {
  const now = params.now ?? new Date();
  const applianceBreakdown = params.appliances.reduce<Record<string, number>>((acc, appliance) => {
    acc[appliance.name] = applianceEnergyKWh(appliance);
    return acc;
  }, {});
  const usage = params.appliances.reduce<EnergyByTariff>(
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
  const costEur = estimateCostForUsage({
    dayKWh: usage.dayKWh,
    nightKWh: usage.nightKWh,
    monthToDateKWh: params.monthToDateKWh,
  });

  return {
    dateISO: toISODate(now),
    kWh: usage.totalKWh,
    dayKWh: usage.dayKWh,
    nightKWh: usage.nightKWh,
    costEur,
    peakLoadW: Math.max(params.existing?.peakLoadW ?? 0, totalLoadW(params.appliances)),
    applianceBreakdown,
  };
}

export function upsertTodayHistory(
  history: DailyUsagePoint[],
  snapshot: DailyUsagePoint,
  maxDays = 370
) {
  const next = history.filter((point) => point.dateISO !== snapshot.dateISO);
  next.push(snapshot);
  return next.sort((a, b) => a.dateISO.localeCompare(b.dateISO)).slice(-maxDays);
}

export function hourlyUsageFromAppliances(appliances: Appliance[], now = new Date()): HourlyUsagePoint[] {
  const currentHour = now.getHours();
  const todayKWh = appliances.reduce((sum, appliance) => sum + applianceEnergyKWh(appliance), 0);
  const activeHours = Math.max(1, currentHour + 1);
  return Array.from({ length: 24 }, (_, hour) => {
    const weight = hour <= currentHour ? 0.55 + ((hour % 5) * 0.12) : 0;
    const kWh = hour <= currentHour ? (todayKWh / activeHours) * weight : 0;
    const tariff = getTariffPeriod(new Date(now.getFullYear(), now.getMonth(), now.getDate(), hour));
    return {
      hour,
      kWh,
      costEur: estimateCostForUsage({
        dayKWh: tariff === 'day' ? kWh : 0,
        nightKWh: tariff === 'night' ? kWh : 0,
        monthToDateKWh: 0,
      }),
      tariff,
    };
  });
}

export function normalizeHourlyUsage(
  points: Array<{ hour: number; kWh: number; costEur?: number; tariff?: 'day' | 'night' }>,
  now = new Date()
): HourlyUsagePoint[] {
  return Array.from({ length: 24 }, (_, hour) => {
    const existing = points.find((point) => point.hour === hour);
    const tariff = existing?.tariff ?? getTariffPeriod(new Date(now.getFullYear(), now.getMonth(), now.getDate(), hour));
    const kWh = existing?.kWh ?? 0;
    return {
      hour,
      kWh,
      tariff,
      costEur:
        existing?.costEur ??
        estimateCostForUsage({
          dayKWh: tariff === 'day' ? kWh : 0,
          nightKWh: tariff === 'night' ? kWh : 0,
          monthToDateKWh: 0,
        }),
    };
  });
}

export function aggregateWeekly(history: DailyUsagePoint[]) {
  const usage = history.slice(-7).reduce(
    (sum, point) => ({
      kWh: sum.kWh + point.kWh,
      dayKWh: sum.dayKWh + (point.dayKWh ?? point.kWh),
      nightKWh: sum.nightKWh + (point.nightKWh ?? 0),
    }),
    { kWh: 0, dayKWh: 0, nightKWh: 0 }
  );
  return {
    ...usage,
    costEur: estimateCostForUsage({
      dayKWh: usage.dayKWh,
      nightKWh: usage.nightKWh,
      monthToDateKWh: 0,
    }),
  };
}

export function aggregateMonthly(history: DailyUsagePoint[], now = new Date()) {
  const monthPrefix = toISODate(now).slice(0, 7);
  const usage = history
    .filter((point) => point.dateISO.startsWith(monthPrefix))
    .reduce(
      (sum, point) => ({
        kWh: sum.kWh + point.kWh,
        dayKWh: sum.dayKWh + (point.dayKWh ?? point.kWh),
        nightKWh: sum.nightKWh + (point.nightKWh ?? 0),
      }),
      { kWh: 0, dayKWh: 0, nightKWh: 0 }
    );
  return {
    ...usage,
    costEur: estimateCostForUsage({
      dayKWh: usage.dayKWh,
      nightKWh: usage.nightKWh,
      monthToDateKWh: 0,
    }),
  };
}

export function aggregateMonthBeforeDate(history: DailyUsagePoint[], date = new Date()) {
  const dateISO = toISODate(date);
  const monthPrefix = dateISO.slice(0, 7);
  return history
    .filter((point) => point.dateISO.startsWith(monthPrefix) && point.dateISO < dateISO)
    .reduce(
      (sum, point) => ({
        kWh: sum.kWh + point.kWh,
        dayKWh: sum.dayKWh + (point.dayKWh ?? point.kWh),
        nightKWh: sum.nightKWh + (point.nightKWh ?? 0),
      }),
      { kWh: 0, dayKWh: 0, nightKWh: 0 }
    );
}

export function averageKWh(history: DailyUsagePoint[], days: number) {
  const slice = history.slice(-days);
  if (!slice.length) return 0;
  return slice.reduce((sum, point) => sum + point.kWh, 0) / slice.length;
}

export function predictMonthlyBill(params: {
  history: DailyUsagePoint[];
  todayKWh: number;
  todayCostEur: number;
  monthToDateKWh: number;
  previousMonth?: MonthlySnapshot;
  now?: Date;
}): BillPrediction {
  const now = params.now ?? new Date();
  const monthly = aggregateMonthly(params.history, now);
  const elapsedDays = Math.max(1, dayOfMonth(now));
  const days = daysInCurrentMonth(now);
  const currentMonthKWh = monthly.kWh || params.todayKWh;
  const currentMonthCost = monthly.costEur || params.todayCostEur;
  const averageDailyKWh = currentMonthKWh / elapsedDays;
  const averageDailyCost = currentMonthCost / elapsedDays;
  const projectedKWh = averageDailyKWh * days;
  const projectedCostEur = averageDailyCost * days;
  const previousMonthCostEur = params.previousMonth?.totalCostEur ?? 0;
  const previousMonthDeltaPercent = previousMonthCostEur
    ? ((projectedCostEur - previousMonthCostEur) / previousMonthCostEur) * 100
    : 0;

  return {
    projectedKWh,
    projectedCostEur,
    estimatedTotalBillEur: projectedCostEur,
    currentMonthCostEur: currentMonthCost,
    previousMonthCostEur,
    previousMonthDeltaPercent,
    savingsAtTenPercentReductionEur: projectedCostEur * 0.1,
  };
}

export function estimateCarbon(todayKWh: number, monthKWh: number): CarbonEstimate {
  const todayKg = todayKWh * CO2_KG_PER_KWH;
  const monthKg = monthKWh * CO2_KG_PER_KWH;
  return {
    todayKg,
    monthKg,
    treesToOffset: Math.ceil(monthKg / TREE_CO2_KG_PER_MONTH),
  };
}

export function compareHousehold(history: DailyUsagePoint[], todayKWh: number): HouseholdComparison {
  const weekly = aggregateWeekly(history);
  const userWeeklyKWh = weekly.kWh || todayKWh;
  const weeklyAverageKWh = AVERAGE_HOUSEHOLD_DAILY_KWH * 7;
  return {
    dailyAverageKWh: AVERAGE_HOUSEHOLD_DAILY_KWH,
    weeklyAverageKWh,
    userDailyKWh: todayKWh,
    userWeeklyKWh,
    dailyDeltaPercent: ((todayKWh - AVERAGE_HOUSEHOLD_DAILY_KWH) / AVERAGE_HOUSEHOLD_DAILY_KWH) * 100,
    weeklyDeltaPercent: ((userWeeklyKWh - weeklyAverageKWh) / weeklyAverageKWh) * 100,
  };
}

export function detectHealthAlerts(appliances: Appliance[], todayKWh: number): HealthAlert[] {
  const alerts: HealthAlert[] = [];
  appliances.forEach((appliance) => {
    const normalWattage = appliance.normalWattage ?? appliance.wattage;
    if (appliance.wattage > normalWattage * 1.35) {
      alerts.push({
        id: `${appliance.id}-wattage`,
        applianceId: appliance.id,
        applianceName: appliance.name,
        severity: 'warning',
        message: `${appliance.name} is rated ${Math.round(((appliance.wattage / normalWattage) - 1) * 100)}% above its normal profile.`,
      });
    }

    const averageMinutes = appliance.averageDailyMinutes ?? 180;
    if (appliance.todayMinutes > averageMinutes * 1.75 && appliance.todayMinutes > 240) {
      alerts.push({
        id: `${appliance.id}-runtime`,
        applianceId: appliance.id,
        applianceName: appliance.name,
        severity: appliance.todayMinutes > 600 ? 'critical' : 'warning',
        message: `${appliance.name} has been active for ${Math.round(appliance.todayMinutes / 60)} hours today.`,
      });
    }
  });

  const currentLoad = totalLoadW(appliances);
  if (todayKWh > 0 && currentLoad > 3000) {
    alerts.push({
      id: 'home-spike',
      applianceId: 'household',
      applianceName: 'Household',
      severity: 'critical',
      message: 'A sudden whole-home load spike is active. Check high-power appliances.',
    });
  }

  return alerts;
}

export function monthlySnapshotsFromHistory(history: DailyUsagePoint[]): MonthlySnapshot[] {
  const grouped = history.reduce<Record<string, MonthlySnapshot>>((acc, point) => {
    const monthISO = point.dateISO.slice(0, 7);
    acc[monthISO] ??= { monthISO, totalKWh: 0, totalCostEur: 0 };
    acc[monthISO].totalKWh += point.kWh;
    acc[monthISO].totalCostEur += point.costEur;
    return acc;
  }, {});
  return Object.values(grouped).sort((a, b) => a.monthISO.localeCompare(b.monthISO));
}

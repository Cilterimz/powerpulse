import type { TariffPeriod } from '../utils/tariffs';

export type UsageSession = {
  id: string;
  applianceId: string;
  applianceName: string;
  powerW: number;
  startAt: number;
  endAt: number;
  segments: Array<{
    startAt: number;
    endAt: number;
    period: TariffPeriod;
    kWh: number;
  }>;
  totalKWh: number;
  costEur: number;
};

export type HourlyUsagePoint = {
  hour: number;
  kWh: number;
  costEur: number;
  tariff: TariffPeriod;
};

export type DailyUsagePoint = {
  dateISO: string;
  kWh: number;
  dayKWh: number;
  nightKWh: number;
  costEur: number;
  peakLoadW: number;
  applianceBreakdown: Record<string, number>;
};

export type MonthlySnapshot = {
  monthISO: string;
  totalKWh: number;
  totalCostEur: number;
};

export type BudgetGoal = {
  monthlyLimitEur: number;
};

export type NotificationType =
  | 'peak_tariff'
  | 'night_tariff'
  | 'budget'
  | 'weekly_report'
  | 'challenge';

export type NotificationItem = {
  id: string;
  type: NotificationType;
  title: string;
  body: string;
  createdAt: number;
  read: boolean;
};

export type EnergyInsightSeverity = 'info' | 'success' | 'warning' | 'critical';

export type EnergyInsight = {
  id: string;
  title: string;
  body: string;
  severity: EnergyInsightSeverity;
  actionLabel?: string;
};

export type ApplianceSchedule = {
  id: string;
  applianceId: string;
  applianceName: string;
  startAt: number;
  durationMinutes: number;
  createdAt: number;
  status: 'scheduled' | 'completed' | 'cancelled';
  estimatedCostEur?: number;
  lowTariffCostEur?: number;
  potentialSavingEur?: number;
};

export type HealthAlert = {
  id: string;
  applianceId: string;
  applianceName: string;
  message: string;
  severity: EnergyInsightSeverity;
};

export type HouseholdComparison = {
  dailyAverageKWh: number;
  weeklyAverageKWh: number;
  userDailyKWh: number;
  userWeeklyKWh: number;
  dailyDeltaPercent: number;
  weeklyDeltaPercent: number;
};

export type CarbonEstimate = {
  todayKg: number;
  monthKg: number;
  treesToOffset: number;
};

export type BillPrediction = {
  projectedKWh: number;
  projectedCostEur: number;
  estimatedTotalBillEur: number;
  currentMonthCostEur: number;
  previousMonthCostEur: number;
  previousMonthDeltaPercent: number;
  savingsAtTenPercentReductionEur: number;
};

export type TariffPeriod = 'day' | 'night';

export type TariffConfig = {
  effectiveFrom: string;
  reviewDate?: string;
  summer: { highStartMinute: number; highEndMinute: number };
  winter: { highStartMinute: number; highEndMinute: number };
  firstBlockLimitKWh: number;
  highFirstBlockEurPerKWh: number;
  lowFirstBlockEurPerKWh: number;
  highSecondBlockEurPerKWh: number;
  lowSecondBlockEurPerKWh: number;
};

// Keep tariff data centralized so a future ZRRE update changes one record.
export const TARIFF_CONFIGS: TariffConfig[] = [
  {
    effectiveFrom: '2026-01-01',
    summer: { highStartMinute: 8 * 60, highEndMinute: 23 * 60 },
    winter: { highStartMinute: 7 * 60, highEndMinute: 22 * 60 },
    firstBlockLimitKWh: 800,
    highFirstBlockEurPerKWh: 0.0905,
    lowFirstBlockEurPerKWh: 0.0388,
    highSecondBlockEurPerKWh: 0.1543,
    lowSecondBlockEurPerKWh: 0.0728,
  },
];

export const TARIFFS = TARIFF_CONFIGS[0];

function activeConfig(date: Date) {
  return TARIFF_CONFIGS.slice().reverse().find((config) => date >= new Date(`${config.effectiveFrom}T00:00:00`)) ?? TARIFF_CONFIGS[0];
}

function isSummer(date: Date) {
  const month = date.getMonth() + 1;
  return month >= 4 && month <= 9;
}

export function tariffWindowForDate(date: Date = new Date()) {
  const config = activeConfig(date);
  return isSummer(date) ? config.summer : config.winter;
}

export function getTariffPeriod(now: Date = new Date()): TariffPeriod {
  const minutes = now.getHours() * 60 + now.getMinutes();
  const window = tariffWindowForDate(now);
  return minutes >= window.highStartMinute && minutes < window.highEndMinute ? 'day' : 'night';
}

export type TariffSegment = { startAt: number; endAt: number; period: TariffPeriod; kWh: number };

export function splitUsageByTariff(startAt: number | Date, endAt: number | Date, watts: number): TariffSegment[] {
  const start = typeof startAt === 'number' ? startAt : startAt.getTime();
  const end = typeof endAt === 'number' ? endAt : endAt.getTime();
  if (end <= start || watts <= 0) return [];

  const segments: TariffSegment[] = [];
  let cursor = start;
  while (cursor < end) {
    const current = new Date(cursor);
    const period = getTariffPeriod(current);
    const window = tariffWindowForDate(current);
    const boundary = new Date(current);
    const boundaryMinutes = period === 'day' ? window.highEndMinute : window.highStartMinute;
    boundary.setHours(Math.floor(boundaryMinutes / 60), boundaryMinutes % 60, 0, 0);
    if (boundary.getTime() <= cursor) boundary.setDate(boundary.getDate() + 1);
    const midnight = new Date(current.getFullYear(), current.getMonth(), current.getDate() + 1).getTime();
    const segmentEnd = Math.min(end, boundary.getTime(), midnight);
    segments.push({
      startAt: cursor,
      endAt: segmentEnd,
      period,
      kWh: (Math.max(0, watts) * (segmentEnd - cursor)) / (1000 * 60 * 60),
    });
    cursor = segmentEnd;
  }
  return segments;
}

export function estimateCostForSegments(segments: TariffSegment[], monthToDateKWh = 0) {
  let consumed = Math.max(0, monthToDateKWh);
  return segments.reduce((cost, segment) => {
    const segmentCost = estimateCostEur({ period: segment.period, monthToDateKWh: consumed, addKWh: segment.kWh });
    consumed += segment.kWh;
    return cost + segmentCost;
  }, 0);
}

export function estimateCostEur(params: {
  period: TariffPeriod;
  monthToDateKWh: number;
  addKWh: number;
}) {
  const { period, monthToDateKWh, addKWh } = params;
  const limit = TARIFFS.firstBlockLimitKWh;
  const alreadyInBlock1 = Math.max(0, limit - monthToDateKWh);
  const kWhAtRate1 = Math.min(addKWh, alreadyInBlock1);
  const kWhAtRate2 = Math.max(0, addKWh - kWhAtRate1);
  const firstRate = period === 'day' ? TARIFFS.highFirstBlockEurPerKWh : TARIFFS.lowFirstBlockEurPerKWh;
  const secondRate = period === 'day' ? TARIFFS.highSecondBlockEurPerKWh : TARIFFS.lowSecondBlockEurPerKWh;
  return kWhAtRate1 * firstRate + kWhAtRate2 * secondRate;
}

export function estimateCostForUsage(params: {
  dayKWh: number;
  nightKWh: number;
  monthToDateKWh: number;
}) {
  const dayKWh = Math.max(0, params.dayKWh);
  const nightKWh = Math.max(0, params.nightKWh);
  const totalKWh = dayKWh + nightKWh;
  if (totalKWh <= 0) return 0;

  const remainingFirstBlock = Math.max(0, TARIFFS.firstBlockLimitKWh - params.monthToDateKWh);
  const firstBlockShare = Math.min(1, remainingFirstBlock / totalKWh);
  const secondBlockShare = 1 - firstBlockShare;

  return (
    dayKWh *
      (TARIFFS.highFirstBlockEurPerKWh * firstBlockShare +
        TARIFFS.highSecondBlockEurPerKWh * secondBlockShare) +
    nightKWh *
      (TARIFFS.lowFirstBlockEurPerKWh * firstBlockShare +
        TARIFFS.lowSecondBlockEurPerKWh * secondBlockShare)
  );
}

export function tariffPeriodForMinuteBucket(now: Date = new Date()): 'todayDayMinutes' | 'todayNightMinutes' {
  return getTariffPeriod(now) === 'day' ? 'todayDayMinutes' : 'todayNightMinutes';
}

export function bestTimeSuggestion(): string {
  return 'Best time to run heavy appliances: night tariff (after 23:00 in summer, after 22:00 in winter).';
}

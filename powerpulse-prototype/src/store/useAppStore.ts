import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';

import type { Appliance } from '../models/appliance';
import type { Challenge } from '../models/challenge';
import type { RewardsState } from '../models/rewards';
import type {
  ApplianceSchedule,
  BudgetGoal,
  DailyUsagePoint,
  EnergyInsight,
  HealthAlert,
  HourlyUsagePoint,
  NotificationItem,
  UsageSession,
} from '../models/analytics';
import { totalLoadW, todayEnergyKWh, applianceEnergyKWh, householdEnergyByTariff, energyKWhFromWattsMinutes, effectiveRunningWatts } from '../utils/energy';
import { estimateCostForSegments, estimateCostForUsage, getTariffPeriod, splitUsageByTariff, tariffPeriodForMinuteBucket } from '../utils/tariffs';
import { toISODate } from '../utils/time';
import {
  buildTodaySnapshot,
  aggregateMonthBeforeDate,
  aggregateMonthly,
  detectHealthAlerts,
  predictMonthlyBill,
  upsertTodayHistory,
} from '../services/analytics';
import { defaultInsightProvider } from '../services/insights';
import { buildSchedule } from '../services/scheduling';
import { buildSmartNotifications } from '../services/notifications';
import { syncAppliances, syncUsageSession } from '../services/cloudData';

type User = {
  id: string;
  name: string;
  email: string;
  isFromKosovo: boolean;
};

type HouseholdProfile = {
  name: string;
  members: number;
};

type AppState = {
  household: HouseholdProfile;
  appliances: Appliance[];

  // Usage tracking
  monthToDateKWh: number;
  dailyHistory: DailyUsagePoint[]; // last N days
  hourlyUsage: HourlyUsagePoint[];
  usageSessions: UsageSession[];
  previousMonthCostEur: number;
  budget: BudgetGoal;

  // Rewards & challenges
  rewards: RewardsState;
  challenge: Challenge;
  schedules: ApplianceSchedule[];
  notifications: NotificationItem[];

  // Auth
  user: User | null;
  authToken?: string;

  // UI / settings
  notificationsEnabled: boolean;

  // Derived helpers (computed at read-time)
  getTotalLoadW: () => number;
  getTodayKWh: () => number;
  getEstimatedCostEurToday: () => number;
  getTariffPeriod: () => 'day' | 'night';
  getMostConsumingAppliance: () => Appliance | undefined;
  getEnergyInsights: () => EnergyInsight[];
  getHealthAlerts: () => HealthAlert[];

  // Actions
  setHousehold: (profile: Partial<HouseholdProfile>) => void;
  toggleAppliance: (id: string) => void;
  tickMinute: () => void;
  recordTodaySnapshot: () => void;
  addAppliance: (input: { name: string; wattage: number }) => void;
  removeAppliance: (id: string) => void;
  updateAppliance: (id: string, patch: Partial<Pick<Appliance, 'name' | 'wattage'>>) => void;
  scheduleAppliance: (id: string, durationMinutes?: number) => void;
  cancelSchedule: (id: string) => void;

  startChallenge: () => void;
  completeChallengeIfEligible: () => boolean;

  setNotificationsEnabled: (v: boolean) => void;
  refreshNotifications: () => void;
  markNotificationRead: (id: string) => void;
  setMonthlyBudget: (monthlyLimitEur: number) => void;
  login: (user: User, token?: string) => void;
  logout: () => void;
  resetAll: () => void;
};

const PRELOAD: Array<Pick<Appliance, 'name' | 'wattage' | 'dutyCycle' | 'category' | 'averageDailyMinutes' | 'standbyWattage'>> = [
  { name: 'Washing Machine', wattage: 500, dutyCycle: 0.9, category: 'laundry', averageDailyMinutes: 70, standbyWattage: 1 },
  { name: 'Dishwasher', wattage: 1200, dutyCycle: 0.75, category: 'dishwasher', averageDailyMinutes: 90, standbyWattage: 1 },
  { name: 'Refrigerator', wattage: 150, dutyCycle: 0.35, category: 'cold', averageDailyMinutes: 1440, standbyWattage: 0 },
  { name: 'TV', wattage: 90, dutyCycle: 1, category: 'electronics', averageDailyMinutes: 240, standbyWattage: 1 },
  { name: 'Kettle', wattage: 2200, dutyCycle: 1, category: 'cooking', averageDailyMinutes: 10, standbyWattage: 0 },
  { name: 'Lights', wattage: 80, dutyCycle: 1, category: 'lighting', averageDailyMinutes: 300, standbyWattage: 0 },
  { name: 'Laptop', wattage: 60, dutyCycle: 0.75, category: 'electronics', averageDailyMinutes: 360, standbyWattage: 1 },
];

function uid() {
  return Math.random().toString(16).slice(2) + Date.now().toString(16);
}

function initialAppliances(): Appliance[] {
  const now = Date.now();
  return PRELOAD.map((p) => ({
    id: uid(),
    name: p.name,
    wattage: p.wattage,
    normalWattage: p.wattage,
    dutyCycle: p.dutyCycle,
    category: p.category,
    averageDailyMinutes: p.averageDailyMinutes,
    standbyWattage: p.standbyWattage,
    isOn: p.name === 'Refrigerator',
    usageStartedAt: p.name === 'Refrigerator' ? now : undefined,
    usageLastTrackedAt: p.name === 'Refrigerator' ? now : undefined,
    todayMinutes: 0,
    todayDayMinutes: 0,
    todayNightMinutes: 0,
    createdAt: now,
  }));
}

function initialRewards(): RewardsState {
  return {
    points: 0,
    streakDays: 0,
    badges: {
      starter: true,
      saver_100: false,
      streak_3: false,
      streak_7: false,
    },
  };
}

function initialChallenge(): Challenge {
  return {
    id: 'peak-1',
    title: 'Peak Alert: Reduce Load (30 min)',
    description:
      'A grid peak event is happening. Reduce your active load to earn points.',
    status: 'idle',
    baselineLoadW: 0,
    targetReductionW: 300, // reduce at least 300W
    pointsReward: 50,
  };
}

const STORAGE_KEY = 'powerpulse_kosovo_v1';

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
      household: { name: 'My Home', members: 3 },
      appliances: initialAppliances(),
      monthToDateKWh: 0,
      dailyHistory: [],
      hourlyUsage: [],
      usageSessions: [],
      previousMonthCostEur: 0,
      budget: { monthlyLimitEur: 75 },
      rewards: initialRewards(),
      challenge: initialChallenge(),
      schedules: [],
      notifications: [],
      user: null,
      authToken: undefined,
      notificationsEnabled: true,

      getTotalLoadW: () => totalLoadW(get().appliances),
      getTodayKWh: () => todayEnergyKWh(get().appliances),
      getTariffPeriod: () => getTariffPeriod(),
      getEstimatedCostEurToday: () => {
        const usage = householdEnergyByTariff(get().appliances);
        const monthBeforeToday = aggregateMonthBeforeDate(get().dailyHistory);
        return estimateCostForUsage({
          dayKWh: usage.dayKWh,
          nightKWh: usage.nightKWh,
          monthToDateKWh: monthBeforeToday.kWh,
        });
      },
      getMostConsumingAppliance: () => {
        const aps = get().appliances;
        if (aps.length === 0) return undefined;
        return aps
          .slice()
          .sort((a, b) => applianceEnergyKWh(b) - applianceEnergyKWh(a))[0];
      },
      getEnergyInsights: () => {
        const s = get();
        const todaySnapshot = buildTodaySnapshot({
          appliances: s.appliances,
          monthToDateKWh: aggregateMonthBeforeDate(s.dailyHistory).kWh,
          existing: s.dailyHistory.find((point) => point.dateISO === toISODate(new Date())),
        });
        return defaultInsightProvider.generate({
          appliances: s.appliances,
          todayKWh: todaySnapshot.kWh,
          todayCostEur: todaySnapshot.costEur,
          history: upsertTodayHistory(s.dailyHistory, todaySnapshot),
        });
      },
      getHealthAlerts: () => detectHealthAlerts(get().appliances, get().getTodayKWh()),

      setHousehold: (profile) =>
        set((s) => ({ household: { ...s.household, ...profile } })),

      toggleAppliance: (id) =>
        set((s) => {
          const now = Date.now();
          let usageSessions = s.usageSessions;
          const appliances = s.appliances.map((a) => {
            if (a.id !== id) return a;
            if (a.isOn && a.usageStartedAt) {
              const segments = splitUsageByTariff(a.usageStartedAt, now, effectiveRunningWatts(a));
              const untrackedSegments = splitUsageByTariff(a.usageLastTrackedAt ?? a.usageStartedAt, now, effectiveRunningWatts(a));
              const untrackedMinutes = (now - (a.usageLastTrackedAt ?? a.usageStartedAt)) / (60 * 1000);
              usageSessions = [{
                id: `${a.id}-${a.usageStartedAt}`,
                applianceId: a.id,
                applianceName: a.name,
                powerW: effectiveRunningWatts(a),
                startAt: a.usageStartedAt,
                endAt: now,
                segments,
                totalKWh: segments.reduce((sum, segment) => sum + segment.kWh, 0),
                costEur: estimateCostForSegments(segments, s.monthToDateKWh),
              }, ...usageSessions].slice(0, 500);
              return {
                ...a,
                isOn: false,
                usageStartedAt: undefined,
                usageLastTrackedAt: undefined,
                todayMinutes: a.todayMinutes + Math.max(0, untrackedMinutes),
                todayDayMinutes: (a.todayDayMinutes ?? 0) + untrackedSegments.filter((segment) => segment.period === 'day').reduce((sum, segment) => sum + (segment.endAt - segment.startAt) / 60000, 0),
                todayNightMinutes: (a.todayNightMinutes ?? 0) + untrackedSegments.filter((segment) => segment.period === 'night').reduce((sum, segment) => sum + (segment.endAt - segment.startAt) / 60000, 0),
              };
            }
            return { ...a, isOn: true, usageStartedAt: now, usageLastTrackedAt: now };
          });
          const snapshot = buildTodaySnapshot({
            appliances,
            monthToDateKWh: aggregateMonthBeforeDate(s.dailyHistory).kWh,
            existing: s.dailyHistory.find((point) => point.dateISO === toISODate(new Date())),
          });
          const completedSession = usageSessions[0];
          if (s.user && s.authToken && completedSession) {
            void syncUsageSession(s.user.id, s.authToken, completedSession).catch(() => undefined);
          }
          if (s.user && s.authToken) {
            void syncAppliances(s.user.id, s.authToken, appliances).catch(() => undefined);
          }
          return {
            appliances,
            dailyHistory: upsertTodayHistory(s.dailyHistory, snapshot),
            usageSessions,
          };
        }),

      /**
       * Simulate real-time usage: every minute, active appliances accumulate 1 minute.
       * This keeps the prototype "alive" without needing background services.
       */
      tickMinute: () =>
        set((s) => {
          const now = new Date();
          const bucket = tariffPeriodForMinuteBucket(new Date());
          const tariff = getTariffPeriod(now);
          const currentLoadW = totalLoadW(s.appliances);
          const minuteKWh = energyKWhFromWattsMinutes(currentLoadW, 1);
          const minuteCostEur = estimateCostForUsage({
            dayKWh: tariff === 'day' ? minuteKWh : 0,
            nightKWh: tariff === 'night' ? minuteKWh : 0,
            monthToDateKWh: s.monthToDateKWh,
          });
          const appliances = s.appliances.map((a) =>
            a.isOn
              ? {
                  ...a,
                  todayMinutes: a.todayMinutes + 1,
                  usageLastTrackedAt: now.getTime(),
                  [bucket]: (a[bucket] ?? 0) + 1,
                }
              : a
          );
          const snapshot = buildTodaySnapshot({
            appliances,
            monthToDateKWh: aggregateMonthBeforeDate(s.dailyHistory, now).kWh,
            existing: s.dailyHistory.find((point) => point.dateISO === toISODate(new Date())),
          });
          const dailyHistory = upsertTodayHistory(s.dailyHistory, snapshot);
          const monthly = aggregateMonthly(dailyHistory, now);
          const hourlyUsage = upsertHourlyUsage(s.hourlyUsage, {
            hour: now.getHours(),
            kWh: minuteKWh,
            costEur: minuteCostEur,
            tariff,
          });
          return {
            appliances,
            dailyHistory,
            hourlyUsage,
            usageSessions: s.usageSessions,
            monthToDateKWh: monthly.kWh,
          };
        }),

      recordTodaySnapshot: () =>
        set((s) => {
          const snapshot = buildTodaySnapshot({
            appliances: s.appliances,
            monthToDateKWh: aggregateMonthBeforeDate(s.dailyHistory).kWh,
            existing: s.dailyHistory.find((point) => point.dateISO === toISODate(new Date())),
          });
          const dailyHistory = upsertTodayHistory(s.dailyHistory, snapshot);
          const monthly = aggregateMonthly(dailyHistory);
          return {
            dailyHistory,
            monthToDateKWh: monthly.kWh,
          };
        }),

      addAppliance: (input) =>
        set((s) => ({
          appliances: [
            {
              id: uid(),
              name: input.name.trim() || 'New Appliance',
              wattage: Math.max(1, Math.round(input.wattage)),
              normalWattage: Math.max(1, Math.round(input.wattage)),
              dutyCycle: 1,
              category: 'other',
              standbyWattage: 0,
              averageDailyMinutes: 120,
              isOn: false,
              todayMinutes: 0,
              todayDayMinutes: 0,
              todayNightMinutes: 0,
              createdAt: Date.now(),
            },
            ...s.appliances,
          ],
        })),

      removeAppliance: (id) =>
        set((s) => ({ appliances: s.appliances.filter((a) => a.id !== id) })),

      updateAppliance: (id, patch) =>
        set((s) => ({
          appliances: s.appliances.map((a) =>
            a.id !== id
              ? a
              : {
                  ...a,
                  name:
                    patch.name !== undefined ? patch.name.trim() || a.name : a.name,
                  wattage:
                    patch.wattage !== undefined
                      ? Math.max(1, Math.round(patch.wattage))
                      : a.wattage,
                }
          ),
        })),

      scheduleAppliance: (id, durationMinutes = 60) =>
        set((s) => {
          const appliance = s.appliances.find((a) => a.id === id);
          if (!appliance) return {};
          const schedule = buildSchedule(appliance, durationMinutes);
          return {
            schedules: [schedule, ...s.schedules].slice(0, 20),
            appliances: s.appliances.map((a) =>
              a.id === id ? { ...a, scheduledStartAt: schedule.startAt } : a
            ),
          };
        }),

      cancelSchedule: (id) =>
        set((s) => ({
          schedules: s.schedules.map((schedule) =>
            schedule.id === id ? { ...schedule, status: 'cancelled' } : schedule
          ),
        })),

      startChallenge: () =>
        set((s) => {
          const baseline = totalLoadW(s.appliances);
          const now = Date.now();
          return {
            challenge: {
              ...s.challenge,
              status: 'active',
              baselineLoadW: baseline,
              startedAt: now,
              endsAt: now + 30 * 60 * 1000, // 30 minutes
            },
          };
        }),

      /**
       * Success when current load <= baseline - targetReductionW before end time.
       * Returns true if it transitions to success and grants reward.
       */
      completeChallengeIfEligible: () => {
        const s = get();
        const c = s.challenge;
        if (c.status !== 'active') return false;
        const now = Date.now();
        if (c.endsAt && now > c.endsAt) {
          set({ challenge: { ...c, status: 'failed' } });
          return false;
        }

        const current = s.getTotalLoadW();
        const success = current <= c.baselineLoadW - c.targetReductionW;
        if (!success) return false;

        const todayISO = toISODate(new Date());
        set((prev) => {
          const prevISO = prev.rewards.lastSuccessDateISO;
          let streak = prev.rewards.streakDays;
          if (!prevISO) {
            streak = 1;
          } else {
            const prevDate = new Date(prevISO + 'T00:00:00');
            const todayDate = new Date(todayISO + 'T00:00:00');
            const diffDays = Math.round(
              (todayDate.getTime() - prevDate.getTime()) / (24 * 60 * 60 * 1000)
            );
            if (diffDays === 0) {
              // same day, keep streak
            } else if (diffDays === 1) {
              streak = streak + 1;
            } else {
              streak = 1;
            }
          }

          const points = prev.rewards.points + c.pointsReward;
          const badges = { ...prev.rewards.badges };
          if (points >= 100) badges.saver_100 = true;
          if (streak >= 3) badges.streak_3 = true;
          if (streak >= 7) badges.streak_7 = true;

          return {
            challenge: { ...prev.challenge, status: 'success' },
            rewards: {
              ...prev.rewards,
              points,
              streakDays: streak,
              lastSuccessDateISO: todayISO,
              badges,
            },
          };
        });
        return true;
      },

      setNotificationsEnabled: (v) => set({ notificationsEnabled: v }),

      refreshNotifications: () =>
        set((s) => {
          if (!s.notificationsEnabled) return {};
          const billPrediction = predictMonthlyBill({
            history: s.dailyHistory,
            todayKWh: s.getTodayKWh(),
            todayCostEur: s.getEstimatedCostEurToday(),
            monthToDateKWh: s.monthToDateKWh,
            previousMonth: {
              monthISO: 'previous',
              totalKWh: 0,
              totalCostEur: s.previousMonthCostEur,
            },
          });
          const generated = buildSmartNotifications({
            budgetLimitEur: s.budget.monthlyLimitEur,
            billPrediction,
            schedules: s.schedules,
            challengeActive: s.challenge.status === 'active',
          });
          const existingKeys = new Set(s.notifications.map((item) => `${item.type}-${item.title}`));
          const fresh = generated.filter((item) => !existingKeys.has(`${item.type}-${item.title}`));
          return { notifications: [...fresh, ...s.notifications].slice(0, 25) };
        }),

      markNotificationRead: (id) =>
        set((s) => ({
          notifications: s.notifications.map((item) =>
            item.id === id ? { ...item, read: true } : item
          ),
        })),

      setMonthlyBudget: (monthlyLimitEur) =>
        set({ budget: { monthlyLimitEur: Math.max(0, Number(monthlyLimitEur) || 0) } }),

      login: (user, token) => {
        set({ user, authToken: token });
        if (token) void syncAppliances(user.id, token, get().appliances).catch(() => undefined);
      },
      logout: () =>
        set(() => {
          void AsyncStorage.removeItem(STORAGE_KEY);
          return {
            household: { name: 'My Home', members: 3 },
            appliances: [],
            monthToDateKWh: 0,
            dailyHistory: [],
            hourlyUsage: [],
            usageSessions: [],
            previousMonthCostEur: 0,
            budget: { monthlyLimitEur: 75 },
            rewards: initialRewards(),
            challenge: initialChallenge(),
            schedules: [],
            notifications: [],
            user: null,
            authToken: undefined,
            notificationsEnabled: true,
          };
        }),

      resetAll: () =>
        set(() => ({
          household: { name: 'My Home', members: 3 },
          appliances: initialAppliances(),
          monthToDateKWh: 0,
          dailyHistory: [],
          hourlyUsage: [],
          usageSessions: [],
          previousMonthCostEur: 0,
          budget: { monthlyLimitEur: 75 },
          rewards: initialRewards(),
          challenge: initialChallenge(),
          schedules: [],
          notifications: [],
          user: null,
          authToken: undefined,
          notificationsEnabled: true,
        })),
    }),
    {
      name: STORAGE_KEY,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (s) => ({
        household: s.household,
        appliances: s.appliances,
        monthToDateKWh: s.monthToDateKWh,
        dailyHistory: s.dailyHistory,
        hourlyUsage: s.hourlyUsage,
        usageSessions: s.usageSessions,
        previousMonthCostEur: s.previousMonthCostEur,
        budget: s.budget,
        rewards: s.rewards,
        challenge: s.challenge,
        schedules: s.schedules,
        notifications: s.notifications,
        notificationsEnabled: s.notificationsEnabled,
        authToken: s.authToken,
      }),
      merge: (persisted, current) => ({
        ...current,
        ...(persisted as Partial<AppState>),
        budget: (persisted as Partial<AppState>)?.budget ?? current.budget,
        schedules: (persisted as Partial<AppState>)?.schedules ?? current.schedules,
        usageSessions: (persisted as Partial<AppState>)?.usageSessions ?? current.usageSessions,
        notifications: (persisted as Partial<AppState>)?.notifications ?? current.notifications,
        dailyHistory: ((persisted as Partial<AppState>)?.dailyHistory ?? current.dailyHistory).map(
          (point: any) => ({
            dateISO: point.dateISO,
            kWh: point.kWh,
            costEur: point.costEur ?? 0,
            dayKWh: point.dayKWh ?? point.kWh,
            nightKWh: point.nightKWh ?? 0,
            peakLoadW: point.peakLoadW ?? 0,
            applianceBreakdown: point.applianceBreakdown ?? {},
          })
        ),
        appliances: ((persisted as Partial<AppState>)?.appliances ?? current.appliances).map(
          (appliance: Appliance) => ({
            ...appliance,
            dutyCycle: appliance.dutyCycle ?? 1,
            normalWattage: appliance.normalWattage ?? appliance.wattage,
            standbyWattage: appliance.standbyWattage ?? 0,
            todayDayMinutes: appliance.todayDayMinutes ?? 0,
            todayNightMinutes: appliance.todayNightMinutes ?? 0,
            usageLastTrackedAt: appliance.usageLastTrackedAt,
          })
        ),
        hourlyUsage: ((persisted as Partial<AppState>)?.hourlyUsage ?? current.hourlyUsage).map(
          (point: any) => ({
            hour: point.hour,
            kWh: point.kWh,
            costEur: point.costEur ?? 0,
            tariff: point.tariff ?? 'day',
          })
        ),
      }),
    }
  )
);

function upsertHourlyUsage(
  hourlyUsage: HourlyUsagePoint[],
  increment: HourlyUsagePoint
): HourlyUsagePoint[] {
  const existing = hourlyUsage.find((point) => point.hour === increment.hour);
  const next = hourlyUsage.filter((point) => point.hour !== increment.hour);
  next.push({
    hour: increment.hour,
    tariff: increment.tariff,
    kWh: (existing?.kWh ?? 0) + increment.kWh,
    costEur: (existing?.costEur ?? 0) + increment.costEur,
  });
  return next.sort((a, b) => a.hour - b.hour);
}

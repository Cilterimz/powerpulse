import type { ApplianceSchedule, BillPrediction, NotificationItem } from '../models/analytics';
import { getTariffPeriod } from '../utils/tariffs';

function notification(type: NotificationItem['type'], title: string, body: string): NotificationItem {
  return {
    id: `${type}-${Date.now()}-${Math.random().toString(16).slice(2)}`,
    type,
    title,
    body,
    createdAt: Date.now(),
    read: false,
  };
}

export function buildSmartNotifications(params: {
  budgetLimitEur: number;
  billPrediction: BillPrediction;
  schedules: ApplianceSchedule[];
  challengeActive: boolean;
  now?: Date;
}): NotificationItem[] {
  const now = params.now ?? new Date();
  const items: NotificationItem[] = [];
  const tariff = getTariffPeriod(now);

  if (tariff === 'night') {
    items.push(notification('night_tariff', 'Night tariff available', 'This is a cheaper time to run heavy appliances.'));
  } else if (now.getHours() === 8) {
    items.push(notification('peak_tariff', 'Day tariff started', 'Shift flexible loads to the evening where possible.'));
  }

  if (params.budgetLimitEur > 0 && params.billPrediction.projectedCostEur >= params.budgetLimitEur * 0.9) {
    items.push(
      notification(
        'budget',
        'Budget almost exceeded',
        `Projected bill is EUR ${params.billPrediction.projectedCostEur.toFixed(2)} against your EUR ${params.budgetLimitEur.toFixed(2)} budget.`
      )
    );
  }

  if (now.getDay() === 1 && now.getHours() >= 9) {
    items.push(notification('weekly_report', 'Weekly energy report ready', 'Review your weekly trend and appliance breakdown.'));
  }

  if (!params.challengeActive && params.billPrediction.projectedCostEur > params.billPrediction.currentMonthCostEur * 1.1) {
    items.push(notification('challenge', 'Try a saving challenge', 'A short load reduction can help lower your monthly projection.'));
  }

  params.schedules
    .filter((schedule) => schedule.status === 'scheduled' && schedule.startAt - now.getTime() <= 15 * 60 * 1000)
    .forEach((schedule) => {
      items.push(notification('night_tariff', `${schedule.applianceName} starts soon`, 'Your scheduled appliance run is coming up.'));
    });

  return items;
}

import type { Appliance } from '../models/appliance';
import type { DailyUsagePoint, EnergyInsight } from '../models/analytics';
import { applianceEnergyKWh, effectiveRunningWatts } from '../utils/energy';
import { TARIFFS } from '../utils/tariffs';

export type InsightContext = {
  appliances: Appliance[];
  todayKWh: number;
  todayCostEur: number;
  history: DailyUsagePoint[];
};

export interface EnergyInsightProvider {
  generate(context: InsightContext): EnergyInsight[];
}

export class RuleBasedInsightProvider implements EnergyInsightProvider {
  generate(context: InsightContext): EnergyInsight[] {
    const insights: EnergyInsight[] = [];
    const total = Math.max(context.todayKWh, 0.001);
    const ranked = context.appliances
      .map((appliance) => ({ appliance, kWh: applianceEnergyKWh(appliance) }))
      .sort((a, b) => b.kWh - a.kWh);

    const top = ranked[0];
    if (top && top.kWh > 0.001) {
      const share = Math.round((top.kWh / total) * 100);
      insights.push({
        id: 'top-appliance',
        title: `${top.appliance.name} leads today`,
        body: `${top.appliance.name} consumes ${share}% of today's tracked energy.`,
        severity: share > 45 ? 'warning' : 'info',
        actionLabel: 'Review appliance',
      });
    }

    const tv = context.appliances.find((appliance) => appliance.name.toLowerCase().includes('tv'));
    if (tv && tv.todayMinutes >= 420) {
      insights.push({
        id: 'tv-runtime',
        title: 'Long entertainment usage',
        body: `Your TV has been active for ${Math.round(tv.todayMinutes / 60)} hours today.`,
        severity: 'warning',
      });
    }

    const washingMachine = context.appliances.find((appliance) =>
      appliance.name.toLowerCase().includes('washing')
    );
    if (washingMachine) {
      const monthlyUse = effectiveRunningWatts(washingMachine) * 12 / 1000;
      const approximateSavings =
        monthlyUse * (TARIFFS.highFirstBlockEurPerKWh - TARIFFS.lowFirstBlockEurPerKWh);
      insights.push({
        id: 'night-washing',
        title: 'Shift laundry to night tariff',
        body: `Running the washing machine during the applicable night tariff could save about EUR ${approximateSavings.toFixed(2)} per month.`,
        severity: 'success',
        actionLabel: 'Schedule',
      });
    }

    const yesterday = context.history.at(-2);
    const today = context.history.at(-1);
    if (yesterday && today && yesterday.kWh > 0.01) {
      const delta = ((today.kWh - yesterday.kWh) / yesterday.kWh) * 100;
      insights.push({
        id: 'daily-trend',
        title: delta >= 0 ? 'Usage increased' : 'Usage decreased',
        body: `Your energy usage ${delta >= 0 ? 'increased' : 'decreased'} ${Math.abs(delta).toFixed(0)}% compared to yesterday.`,
        severity: delta > 15 ? 'warning' : 'info',
      });
    }

    if (!insights.length) {
      insights.push({
        id: 'empty-insight',
        title: 'Start tracking usage',
        body: 'Turn appliances on and PowerPulse will generate personalized recommendations.',
        severity: 'info',
      });
    }

    return insights;
  }
}

export const defaultInsightProvider = new RuleBasedInsightProvider();

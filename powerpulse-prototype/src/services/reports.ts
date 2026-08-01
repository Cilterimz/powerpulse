import type { Appliance } from '../models/appliance';
import type { BillPrediction, DailyUsagePoint } from '../models/analytics';
import { applianceEnergyKWh } from '../utils/energy';
import { aggregateMonthly } from './analytics';

export function generateMonthlyReport(params: {
  appliances: Appliance[];
  history: DailyUsagePoint[];
  bill: BillPrediction;
  challengePoints: number;
}) {
  const applianceLines = params.appliances
    .map((appliance) => `- ${appliance.name}: ${applianceEnergyKWh(appliance).toFixed(2)} kWh today`)
    .join('\n');
  const monthly = aggregateMonthly(params.history);

  return [
    'PowerPulse Monthly Energy Report',
    '',
    `Tracked energy: ${monthly.kWh.toFixed(2)} kWh`,
    `Tracked day energy: ${monthly.dayKWh.toFixed(2)} kWh`,
    `Tracked night energy: ${monthly.nightKWh.toFixed(2)} kWh`,
    `Tracked cost: EUR ${monthly.costEur.toFixed(2)}`,
    `Projected bill: EUR ${params.bill.projectedCostEur.toFixed(2)}`,
    `Projected savings at 10% reduction: EUR ${params.bill.savingsAtTenPercentReductionEur.toFixed(2)}`,
    `Challenge points earned: ${params.challengePoints}`,
    '',
    'Appliance breakdown',
    applianceLines || '- No appliance usage recorded yet.',
  ].join('\n');
}

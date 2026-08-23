export type Appliance = {
  id: string;
  name: string;
  wattage: number; // Rated or user-entered power in W.
  isOn: boolean;
  /**
   * Accumulated usage time for "today" in minutes.
   * We keep minutes to avoid floating point drift and convert to hours when needed.
   */
  todayMinutes: number;
  todayDayMinutes?: number;
  todayNightMinutes?: number;
  usageStartedAt?: number;
  usageLastTrackedAt?: number;
  createdAt: number;
  scheduledStartAt?: number;
  averageDailyMinutes?: number;
  normalWattage?: number;
  /**
   * Fraction of rated power normally drawn across runtime.
   * Example: refrigerators cycle compressors, so 150W rated at 35% duty is 52.5W average.
   */
  dutyCycle?: number;
  standbyWattage?: number;
  category?: ApplianceCategory;
};

export type ApplianceCategory =
  | 'cold'
  | 'laundry'
  | 'dishwasher'
  | 'cooking'
  | 'lighting'
  | 'electronics'
  | 'heating'
  | 'other';

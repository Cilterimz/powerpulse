import type { Appliance } from '../models/appliance';

export type IoTReading = {
  sourceId: string;
  applianceId?: string;
  wattage: number;
  sampledAt: number;
};

export interface EnergyDeviceAdapter {
  connect(): Promise<void>;
  disconnect(): Promise<void>;
  readLatest(): Promise<IoTReading[]>;
}

export class SimulatedEnergyAdapter implements EnergyDeviceAdapter {
  constructor(private readonly getAppliances: () => Appliance[]) {}

  async connect() {
    return undefined;
  }

  async disconnect() {
    return undefined;
  }

  async readLatest() {
    return this.getAppliances()
      .filter((appliance) => appliance.isOn)
      .map((appliance) => ({
        sourceId: `sim-${appliance.id}`,
        applianceId: appliance.id,
        wattage: appliance.wattage,
        sampledAt: Date.now(),
      }));
  }
}

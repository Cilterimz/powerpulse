import type { Appliance } from '../models/appliance';
import type { UsageSession } from '../models/analytics';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL?.replace(/\/$/, '');
const key = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

function config() {
  if (!url || !key) throw new Error('Supabase is not configured.');
  return { url, key };
}

async function upsert(path: string, rows: unknown[], token: string) {
  const settings = config();
  const response = await fetch(`${settings.url}/rest/v1/${path}`, {
    method: 'POST',
    headers: {
      apikey: settings.key,
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      Prefer: 'resolution=merge-duplicates,return=minimal',
    },
    body: JSON.stringify(rows),
  });
  if (!response.ok) throw new Error(`Could not sync ${path}.`);
}

export function syncAppliances(userId: string, token: string, appliances: Appliance[]) {
  return upsert('appliances', appliances.map((appliance) => ({
    id: appliance.id,
    user_id: userId,
    name: appliance.name,
    wattage: appliance.wattage,
    is_on: appliance.isOn,
    category: appliance.category,
  })), token);
}

export function syncUsageSession(userId: string, token: string, session: UsageSession) {
  return upsert('usage_sessions', [{
    id: session.id,
    user_id: userId,
    appliance_id: session.applianceId,
    appliance_name: session.applianceName,
    power_w: session.powerW,
    start_at: new Date(session.startAt).toISOString(),
    end_at: new Date(session.endAt).toISOString(),
    segments: session.segments,
    total_kwh: session.totalKWh,
    cost_eur: session.costEur,
  }], token);
}
import React, { useMemo, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, Share, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { Card } from '../components/Card';
import { EnergyChart, type ChartPoint } from '../components/EnergyChart';
import { EmptyState } from '../components/EmptyState';
import { InsightRow } from '../components/InsightRow';
import { ProgressBar } from '../components/ProgressBar';
import { useAppStore } from '../store/useAppStore';
import { applianceEnergyKWh } from '../utils/energy';
import type { Appliance } from '../models/appliance';
import {
  aggregateMonthly,
  aggregateWeekly,
  compareHousehold,
  estimateCarbon,
  normalizeHourlyUsage,
  predictMonthlyBill,
} from '../services/analytics';
import { generateMonthlyReport } from '../services/reports';

type ChartMode = 'hourly' | 'daily' | 'weekly' | 'monthly';
type BreakdownItem = { name: string; kWh: number };

function formatEur(v: number) {
  return `EUR ${v.toFixed(2)}`;
}

function formatDelta(v: number) {
  if (!Number.isFinite(v) || Math.abs(v) < 0.1) return 'flat';
  return `${Math.abs(v).toFixed(0)}% ${v > 0 ? 'above' : 'below'}`;
}

export function InsightsScreen() {
  const [mode, setMode] = useState<ChartMode>('daily');
  const appliances = useAppStore((s) => s.appliances);
  const dailyHistory = useAppStore((s) => s.dailyHistory);
  const hourlyUsage = useAppStore((s) => s.hourlyUsage);
  const rewards = useAppStore((s) => s.rewards);
  const previousMonthCostEur = useAppStore((s) => s.previousMonthCostEur);
  const budget = useAppStore((s) => s.budget);
  const insights = useAppStore((s) => s.getEnergyInsights());
  const healthAlerts = useAppStore((s) => s.getHealthAlerts());
  const todayKWh = useAppStore((s) => s.getTodayKWh());
  const estTodayCost = useAppStore((s) => s.getEstimatedCostEurToday());
  const most = useAppStore((s) => s.getMostConsumingAppliance());

  const monthly = useMemo(() => aggregateMonthly(dailyHistory), [dailyHistory]);
  const weekly = useMemo(() => aggregateWeekly(dailyHistory), [dailyHistory]);
  const bill = useMemo(
    () =>
      predictMonthlyBill({
        history: dailyHistory,
        todayKWh,
        todayCostEur: estTodayCost,
        monthToDateKWh: monthly.kWh,
        previousMonth: { monthISO: 'previous', totalKWh: 0, totalCostEur: previousMonthCostEur },
      }),
    [dailyHistory, estTodayCost, monthly.kWh, previousMonthCostEur, todayKWh]
  );
  const carbon = useMemo(() => estimateCarbon(todayKWh, Math.max(monthly.kWh, todayKWh)), [monthly.kWh, todayKWh]);
  const comparison = useMemo(() => compareHousehold(dailyHistory, todayKWh), [dailyHistory, todayKWh]);

  const breakdown = useMemo(() => {
    const items: BreakdownItem[] = appliances
      .map((a: Appliance) => ({ name: a.name, kWh: applianceEnergyKWh(a) }))
      .filter((x: BreakdownItem) => x.kWh > 0.0001)
      .sort((a: BreakdownItem, b: BreakdownItem) => b.kWh - a.kWh)
      .slice(0, 6);
    return items;
  }, [appliances]);

  const chartPoints = useMemo<ChartPoint[]>(() => {
    if (mode === 'hourly') {
      return normalizeHourlyUsage(hourlyUsage).map((point) => ({
        label: `${point.hour}:00`,
        value: point.kWh,
      }));
    }
    if (mode === 'weekly') {
      return dailyHistory.slice(-7).map((point) => ({
        label: point.dateISO.slice(5),
        value: point.kWh,
      }));
    }
    if (mode === 'monthly') {
      return dailyHistory.slice(-30).map((point) => ({
        label: point.dateISO.slice(5),
        value: point.kWh,
      }));
    }
    return dailyHistory.slice(-14).map((point) => ({
      label: point.dateISO.slice(5),
      value: point.kWh,
    }));
  }, [dailyHistory, hourlyUsage, mode]);

  const exportReport = async () => {
    const report = generateMonthlyReport({
      appliances,
      history: dailyHistory,
      bill,
      challengePoints: rewards.points,
    });
    try {
      await Share.share({ title: 'PowerPulse Monthly Report', message: report });
    } catch {
      Alert.alert('Report ready', report);
    }
  };

  const budgetProgress = budget.monthlyLimitEur > 0 ? bill.projectedCostEur / budget.monthlyLimitEur : 0;

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>Insights</Text>
            <Text style={styles.subtitle}>Analytics, recommendations, and reports.</Text>
          </View>
          <Pressable onPress={exportReport} style={({ pressed }) => [styles.iconBtn, pressed && { opacity: 0.75 }]}>
            <Ionicons name="download-outline" size={20} color="#EAF0FF" />
          </Pressable>
        </View>

        <View style={styles.segment}>
          {(['hourly', 'daily', 'weekly', 'monthly'] as ChartMode[]).map((item) => (
            <Pressable key={item} onPress={() => setMode(item)} style={[styles.segmentBtn, mode === item && styles.segmentBtnActive]}>
              <Text style={[styles.segmentText, mode === item && styles.segmentTextActive]}>{item}</Text>
            </Pressable>
          ))}
        </View>

        <Card>
          {chartPoints.length ? (
            <EnergyChart title={`${mode[0].toUpperCase()}${mode.slice(1)} usage`} points={chartPoints} type={mode === 'hourly' ? 'bar' : 'line'} />
          ) : (
            <EmptyState title="No history yet" body="Use the app for a few minutes and charts will appear here." icon="bar-chart-outline" />
          )}
        </Card>

        <View style={styles.statsGrid}>
          <Card style={styles.statCard}>
            <Text style={styles.statLabel}>Today</Text>
            <Text style={styles.statValue}>{todayKWh.toFixed(2)} kWh</Text>
            <Text style={styles.note}>{formatEur(estTodayCost)}</Text>
          </Card>
          <Card style={styles.statCard}>
            <Text style={styles.statLabel}>Week</Text>
            <Text style={styles.statValue}>{weekly.kWh.toFixed(1)} kWh</Text>
            <Text style={styles.note}>{formatEur(weekly.costEur)}</Text>
          </Card>
        </View>

        <Card style={{ gap: 12 }}>
          <View style={styles.infoRow}>
            <Text style={styles.sectionTitle}>Budget forecast</Text>
            <Text style={styles.strong}>{formatEur(bill.projectedCostEur)}</Text>
          </View>
          <ProgressBar value={budgetProgress} color={budgetProgress > 1 ? '#FF4D6D' : budgetProgress > 0.8 ? '#FFD166' : '#16BD66'} />
          <View style={styles.infoRow}>
            <Text style={styles.note}>Previous month</Text>
            <Text style={styles.strong}>{previousMonthCostEur ? formatEur(previousMonthCostEur) : 'No data'}</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.note}>Projected change</Text>
            <Text style={[styles.strong, bill.previousMonthDeltaPercent > 0 ? { color: '#FFD166' } : { color: '#16BD66' }]}>
              {previousMonthCostEur ? formatDelta(bill.previousMonthDeltaPercent) : 'Needs history'}
            </Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.note}>Savings at 10% reduction</Text>
            <Text style={styles.strong}>{formatEur(bill.savingsAtTenPercentReductionEur)}</Text>
          </View>
        </Card>

        <Card style={{ gap: 12 }}>
          <Text style={styles.sectionTitle}>AI energy insights</Text>
          {insights.map((insight) => (
            <InsightRow key={insight.id} title={insight.title} body={insight.body} severity={insight.severity} />
          ))}
        </Card>

        <Card style={{ gap: 12 }}>
          <Text style={styles.sectionTitle}>Appliance health</Text>
          {healthAlerts.length ? (
            healthAlerts.map((alert) => (
              <InsightRow key={alert.id} title={alert.applianceName} body={alert.message} severity={alert.severity} />
            ))
          ) : (
            <EmptyState title="No abnormal usage" body="PowerPulse will flag long runtimes, high wattage, and sudden spikes." icon="shield-checkmark-outline" />
          )}
        </Card>

        <Card style={{ gap: 14 }}>
          <Text style={styles.sectionTitle}>Appliance breakdown</Text>
          {breakdown.length ? (
            <View style={{ gap: 9 }}>
              {breakdown.map((b) => (
                <View key={b.name} style={styles.breakdownRow}>
                  <Text style={styles.legend} numberOfLines={1}>{b.name}</Text>
                  <Text style={styles.strong}>{b.kWh.toFixed(2)} kWh</Text>
                </View>
              ))}
            </View>
          ) : (
            <EmptyState title="No appliance usage" body="Turn appliances on to generate a breakdown." icon="flash-outline" />
          )}
          <View style={styles.divider} />
          <View style={styles.infoRow}>
            <Text style={styles.note}>Most consuming</Text>
            <Text style={styles.strong}>{most?.name ?? 'None yet'}</Text>
          </View>
        </Card>

        <View style={styles.statsGrid}>
          <Card style={styles.statCard}>
            <Text style={styles.statLabel}>Monthly CO2</Text>
            <Text style={styles.statValue}>{carbon.monthKg.toFixed(1)} kg</Text>
            <Text style={styles.note}>{carbon.treesToOffset} trees to offset</Text>
          </Card>
          <Card style={styles.statCard}>
            <Text style={styles.statLabel}>Household avg</Text>
            <Text style={styles.statValue}>{formatDelta(comparison.dailyDeltaPercent)}</Text>
            <Text style={styles.note}>daily comparison</Text>
          </Card>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#0B1220' },
  scrollContent: { padding: 16, gap: 12, paddingBottom: 32 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  title: { color: '#EAF0FF', fontSize: 24, fontWeight: '900' },
  subtitle: { color: '#5A7099', fontSize: 13, fontWeight: '600', marginTop: 2 },
  iconBtn: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: '#16233A',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#22304A',
  },
  segment: { flexDirection: 'row', backgroundColor: '#0F1A30', borderRadius: 12, padding: 4, borderColor: '#22304A', borderWidth: 1 },
  segmentBtn: { flex: 1, paddingVertical: 9, alignItems: 'center', borderRadius: 9 },
  segmentBtnActive: { backgroundColor: '#4DA3FF' },
  segmentText: { color: '#7F92B8', fontWeight: '900', fontSize: 11, textTransform: 'capitalize' },
  segmentTextActive: { color: '#0B1220' },
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  statCard: { flexGrow: 1, flexBasis: 140, minWidth: 0, gap: 4 },
  statLabel: { color: '#5A7099', fontSize: 11, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.8 },
  statValue: { color: '#EAF0FF', fontSize: 16, fontWeight: '900' },
  sectionTitle: { color: '#EAF0FF', fontWeight: '900', fontSize: 16 },
  note: { color: '#5A7099', fontWeight: '600', fontSize: 13 },
  strong: { color: '#EAF0FF', fontWeight: '900', fontSize: 14 },
  legend: { color: '#9DB0D8', fontWeight: '700', flex: 1, minWidth: 0, fontSize: 14 },
  breakdownRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  infoRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  divider: { height: 1, backgroundColor: '#22304A', marginVertical: 4 },
});

import React, { useEffect, useMemo } from 'react';
import { View, Text, StyleSheet, FlatList, Image } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { useAppStore } from '../store/useAppStore';
import { Card } from '../components/Card';
import { ProgressBar } from '../components/ProgressBar';
import { InsightRow } from '../components/InsightRow';
import { aggregateMonthly, compareHousehold, estimateCarbon, predictMonthlyBill } from '../services/analytics';
import { bestTimeSuggestion, getTariffPeriod } from '../utils/tariffs';

function formatEur(v: number) {
  return `EUR ${v.toFixed(2)}`;
}

export function HomeScreen() {
  const appliances = useAppStore((s) => s.appliances);
  const tickMinute = useAppStore((s) => s.tickMinute);
  const recordTodaySnapshot = useAppStore((s) => s.recordTodaySnapshot);
  const refreshNotifications = useAppStore((s) => s.refreshNotifications);
  const totalLoad = useAppStore((s) => s.getTotalLoadW());
  const todayKWh = useAppStore((s) => s.getTodayKWh());
  const costEur = useAppStore((s) => s.getEstimatedCostEurToday());
  const dailyHistory = useAppStore((s) => s.dailyHistory);
  const budget = useAppStore((s) => s.budget);
  const previousMonthCostEur = useAppStore((s) => s.previousMonthCostEur);
  const insights = useAppStore((s) => s.getEnergyInsights());
  const tariff = useMemo(() => getTariffPeriod(), []);

  const active = useMemo(
    () => appliances.filter((a) => a.isOn).sort((a, b) => b.wattage - a.wattage),
    [appliances]
  );
  const isHighLoad = totalLoad >= 1500;
  const monthly = useMemo(() => aggregateMonthly(dailyHistory), [dailyHistory]);
  const bill = useMemo(
    () =>
      predictMonthlyBill({
        history: dailyHistory,
        todayKWh,
        todayCostEur: costEur,
        monthToDateKWh: monthly.kWh,
        previousMonth: { monthISO: 'previous', totalKWh: 0, totalCostEur: previousMonthCostEur },
      }),
    [costEur, dailyHistory, monthly.kWh, previousMonthCostEur, todayKWh]
  );
  const carbon = useMemo(() => estimateCarbon(todayKWh, Math.max(monthly.kWh, todayKWh)), [monthly.kWh, todayKWh]);
  const comparison = useMemo(() => compareHousehold(dailyHistory, todayKWh), [dailyHistory, todayKWh]);
  const budgetUsed = budget.monthlyLimitEur > 0 ? bill.projectedCostEur / budget.monthlyLimitEur : 0;

  useEffect(() => {
    recordTodaySnapshot();
    refreshNotifications();
    const id = setInterval(() => tickMinute(), 60 * 1000);
    return () => clearInterval(id);
  }, [recordTodaySnapshot, refreshNotifications, tickMinute]);

  const ListHeader = (
    <View style={styles.headerContent}>
      <View style={styles.header}>
        <View style={styles.brandRow}>
          <Image source={require('../../assets/brand/powerpulse-logo.png')} style={styles.brandMark} accessibilityLabel="PowerPulse logo" />
          <Text style={styles.title}>PowerPulse</Text>
        </View>
        <Text style={styles.subtitle}>Live household energy intelligence</Text>
      </View>

      <Card style={styles.heroCard}>
        <Text style={styles.heroLabel}>Current Load</Text>
        <Text style={[styles.heroValue, isHighLoad && styles.heroValueHigh]}>
          {totalLoad.toFixed(0)} <Text style={styles.heroUnit}>W</Text>
        </Text>
        <View style={[styles.statusBadge, isHighLoad ? styles.badgeHigh : styles.badgeLow]}>
          <Ionicons
            name={isHighLoad ? 'warning' : 'checkmark-circle'}
            size={13}
            color={isHighLoad ? '#FF4D6D' : '#16BD66'}
          />
          <Text style={[styles.badgeText, isHighLoad ? styles.badgeTextHigh : styles.badgeTextLow]}>
            {isHighLoad ? 'High usage' : 'Low usage'}
          </Text>
        </View>
      </Card>

      <View style={styles.statsGrid}>
        <Card style={styles.statCard}>
          <Text style={styles.statLabel}>Today</Text>
          <Text style={styles.statValue}>{todayKWh.toFixed(2)}</Text>
          <Text style={styles.statUnit}>kWh</Text>
        </Card>
        <Card style={styles.statCard}>
          <Text style={styles.statLabel}>Est. Cost</Text>
          <Text style={styles.statValue}>{formatEur(costEur)}</Text>
          <Text style={styles.statUnit}>today</Text>
        </Card>
        <Card style={styles.statCard}>
          <Text style={styles.statLabel}>Tariff</Text>
          <Text style={styles.statValue}>{tariff === 'day' ? 'DAY' : 'NIGHT'}</Text>
          <Text style={styles.statUnit}>{tariff === 'day' ? '07/08-22/23h' : '22/23-07/08h'}</Text>
        </Card>
      </View>

      <Text style={styles.suggestion}>{bestTimeSuggestion()}</Text>

      <Card style={styles.billCard}>
        <View style={styles.billHeader}>
          <View style={{ flex: 1 }}>
            <Text style={styles.sectionTitle}>Monthly bill prediction</Text>
            <Text style={styles.billSub}>Energy cost estimate; excludes VAT and fixed charges</Text>
          </View>
          <Text style={styles.billValue}>{formatEur(bill.projectedCostEur)}</Text>
        </View>
        <ProgressBar value={budgetUsed} color={budgetUsed > 1 ? '#FF4D6D' : budgetUsed > 0.8 ? '#FFD166' : '#16BD66'} />
        <View style={styles.billMetaRow}>
          <Text style={styles.billMeta}>Budget {formatEur(budget.monthlyLimitEur)}</Text>
          <Text style={[styles.billMeta, budgetUsed > 1 ? { color: '#FF4D6D' } : null]}>
            {budgetUsed > 1 ? 'Overspending predicted' : `${formatEur(Math.max(0, budget.monthlyLimitEur - bill.projectedCostEur))} left`}
          </Text>
        </View>
      </Card>

      <View style={styles.statsGrid}>
        <Card style={styles.statCard}>
          <Text style={styles.statLabel}>CO2 today</Text>
          <Text style={styles.statValue}>{carbon.todayKg.toFixed(1)}kg</Text>
          <Text style={styles.statUnit}>estimated</Text>
        </Card>
        <Card style={styles.statCard}>
          <Text style={styles.statLabel}>Vs average</Text>
          <Text style={[styles.statValue, comparison.dailyDeltaPercent > 0 ? { color: '#FFD166' } : { color: '#16BD66' }]}>
            {Math.abs(comparison.dailyDeltaPercent).toFixed(0)}%
          </Text>
          <Text style={styles.statUnit}>{comparison.dailyDeltaPercent > 0 ? 'above' : 'below'}</Text>
        </Card>
      </View>

      <Card style={{ gap: 12 }}>
        <Text style={styles.sectionTitle}>Smart insight</Text>
        {insights.slice(0, 2).map((insight) => (
          <InsightRow key={insight.id} title={insight.title} body={insight.body} severity={insight.severity} />
        ))}
      </Card>

      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Active appliances</Text>
        <Text style={styles.sectionMeta}>{active.length} ON</Text>
      </View>
    </View>
  );

  return (
    <FlatList
      style={styles.screen}
      data={active}
      keyExtractor={(item) => item.id}
      contentContainerStyle={styles.listContent}
      ListHeaderComponent={ListHeader}
      renderItem={({ item }) => (
        <Card style={styles.itemCard}>
          <View style={styles.itemRow}>
            <View style={styles.itemText}>
              <Text style={styles.itemName} numberOfLines={1}>{item.name}</Text>
              <Text style={styles.itemSub}>{item.wattage} W</Text>
            </View>
            <View style={styles.tag}>
              <Ionicons name="power" size={13} color="#16BD66" />
              <Text style={styles.tagText}>ON</Text>
            </View>
          </View>
        </Card>
      )}
      ListEmptyComponent={<Text style={styles.emptyText}>No active appliances. Turn something on in Appliances.</Text>}
    />
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#0B1220' },
  headerContent: { padding: 16, gap: 12 },
  listContent: { paddingHorizontal: 16, paddingBottom: 28, gap: 8 },
  itemCard: {},
  header: { gap: 2 },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  brandMark: { width: 30, height: 30, borderRadius: 15 },
  title: { color: '#EAF0FF', fontSize: 24, fontWeight: '900' },
  subtitle: { color: '#5A7099', fontSize: 13, fontWeight: '600' },
  heroCard: { alignItems: 'center', paddingVertical: 28, gap: 10 },
  heroLabel: { color: '#5A7099', fontSize: 13, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 1 },
  heroValue: { color: '#16BD66', fontSize: 46, fontWeight: '900', lineHeight: 52 },
  heroValueHigh: { color: '#FF4D6D' },
  heroUnit: { fontSize: 24, fontWeight: '600' },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
  },
  badgeLow: { backgroundColor: 'rgba(22,189,102,0.1)', borderColor: 'rgba(22,189,102,0.4)' },
  badgeHigh: { backgroundColor: 'rgba(255,77,109,0.1)', borderColor: 'rgba(255,77,109,0.4)' },
  badgeText: { fontSize: 12, fontWeight: '700' },
  badgeTextLow: { color: '#16BD66' },
  badgeTextHigh: { color: '#FF4D6D' },
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  statCard: { flexGrow: 1, flexBasis: '30%', minWidth: 96, alignItems: 'center', paddingVertical: 14, gap: 2 },
  statLabel: { color: '#5A7099', fontSize: 10, fontWeight: '700', textTransform: 'uppercase' },
  statValue: { color: '#EAF0FF', fontSize: 16, fontWeight: '900', textAlign: 'center' },
  statUnit: { color: '#5A7099', fontSize: 11, fontWeight: '600' },
  suggestion: { color: '#5A7099', fontSize: 13, fontWeight: '600', textAlign: 'center' },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sectionTitle: { color: '#EAF0FF', fontSize: 15, fontWeight: '900' },
  sectionMeta: { color: '#5A7099', fontSize: 13, fontWeight: '700' },
  billCard: { gap: 12 },
  billHeader: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 },
  billSub: { color: '#7F92B8', fontWeight: '600', marginTop: 3, fontSize: 12 },
  billValue: { color: '#EAF0FF', fontSize: 20, fontWeight: '900' },
  billMetaRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 8 },
  billMeta: { color: '#7F92B8', fontWeight: '700', fontSize: 12 },
  itemRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  itemText: { flex: 1, minWidth: 0 },
  itemName: { color: '#EAF0FF', fontWeight: '700', fontSize: 14 },
  itemSub: { color: '#5A7099', fontSize: 13, marginTop: 2 },
  tag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: 'rgba(22,189,102,0.12)',
    borderColor: 'rgba(22,189,102,0.45)',
    borderWidth: 1,
  },
  tagText: { color: '#16BD66', fontWeight: '800', fontSize: 11 },
  emptyText: { color: '#5A7099', fontWeight: '600', textAlign: 'center', paddingVertical: 12 },
});

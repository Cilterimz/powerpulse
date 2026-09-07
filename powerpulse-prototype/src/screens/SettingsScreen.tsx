import React, { useState } from 'react';
import { View, Text, StyleSheet, Switch, Pressable, Alert, ScrollView, TextInput } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';

import { Card } from '../components/Card';
import { ProgressBar } from '../components/ProgressBar';
import { useAppStore } from '../store/useAppStore';
import { TARIFFS } from '../utils/tariffs';
import type { RootStackParamList } from '../navigation/types';
import { aggregateMonthly, predictMonthlyBill } from '../services/analytics';

function formatEur(v: number) {
  return `EUR ${v.toFixed(2)}`;
}

export function SettingsScreen() {
  const user = useAppStore((s) => s.user);
  const logout = useAppStore((s) => s.logout);
  const notificationsEnabled = useAppStore((s) => s.notificationsEnabled);
  const setNotificationsEnabled = useAppStore((s) => s.setNotificationsEnabled);
  const notifications = useAppStore((s) => s.notifications);
  const markNotificationRead = useAppStore((s) => s.markNotificationRead);
  const budget = useAppStore((s) => s.budget);
  const setMonthlyBudget = useAppStore((s) => s.setMonthlyBudget);
  const dailyHistory = useAppStore((s) => s.dailyHistory);
  const todayKWh = useAppStore((s) => s.getTodayKWh());
  const todayCost = useAppStore((s) => s.getEstimatedCostEurToday());
  const previousMonthCostEur = useAppStore((s) => s.previousMonthCostEur);
  const resetAll = useAppStore((s) => s.resetAll);
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();

  const [budgetInput, setBudgetInput] = useState(String(budget.monthlyLimitEur));
  const monthly = aggregateMonthly(dailyHistory);
  const bill = predictMonthlyBill({
    history: dailyHistory,
    todayKWh,
    todayCostEur: todayCost,
    monthToDateKWh: monthly.kWh,
    previousMonth: { monthISO: 'previous', totalKWh: 0, totalCostEur: previousMonthCostEur },
  });
  const budgetProgress = budget.monthlyLimitEur > 0 ? bill.projectedCostEur / budget.monthlyLimitEur : 0;

  const saveBudget = () => {
    const next = Number(budgetInput);
    if (!Number.isFinite(next) || next < 0) {
      Alert.alert('Invalid budget', 'Enter a valid monthly budget.');
      return;
    }
    setMonthlyBudget(next);
  };

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Text style={styles.title}>Settings</Text>
          <Text style={styles.subtitle}>Account, budget, notifications, and tariffs.</Text>
        </View>

        <Card style={styles.profileCard}>
          <View style={styles.profileIcon}>
            <Ionicons name="person" size={24} color="#4DA3FF" />
          </View>
          <View style={styles.profileText}>
            {user ? (
              <>
                <Text style={styles.profileName} numberOfLines={1}>{user.name}</Text>
                <Text style={styles.profileEmail} numberOfLines={1}>{user.email}</Text>
                <Pressable onPress={logout} style={({ pressed }) => [styles.logoutBtn, pressed && { opacity: 0.7 }]}>
                  <Text style={styles.logoutText}>Log Out</Text>
                </Pressable>
              </>
            ) : (
              <>
                <Text style={styles.profileName}>Guest User</Text>
                <Text style={styles.profileEmail}>Sign in to save your data</Text>
                <Pressable onPress={() => navigation.navigate('Login')} style={({ pressed }) => [styles.loginBtn, pressed && { opacity: 0.8 }]}>
                  <Text style={styles.loginBtnText}>Log In / Register</Text>
                </Pressable>
              </>
            )}
          </View>
        </Card>

        <Card style={{ gap: 12 }}>
          <View style={styles.infoRow}>
            <Text style={styles.sectionTitle}>Monthly budget</Text>
            <Text style={styles.strong}>{formatEur(bill.projectedCostEur)}</Text>
          </View>
          <ProgressBar value={budgetProgress} color={budgetProgress > 1 ? '#FF4D6D' : budgetProgress > 0.8 ? '#FFD166' : '#16BD66'} />
          <View style={styles.budgetRow}>
            <TextInput
              value={budgetInput}
              onChangeText={setBudgetInput}
              keyboardType="numeric"
              style={styles.input}
              placeholder="75"
              placeholderTextColor="#6E83AD"
            />
            <Pressable onPress={saveBudget} style={({ pressed }) => [styles.saveBtn, pressed && { opacity: 0.8 }]}>
              <Text style={styles.saveBtnText}>Save</Text>
            </Pressable>
          </View>
          <Text style={styles.note}>
            Remaining budget: {formatEur(Math.max(0, budget.monthlyLimitEur - bill.projectedCostEur))}
          </Text>
        </Card>

        <Card style={styles.rowCard}>
          <View style={{ flex: 1 }}>
            <Text style={styles.sectionTitle}>Smart notifications</Text>
            <Text style={styles.note}>Tariff changes, budget risk, reports, and challenges.</Text>
          </View>
          <Switch
            value={Boolean(notificationsEnabled)}
            onValueChange={setNotificationsEnabled}
            trackColor={{ false: '#22304A', true: 'rgba(77,163,255,0.35)' }}
            thumbColor={notificationsEnabled ? '#4DA3FF' : '#9DB0D8'}
          />
        </Card>

        <Card style={{ gap: 12 }}>
          <Text style={styles.sectionTitle}>Notification inbox</Text>
          {notifications.slice(0, 5).length ? (
            notifications.slice(0, 5).map((item) => (
              <Pressable key={item.id} onPress={() => markNotificationRead(item.id)} style={styles.notificationRow}>
                <Ionicons name={item.read ? 'mail-open-outline' : 'mail-unread-outline'} size={18} color={item.read ? '#5A7099' : '#4DA3FF'} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.notificationTitle}>{item.title}</Text>
                  <Text style={styles.note}>{item.body}</Text>
                </View>
              </Pressable>
            ))
          ) : (
            <Text style={styles.note}>No notifications yet. PowerPulse will add alerts as your usage changes.</Text>
          )}
        </Card>

        <Card style={{ gap: 14 }}>
          <Text style={styles.sectionTitle}>Kosovo tariffs</Text>
          <View style={styles.tariffRow}>
            <Text style={styles.note}>Day <Text style={styles.time}>(summer 08:00-23:00, winter 07:00-22:00)</Text></Text>
            <Text style={styles.strong}>EUR {TARIFFS.highFirstBlockEurPerKWh} / kWh</Text>
          </View>
          <View style={styles.tariffRow}>
            <Text style={styles.note}>Night <Text style={styles.time}>(summer 23:00-08:00, winter 22:00-07:00)</Text></Text>
            <Text style={styles.strong}>EUR {TARIFFS.lowFirstBlockEurPerKWh} / kWh</Text>
          </View>
          <Text style={styles.smallNote}>Tariffs include progressive block pricing for 0-800+ kWh.</Text>
        </Card>

        <Card style={{ gap: 14 }}>
          <Text style={[styles.sectionTitle, { color: '#FF4D6D' }]}>Danger Zone</Text>
          <Pressable
            onPress={() =>
              Alert.alert('Reset all data?', 'This clears appliances, rewards, analytics, and challenges.', [
                { text: 'Cancel', style: 'cancel' },
                { text: 'Reset', style: 'destructive', onPress: () => resetAll() },
              ])
            }
            style={({ pressed }) => [styles.resetBtn, pressed && { opacity: 0.86 }]}
          >
            <Ionicons name="refresh-outline" size={18} color="#FF4D6D" />
            <Text style={styles.resetText}>Reset All App Data</Text>
          </Pressable>
        </Card>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#0B1220' },
  scrollContent: { padding: 16, gap: 12, paddingBottom: 32 },
  header: { gap: 2 },
  title: { color: '#EAF0FF', fontSize: 24, fontWeight: '900' },
  subtitle: { color: '#5A7099', fontSize: 13, fontWeight: '600' },
  profileCard: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14 },
  profileText: { flex: 1, minWidth: 0 },
  profileIcon: { width: 56, height: 56, borderRadius: 28, backgroundColor: 'rgba(77, 163, 255, 0.1)', alignItems: 'center', justifyContent: 'center' },
  profileName: { color: '#EAF0FF', fontSize: 18, fontWeight: '900' },
  profileEmail: { color: '#5A7099', fontSize: 13, marginTop: 2, fontWeight: '600' },
  loginBtn: { backgroundColor: '#4DA3FF', borderRadius: 8, paddingVertical: 8, paddingHorizontal: 16, alignSelf: 'flex-start', marginTop: 12 },
  loginBtnText: { color: '#0B1220', fontWeight: '900', fontSize: 13 },
  logoutBtn: { marginTop: 12, alignSelf: 'flex-start' },
  logoutText: { color: '#FF4D6D', fontWeight: '700', fontSize: 14 },
  sectionTitle: { color: '#EAF0FF', fontWeight: '900', fontSize: 16 },
  note: { color: '#9DB0D8', fontWeight: '600', fontSize: 13, lineHeight: 18 },
  time: { color: '#5A7099', fontSize: 12 },
  strong: { color: '#EAF0FF', fontWeight: '900', fontSize: 14 },
  smallNote: { color: '#5A7099', fontSize: 11, fontWeight: '600', marginTop: 4 },
  tariffRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  rowCard: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, paddingVertical: 16 },
  infoRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  budgetRow: { flexDirection: 'row', gap: 10 },
  input: { flex: 1, backgroundColor: '#0B1220', borderColor: '#22304A', borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 12, color: '#EAF0FF', fontWeight: '800' },
  saveBtn: { backgroundColor: '#4DA3FF', borderRadius: 12, paddingHorizontal: 18, alignItems: 'center', justifyContent: 'center' },
  saveBtnText: { color: '#0B1220', fontWeight: '900' },
  notificationRow: { flexDirection: 'row', gap: 12, alignItems: 'flex-start', paddingVertical: 3 },
  notificationTitle: { color: '#EAF0FF', fontWeight: '900', fontSize: 14 },
  resetBtn: { alignSelf: 'stretch', flexDirection: 'row', gap: 8, justifyContent: 'center', alignItems: 'center', borderRadius: 12, paddingHorizontal: 12, paddingVertical: 14, borderWidth: 1, borderColor: 'rgba(255,77,109,0.3)', backgroundColor: 'rgba(255,77,109,0.05)' },
  resetText: { color: '#FF4D6D', fontWeight: '900', fontSize: 15 },
});

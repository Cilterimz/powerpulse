import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { EnergyInsightSeverity } from '../models/analytics';

const COLORS: Record<EnergyInsightSeverity, string> = {
  info: '#4DA3FF',
  success: '#16BD66',
  warning: '#FFD166',
  critical: '#FF4D6D',
};

export function InsightRow(props: {
  title: string;
  body: string;
  severity: EnergyInsightSeverity;
}) {
  const color = COLORS[props.severity];
  return (
    <View style={styles.row}>
      <View style={[styles.icon, { backgroundColor: `${color}22` }]}>
        <Ionicons
          name={props.severity === 'success' ? 'leaf' : props.severity === 'critical' ? 'warning' : 'bulb'}
          size={16}
          color={color}
        />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.title}>{props.title}</Text>
        <Text style={styles.body}>{props.body}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  icon: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  title: { color: '#EAF0FF', fontWeight: '900', fontSize: 14 },
  body: { color: '#7F92B8', fontWeight: '600', fontSize: 13, lineHeight: 18, marginTop: 2 },
});

import React from 'react';
import { DimensionValue, StyleSheet, View } from 'react-native';

export function ProgressBar(props: { value: number; color?: string; height?: number }) {
  const width = `${Math.max(0, Math.min(1, props.value)) * 100}%` as DimensionValue;
  return (
    <View style={[styles.track, { height: props.height ?? 10 }]}>
      <View style={[styles.fill, { width, backgroundColor: props.color ?? '#4DA3FF' }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    backgroundColor: '#22304A',
    borderRadius: 999,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: 999,
  },
});

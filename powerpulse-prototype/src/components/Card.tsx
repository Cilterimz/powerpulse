import React from 'react';
import { View, StyleSheet, StyleProp, ViewStyle } from 'react-native';

export function Card(props: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, props.style]}>{props.children}</View>;
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#0F1A30',
    borderColor: '#22304A',
    borderWidth: 1,
    borderRadius: 12,
    padding: 14,
    maxWidth: '100%',
    shadowColor: '#000',
    shadowOpacity: 0.16,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 8 },
    elevation: 2,
  },
});

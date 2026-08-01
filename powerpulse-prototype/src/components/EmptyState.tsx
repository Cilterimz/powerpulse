import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

export function EmptyState(props: {
  icon?: keyof typeof Ionicons.glyphMap;
  title: string;
  body: string;
}) {
  return (
    <View style={styles.wrap}>
      <Ionicons name={props.icon ?? 'sparkles-outline'} size={24} color="#4DA3FF" />
      <Text style={styles.title}>{props.title}</Text>
      <Text style={styles.body}>{props.body}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    gap: 8,
    paddingVertical: 22,
    paddingHorizontal: 16,
  },
  title: { color: '#EAF0FF', fontSize: 15, fontWeight: '900', textAlign: 'center' },
  body: { color: '#7F92B8', fontSize: 13, fontWeight: '600', textAlign: 'center', lineHeight: 18 },
});

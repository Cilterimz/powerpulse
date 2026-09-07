import React, { useMemo } from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Svg, { Circle, Line, Path, Rect, Text as SvgText } from 'react-native-svg';

export type ChartPoint = {
  label: string;
  value: number;
};

function buildPath(points: ChartPoint[], width: number, height: number, padding: number) {
  const max = Math.max(...points.map((point) => point.value), 0.01);
  const step = points.length > 1 ? (width - padding * 2) / (points.length - 1) : 0;
  return points
    .map((point, index) => {
      const x = padding + index * step;
      const y = height - padding - (point.value / max) * (height - padding * 2);
      return `${index === 0 ? 'M' : 'L'} ${x} ${y}`;
    })
    .join(' ');
}

export function EnergyChart(props: {
  title: string;
  points: ChartPoint[];
  type?: 'line' | 'bar';
  accent?: string;
}) {
  const { width: windowWidth } = useWindowDimensions();
  const width = Math.max(248, Math.min(340, windowWidth - 72));
  const height = 150;
  const padding = 22;
  const points = props.points.length ? props.points : [{ label: '0', value: 0 }];
  const max = Math.max(...points.map((point) => point.value), 0.01);
  const path = useMemo(() => buildPath(points, width, height, padding), [points]);

  return (
    <View style={styles.wrap}>
      <View style={styles.header}>
        <Text style={styles.title} numberOfLines={1}>{props.title}</Text>
        <Text style={styles.meta} numberOfLines={1}>Avg {(points.reduce((sum, p) => sum + p.value, 0) / points.length).toFixed(2)} kWh</Text>
      </View>
      <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} style={styles.svg}>
        {[0, 1, 2].map((line) => {
          const y = padding + line * ((height - padding * 2) / 2);
          return <Line key={line} x1={padding} x2={width - padding} y1={y} y2={y} stroke="#22304A" strokeWidth="1" />;
        })}
        {props.type === 'bar'
          ? points.map((point, index) => {
              const barWidth = Math.max(5, (width - padding * 2) / points.length - 7);
              const x = padding + index * ((width - padding * 2) / points.length) + 3;
              const barHeight = (point.value / max) * (height - padding * 2);
              return (
                <Rect
                  key={`${point.label}-${index}`}
                  x={x}
                  y={height - padding - barHeight}
                  width={barWidth}
                  height={barHeight}
                  rx={5}
                  fill={props.accent ?? '#4DA3FF'}
                  opacity={0.88}
                />
              );
            })
          : (
            <>
              <Path d={path} fill="none" stroke={props.accent ?? '#4DA3FF'} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
              {points.map((point, index) => {
                const step = points.length > 1 ? (width - padding * 2) / (points.length - 1) : 0;
                const x = padding + index * step;
                const y = height - padding - (point.value / max) * (height - padding * 2);
                return <Circle key={`${point.label}-${index}`} cx={x} cy={y} r="3.5" fill={props.accent ?? '#4DA3FF'} />;
              })}
            </>
          )}
        <SvgText x={padding} y={height - 4} fill="#5A7099" fontSize="10">{points[0]?.label}</SvgText>
        <SvgText x={width - padding - 34} y={height - 4} fill="#5A7099" fontSize="10">{points[points.length - 1]?.label}</SvgText>
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 10, alignItems: 'stretch', maxWidth: '100%' },
  svg: { maxWidth: '100%', alignSelf: 'center' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
  title: { color: '#EAF0FF', fontWeight: '900', fontSize: 15, flex: 1 },
  meta: { color: '#7F92B8', fontWeight: '700', fontSize: 12, flexShrink: 0 },
});

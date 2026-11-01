// Charts for the Analytics tab: tick bars, the spending gauge, the month strip
// and the yearly trend. Drawn with Views (and one SVG arc) so they follow the
// theme and stay accessible.
import { useEffect, useRef, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  type ScrollViewInstance,
  type TextStyle,
} from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { ThemedText } from '@/components/themed-text';
import { Fonts, MinTouch, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { Period } from '@/lib/insights';

export const monthShort = Array.from({ length: 12 }, (_, m) =>
  new Date(2026, m, 1).toLocaleDateString('en-IN', { month: 'short' }),
);
export const monthLong = Array.from({ length: 12 }, (_, m) =>
  new Date(2026, m, 1).toLocaleDateString('en-IN', { month: 'long' }),
);

export const periodLabel = ({ year, month }: Period) =>
  month === null ? `${year}` : `${monthLong[month]} ${year}`;

/** "₹1,245.50" → ["₹1,245", ".50"], so the paise can be drawn smaller. */
function splitDecimals(text: string): [string, string] {
  const match = /^(.*\d)([.,]\d{1,2})(\D*)$/.exec(text);
  return match ? [match[1], match[2] + match[3]] : [text, ''];
}

/** An amount with dimmed decimals, as in a statement. */
export function Amount({
  text,
  style,
  decimalsStyle,
}: {
  text: string;
  style: TextStyle;
  decimalsStyle?: TextStyle;
}) {
  const theme = useTheme();
  const [whole, decimals] = splitDecimals(text);
  return (
    <ThemedText style={[styles.tabular, style]} accessibilityLabel={text}>
      {whole}
      {decimals ? (
        <ThemedText style={[styles.tabular, style, { color: theme.textSecondary }, decimalsStyle]}>
          {decimals}
        </ThemedText>
      ) : null}
    </ThemedText>
  );
}

/**
 * Splits `count` ticks between shares so they add up exactly (largest
 * remainder), giving every non-zero share at least one tick.
 */
export function allocateTicks(shares: number[], count: number): number[] {
  const total = shares.reduce((a, b) => a + b, 0);
  if (!total) return shares.map(() => 0);
  const exact = shares.map((s) => (s / total) * count);
  const ticks = exact.map((e, i) => (shares[i] > 0 ? Math.max(1, Math.floor(e)) : 0));
  let left = count - ticks.reduce((a, b) => a + b, 0);
  const order = exact.map((e, i) => [e - Math.floor(e), i] as const).sort((a, b) => b[0] - a[0]);
  for (const [, i] of order) {
    if (left <= 0) break;
    if (shares[i] > 0) {
      ticks[i] += 1;
      left -= 1;
    }
  }
  // Minimums can overshoot; take the excess back from the largest.
  while (left < 0) {
    const i = ticks.indexOf(Math.max(...ticks));
    ticks[i] -= 1;
    left += 1;
  }
  return ticks;
}

// One tick plus its gap; bars fit as many as their width allows.
const TICK_PITCH = 8;

/**
 * A row of slim rounded ticks, coloured by share and sized to its width.
 * Shares that add up to less than 1 leave the rest of the row as track.
 */
export function TickBar({
  segments,
  height,
  track,
}: {
  segments: { color: string; share: number }[];
  height: number;
  track: string;
}) {
  const [width, setWidth] = useState(0);
  const count = width ? Math.max(12, Math.min(80, Math.round(width / TICK_PITCH))) : 0;
  const filledShare = Math.min(
    1,
    segments.reduce((sum, seg) => sum + seg.share, 0),
  );
  const filled = filledShare > 0 ? Math.max(1, Math.round(filledShare * count)) : 0;
  const ticks = allocateTicks(
    segments.map((seg) => seg.share),
    filled,
  );

  const colors: string[] = [];
  segments.forEach((seg, i) => {
    for (let t = 0; t < ticks[i]; t++) colors.push(seg.color);
  });
  while (colors.length < count) colors.push(track);
  return (
    <View
      style={[styles.ticks, { height }]}
      accessible={false}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      {colors.slice(0, count).map((color, i) => (
        <View key={i} style={[styles.tick, { backgroundColor: color }]} />
      ))}
    </View>
  );
}

const GAUGE_MAX = 280;
const GAP = 6;

const point = (cx: number, cy: number, r: number, deg: number) => {
  const rad = (deg * Math.PI) / 180;
  return `${(cx + r * Math.cos(rad)).toFixed(2)} ${(cy - r * Math.sin(rad)).toFixed(2)}`;
};
const arc = (cx: number, cy: number, r: number, from: number, to: number) =>
  `M ${point(cx, cy, r, from)} A ${r} ${r} 0 0 1 ${point(cx, cy, r, to)}`;

/**
 * Half-ring split into one rounded segment per share, left to right. Fills
 * the width it's given, up to GAUGE_MAX, so it fits small phones.
 */
export function Gauge({
  segments,
  children,
}: {
  segments: { color: string; share: number }[];
  children?: React.ReactNode;
}) {
  const [available, setAvailable] = useState(0);
  return (
    <View style={styles.gaugeSlot} onLayout={(e) => setAvailable(e.nativeEvent.layout.width)}>
      {available ? (
        <GaugeArc size={Math.min(GAUGE_MAX, available)} segments={segments}>
          {children}
        </GaugeArc>
      ) : null}
    </View>
  );
}

function GaugeArc({
  size,
  segments,
  children,
}: {
  size: number;
  segments: { color: string; share: number }[];
  children?: React.ReactNode;
}) {
  const theme = useTheme();
  const STROKE = Math.round(size * 0.075);
  const r = (size - STROKE) / 2;
  const cx = size / 2;
  const cy = r + STROKE / 2;
  // Round caps reach STROKE/2 past each end of a path; leave room for them.
  const cap = ((STROKE / r) * 180) / Math.PI;
  const gap = ((GAP / r) * 180) / Math.PI;
  const shown = segments.filter((s) => s.share > 0);
  const usable = 180 - shown.length * cap - Math.max(0, shown.length - 1) * gap;

  const sweeps = shown.map((s) => Math.max(0.01, usable * s.share));
  const paths = shown.map((s, i) => {
    // Each segment starts where the previous one (plus caps and gap) ended.
    const start = 180 - cap / 2 - sweeps.slice(0, i).reduce((sum, w) => sum + w + cap + gap, 0);
    return { d: arc(cx, cy, r, start, start - sweeps[i]), color: s.color };
  });

  return (
    <View style={{ width: size, height: cy + STROKE / 2 }}>
      <Svg width={size} height={cy + STROKE / 2}>
        {paths.length ? (
          paths.map((p, i) => (
            <Path
              key={i}
              d={p.d}
              stroke={p.color}
              strokeWidth={STROKE}
              strokeLinecap="round"
              fill="none"
            />
          ))
        ) : (
          <Path
            d={arc(cx, cy, r, 180 - cap / 2, cap / 2)}
            stroke={theme.backgroundSelected}
            strokeWidth={STROKE}
            strokeLinecap="round"
            fill="none"
          />
        )}
      </Svg>
      <View style={styles.gaugeCenter}>{children}</View>
    </View>
  );
}

/** Horizontally scrolling month chips, plus the whole year. */
export function MonthStrip({
  period,
  months,
  onChange,
}: {
  period: Period;
  months: number[];
  onChange: (period: Period) => void;
}) {
  const theme = useTheme();
  const scroll = useRef<ScrollViewInstance>(null);
  const offsets = useRef(new Map<number | null, number>());

  // Keep the selected chip in view, e.g. after choosing from the menu.
  useEffect(() => {
    const x = offsets.current.get(period.month);
    if (x !== undefined) scroll.current?.scrollTo({ x: Math.max(0, x - 96), animated: true });
  }, [period.month, period.year]);

  const chips: { month: number | null; label: string }[] = [
    { month: null, label: 'Year' },
    ...months.map((m) => ({ month: m, label: monthShort[m] })),
  ];
  return (
    <ScrollView
      ref={scroll}
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.strip}>
      {chips.map(({ month, label }) => {
        const selected = month === period.month;
        return (
          <Pressable
            key={label}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            accessibilityLabel={
              month === null ? `All of ${period.year}` : `${monthLong[month]} ${period.year}`
            }
            onLayout={(e) => {
              offsets.current.set(month, e.nativeEvent.layout.x);
              // First layout: bring the selected month into view.
              if (selected)
                scroll.current?.scrollTo({ x: Math.max(0, e.nativeEvent.layout.x - 96) });
            }}
            onPress={() => onChange({ year: period.year, month })}
            style={[styles.chip, selected && { backgroundColor: theme.tint }]}>
            <ThemedText
              type="smallBold"
              style={{ color: selected ? '#FFFFFF' : theme.textSecondary }}>
              {label}
            </ThemedText>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

/** Twelve columns, one per month; tap one to open that month. */
export function TrendChart({
  totals,
  selected,
  available,
  onSelect,
  format,
}: {
  totals: number[];
  selected: number | null;
  available: number[];
  onSelect: (month: number) => void;
  format: (amount: number) => string;
}) {
  const theme = useTheme();
  const max = Math.max(...totals, 1);
  return (
    <View style={styles.trend}>
      {totals.map((total, m) => {
        const enabled = available.includes(m);
        const active = selected === m;
        return (
          <Pressable
            key={m}
            disabled={!enabled}
            accessibilityRole="button"
            accessibilityState={{ selected: active, disabled: !enabled }}
            accessibilityLabel={`${monthLong[m]}, ${format(total)}`}
            onPress={() => onSelect(m)}
            style={styles.trendColumn}>
            <View style={styles.trendTrack}>
              <View
                style={[
                  styles.trendBar,
                  {
                    height: `${Math.max(total ? 4 : 0, (total / max) * 100)}%`,
                    backgroundColor: theme.tint,
                    // The open month stands out; the others stay as context.
                    opacity: active || selected === null ? 1 : 0.35,
                  },
                ]}
              />
            </View>
            <ThemedText
              type="caption"
              style={{
                color: active ? theme.text : theme.textSecondary,
                opacity: enabled ? 1 : 0.4,
              }}>
              {monthShort[m].charAt(0)}
            </ThemedText>
          </Pressable>
        );
      })}
    </View>
  );
}

export const mono: TextStyle = { fontFamily: Fonts?.mono };

const styles = StyleSheet.create({
  tabular: { fontVariant: ['tabular-nums'] },
  ticks: { flexDirection: 'row', gap: 3 },
  tick: { flex: 1, borderRadius: Radius.pill },
  gaugeSlot: { width: '100%', alignItems: 'center' },
  gaugeCenter: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingBottom: Spacing.one,
  },
  strip: { gap: Spacing.one, paddingHorizontal: Spacing.one },
  chip: {
    minHeight: MinTouch - Spacing.one,
    minWidth: MinTouch + Spacing.two,
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  trend: { flexDirection: 'row', gap: Spacing.one, height: 140 },
  trendColumn: { flex: 1, alignItems: 'center', gap: Spacing.one },
  trendTrack: { flex: 1, width: '100%', justifyContent: 'flex-end' },
  trendBar: { width: '100%', borderRadius: 6 },
});

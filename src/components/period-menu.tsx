import { useRef, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
  type HostInstance,
} from 'react-native';

import { monthLong, periodLabel } from '@/components/analytics';
import { Icon } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import { MinTouch, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { selectableMonths, type Period } from '@/lib/insights';

const MENU_WIDTH = 280;

/**
 * Pull-down button for the period (HIG: Pull-down buttons). Lists the months
 * of a year with what was spent in each, and a year switcher once there is
 * more than one year of spending.
 */
export function PeriodMenu({
  period,
  years,
  totalFor,
  onChange,
}: {
  period: Period;
  years: number[];
  totalFor: (period: Period) => string;
  onChange: (period: Period) => void;
}) {
  const theme = useTheme();
  const window = useWindowDimensions();
  const anchor = useRef<HostInstance>(null);
  const [open, setOpen] = useState(false);
  const [year, setYear] = useState(period.year);
  const [position, setPosition] = useState({ top: 0, right: 0 });

  const show = () => {
    setYear(period.year);
    anchor.current?.measureInWindow((x, y, width, height) => {
      setPosition({
        top: y + height + Spacing.two,
        right: Math.max(Spacing.three, window.width - (x + width)),
      });
      setOpen(true);
    });
  };
  const pick = (next: Period) => {
    setOpen(false);
    onChange(next);
  };

  // Newest month first, like a statement list.
  const months = selectableMonths(year).reverse();
  const options: Period[] = [{ year, month: null }, ...months.map((month) => ({ year, month }))];

  return (
    <>
      <Pressable
        ref={anchor}
        accessibilityRole="button"
        accessibilityLabel={`Period, ${periodLabel(period)}`}
        accessibilityHint="Choose a month or year"
        onPress={show}
        style={({ pressed }) => [
          styles.button,
          { backgroundColor: theme.backgroundElement },
          pressed && styles.pressed,
        ]}>
        <ThemedText type="smallBold">{periodLabel(period)}</ThemedText>
        <Icon name={{ ios: 'chevron.down', android: 'expand_more' }} size={14} color={theme.text} />
      </Pressable>

      <Modal transparent visible={open} animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable
          style={styles.backdrop}
          accessibilityLabel="Close"
          onPress={() => setOpen(false)}
        />
        <View
          style={[
            styles.menu,
            {
              top: position.top,
              right: position.right,
              width: Math.min(MENU_WIDTH, window.width - Spacing.three * 2),
              maxHeight: window.height - position.top - Spacing.five,
              backgroundColor: theme.backgroundElement,
              borderColor: theme.separator,
            },
          ]}>
          {years.length > 1 ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.years}>
              {years.map((y) => {
                const selected = y === year;
                return (
                  <Pressable
                    key={y}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    onPress={() => setYear(y)}
                    style={[
                      styles.year,
                      {
                        backgroundColor: selected ? theme.text : theme.backgroundSelected,
                      },
                    ]}>
                    <ThemedText
                      type="smallBold"
                      style={{
                        color: selected ? theme.background : theme.text,
                      }}>
                      {y}
                    </ThemedText>
                  </Pressable>
                );
              })}
            </ScrollView>
          ) : null}
          <ScrollView>
            {options.map((option, i) => {
              const selected = option.year === period.year && option.month === period.month;
              return (
                <Pressable
                  key={option.month ?? 'year'}
                  accessibilityRole="menuitem"
                  accessibilityState={{ selected }}
                  onPress={() => pick(option)}
                  style={({ pressed }) => [
                    styles.option,
                    i > 0 && {
                      borderTopColor: theme.separator,
                      borderTopWidth: StyleSheet.hairlineWidth,
                    },
                    pressed && { backgroundColor: theme.backgroundSelected },
                  ]}>
                  <View style={styles.check}>
                    {selected ? (
                      <Icon
                        name={{ ios: 'checkmark', android: 'check' }}
                        size={14}
                        color={theme.tint}
                      />
                    ) : null}
                  </View>
                  <ThemedText
                    type={option.month === null ? 'smallBold' : 'small'}
                    style={styles.flex}>
                    {option.month === null ? `All of ${option.year}` : monthLong[option.month]}
                  </ThemedText>
                  <ThemedText type="small" themeColor="textSecondary" style={styles.tabular}>
                    {totalFor(option)}
                  </ThemedText>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    minHeight: MinTouch - Spacing.one,
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.pill,
  },
  pressed: { opacity: 0.7 },
  backdrop: { ...StyleSheet.absoluteFill },
  menu: {
    position: 'absolute',
    borderRadius: Radius.section,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 12 },
    elevation: 12,
  },
  years: { gap: Spacing.one, padding: Spacing.two },
  year: {
    minHeight: 32,
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    minHeight: MinTouch,
    paddingHorizontal: Spacing.three,
  },
  check: { width: 16, alignItems: 'center' },
  flex: { flex: 1 },
  tabular: { fontVariant: ['tabular-nums'] },
});

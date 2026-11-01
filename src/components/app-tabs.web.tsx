import { Tabs, TabList, TabTrigger, TabSlot, type TabTriggerSlotProps } from 'expo-router/ui';
import { useEffect, useState, useSyncExternalStore } from 'react';
import {
  Pressable,
  StyleSheet,
  useWindowDimensions,
  View,
  type GestureResponderEvent,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
  interpolate,
  interpolateColor,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { Icon } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { Tabs as TabDefs, type TabDef } from '@/constants/tabs';
import { useTheme } from '@/hooks/use-theme';

// Snappy, slightly soft spring; settles in about 300ms without overshooting much.
const SPRING = { damping: 20, stiffness: 240, mass: 0.8 };
const ICON = 18;
const SIZE = 44;
const IDLE_PAD = (SIZE - ICON) / 2;
const ACTIVE_PAD = Spacing.three;
const LABEL_GAP = Spacing.two;
const ACTIVE_FG = '#0B0B0F';
const IDLE_BG = 'rgba(255,255,255,0.12)';
const ACTIVE_BG = '#FFFFFF';
// Five labelled pills don't fit narrow phones; below this the selected tab
// stays a circle and only its colour changes.
const LABEL_MIN_WIDTH = 360;

const noSubscribe = () => () => {};

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

// Web has no native tab bar, so draw the floating pill bar from the design.
export default function AppTabs() {
  return (
    <Tabs style={{ flex: 1 }}>
      <TabSlot style={{ height: '100%' }} />
      <TabList asChild>
        <FloatingBar>
          {TabDefs.map((tab) => (
            <TabTrigger key={tab.name} name={tab.name} href={tab.href} asChild>
              <TabButton tab={tab} />
            </TabTrigger>
          ))}
        </FloatingBar>
      </TabList>
    </Tabs>
  );
}

function FloatingBar({ children, ...props }: { children: React.ReactNode }) {
  const theme = useTheme();
  // Clear the home indicator when installed to an iPhone's home screen.
  const bottom = useSafeAreaInsets().bottom + Spacing.three;
  return (
    <View {...props} style={[styles.container, { bottom }]} pointerEvents="box-none">
      <View style={[styles.bar, { backgroundColor: theme.inverse }]}>{children}</View>
    </View>
  );
}

/**
 * The selected tab grows into a labeled white pill. Width, color, label and
 * icon all follow one spring value so the whole bar moves together.
 */
function TabButton({
  tab,
  isFocused = false,
  ref: _ref,
  onPressIn,
  onPressOut,
  ...props
}: TabTriggerSlotProps & { tab: TabDef }) {
  const theme = useTheme();
  const reduceMotion = useReducedMotion();
  const [measuredLabel, setLabelWidth] = useState(0);
  const { width } = useWindowDimensions();
  // Static HTML is rendered without a window, so hydrate the labelled bar first
  // and switch to icons only once the real width is known.
  const hydrated = useSyncExternalStore(noSubscribe, () => true, () => false);
  const showLabel = !hydrated || width >= LABEL_MIN_WIDTH;
  const labelWidth = showLabel ? measuredLabel : 0;
  const activePad = showLabel ? ACTIVE_PAD : IDLE_PAD;

  const progress = useSharedValue(isFocused ? 1 : 0);
  const pressScale = useSharedValue(1);

  useEffect(() => {
    const target = isFocused ? 1 : 0;
    progress.set(reduceMotion ? target : withSpring(target, SPRING));
  }, [isFocused, reduceMotion, progress]);

  const pillStyle = useAnimatedStyle(() => ({
    paddingHorizontal: interpolate(progress.value, [0, 1], [IDLE_PAD, activePad]),
    backgroundColor: interpolateColor(progress.value, [0, 1], [IDLE_BG, ACTIVE_BG]),
    transform: [{ scale: pressScale.value }],
  }));

  const labelStyle = useAnimatedStyle(() => ({
    // Snap the last fraction so the settled pill shows the whole label.
    width: (progress.value > 0.995 ? 1 : Math.max(0, progress.value)) * labelWidth,
    marginLeft: labelWidth ? Math.max(0, progress.value) * LABEL_GAP : 0,
    // Text appears once the pill has room, so it never looks squeezed.
    opacity: interpolate(progress.value, [0.45, 1], [0, 1], 'clamp'),
  }));

  const idleIconStyle = useAnimatedStyle(() => ({ opacity: 1 - progress.value }));
  const activeIconStyle = useAnimatedStyle(() => ({ opacity: progress.value }));

  const press = (to: number) => {
    pressScale.set(reduceMotion ? 1 : withTiming(to, { duration: 120 }));
  };

  return (
    <AnimatedPressable
      {...props}
      accessibilityRole="tab"
      accessibilityLabel={tab.label}
      accessibilityState={{ selected: isFocused }}
      onPressIn={(e: GestureResponderEvent) => {
        press(0.92);
        onPressIn?.(e);
      }}
      onPressOut={(e: GestureResponderEvent) => {
        press(1);
        onPressOut?.(e);
      }}
      style={[styles.tab, pillStyle]}>
      {/* Outline (light) and filled (dark) icons crossfade as the pill fills. */}
      <View style={styles.icon}>
        <Animated.View style={[StyleSheet.absoluteFill, idleIconStyle]}>
          <Icon name={{ ios: tab.sf.default, android: tab.md }} size={ICON} color={theme.onInverse} />
        </Animated.View>
        <Animated.View style={[StyleSheet.absoluteFill, activeIconStyle]}>
          <Icon name={{ ios: tab.sf.selected, android: tab.md }} size={ICON} color={ACTIVE_FG} />
        </Animated.View>
      </View>

      {/* The text keeps its full width while the box around it grows, so it is
          revealed rather than squeezed (and never ellipsized mid-spring). */}
      <Animated.View style={[styles.labelClip, labelStyle]}>
        <ThemedText
          type="smallBold"
          numberOfLines={1}
          // maxWidth overrides the web's single-line "max-width: 100%" cap.
          style={[styles.label, labelWidth ? { width: labelWidth, maxWidth: labelWidth } : null]}>
          {tab.label}
        </ThemedText>
      </Animated.View>

      {/* Invisible copy measures the label's natural width. It sits in a wide
          box so the narrow idle pill can't wrap it and under-report. */}
      <View style={styles.measureBox} aria-hidden pointerEvents="none">
        <ThemedText
          type="smallBold"
          numberOfLines={1}
          style={styles.measure}
          // +1 covers sub-pixel text rendering.
          onLayout={(e) => setLabelWidth(Math.ceil(e.nativeEvent.layout.width) + 1)}>
          {tab.label}
        </ThemedText>
      </View>
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    width: '100%',
    alignItems: 'center',
  },
  bar: {
    flexDirection: 'row',
    gap: Spacing.two,
    padding: 6,
    borderRadius: Radius.pill,
  },
  tab: {
    flexDirection: 'row',
    alignItems: 'center',
    height: SIZE,
    borderRadius: Radius.pill,
    overflow: 'hidden',
  },
  icon: { width: ICON, height: ICON },
  labelClip: { overflow: 'hidden' },
  label: { color: ACTIVE_FG },
  measureBox: { position: 'absolute', left: -9999, width: 400, opacity: 0 },
  measure: { alignSelf: 'flex-start' },
});

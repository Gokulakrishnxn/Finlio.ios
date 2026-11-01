import { useEffect } from 'react';
import { AccessibilityInfo, Platform, Pressable, StyleSheet } from 'react-native';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { BottomTabInset, MinTouch, Radius, Spacing } from '@/constants/theme';
import { clearUndo, undoDelete, useExpenses } from '@/data/expenses-store';
import { useTheme } from '@/hooks/use-theme';

const UNDO_WINDOW_MS = 5000;
// The web pill bar floats 24pt up and is about 56pt tall.
const tabBarClearance = Platform.OS === 'web' ? 96 : BottomTabInset + Spacing.three;

/** "Expense deleted · Undo", shown above the tab bar for a few seconds. */
export function UndoToast() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { lastDeleted } = useExpenses();

  useEffect(() => {
    if (!lastDeleted) return;
    AccessibilityInfo.announceForAccessibility(`${lastDeleted.title} deleted`);
    const timer = setTimeout(clearUndo, UNDO_WINDOW_MS);
    return () => clearTimeout(timer);
  }, [lastDeleted]);

  if (!lastDeleted) return null;

  return (
    <Animated.View
      key={lastDeleted.id}
      entering={FadeInDown}
      exiting={FadeOutDown}
      pointerEvents="box-none"
      style={[styles.wrap, { bottom: insets.bottom + tabBarClearance }]}>
      <Animated.View style={[styles.toast, { backgroundColor: theme.raised }]}>
        <ThemedText type="small" numberOfLines={1} style={[styles.message, { color: theme.onInverse }]}>
          {lastDeleted.title} deleted
        </ThemedText>
        <Pressable accessibilityRole="button" onPress={undoDelete} hitSlop={8} style={styles.undo}>
          <ThemedText type="smallBold" style={{ color: theme.tint }}>
            Undo
          </ThemedText>
        </Pressable>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    left: Spacing.three,
    right: Spacing.three,
    alignItems: 'center',
    // Above screen content, which forms its own stacking layer on web and Android.
    zIndex: 1000,
    elevation: 8,
  },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    maxWidth: 480,
    width: '100%',
    paddingLeft: Spacing.four,
    paddingRight: Spacing.two,
    borderRadius: Radius.pill,
    minHeight: MinTouch + Spacing.two,
    boxShadow: '0 8px 24px rgba(0,0,0,0.25)',
  },
  message: { flex: 1 },
  undo: {
    minHeight: MinTouch,
    justifyContent: 'center',
    paddingHorizontal: Spacing.three,
  },
});

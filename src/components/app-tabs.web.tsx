import { Tabs, TabList, TabTrigger, TabSlot, type TabTriggerSlotProps } from 'expo-router/ui';
import { Pressable, StyleSheet, View } from 'react-native';

import { Icon } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { Tabs as TabDefs, type TabDef } from '@/constants/tabs';
import { useTheme } from '@/hooks/use-theme';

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
  return (
    <View {...props} style={styles.container} pointerEvents="box-none">
      <View style={[styles.bar, { backgroundColor: theme.inverse }]}>{children}</View>
    </View>
  );
}

function TabButton({ tab, isFocused, ref: _ref, ...props }: TabTriggerSlotProps & { tab: TabDef }) {
  const theme = useTheme();
  const fg = isFocused ? '#0B0B0F' : theme.onInverse;
  return (
    <Pressable
      {...props}
      accessibilityRole="tab"
      accessibilityLabel={tab.label}
      style={({ pressed }) => [
        styles.tab,
        isFocused ? styles.tabActive : styles.tabIdle,
        pressed && { opacity: 0.7 },
      ]}>
      <Icon name={{ ios: isFocused ? tab.sf.selected : tab.sf.default, android: tab.md }} size={18} color={fg} />
      {isFocused ? (
        <ThemedText type="smallBold" style={{ color: fg }}>
          {tab.label}
        </ThemedText>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    bottom: Spacing.four,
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
    gap: Spacing.two,
    height: 44,
    borderRadius: Radius.pill,
  },
  tabActive: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: Spacing.three,
  },
  tabIdle: {
    width: 44,
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.12)',
  },
});

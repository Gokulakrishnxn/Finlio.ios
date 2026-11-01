import { NativeTabs } from 'expo-router/native-tabs';
import { Platform } from 'react-native';

import { Tabs } from '@/constants/tabs';
import { useTheme } from '@/hooks/use-theme';

// System tab bar: Liquid Glass on iOS 26+, Material 3 on Android.
export default function AppTabs() {
  const theme = useTheme();
  const android = Platform.OS === 'android';

  return (
    <NativeTabs
      tintColor={theme.tint}
      minimizeBehavior="onScrollDown"
      // Material hides idle labels from four tabs up; five icons alone are hard to tell apart.
      labelVisibilityMode="labeled"
      // iOS 26 draws its own glass background, so colours only apply on Android.
      backgroundColor={android ? theme.backgroundElement : undefined}
      indicatorColor={android ? theme.backgroundSelected : undefined}
      iconColor={android ? { default: theme.textSecondary, selected: theme.tint } : undefined}>
      {Tabs.map((tab) => (
        <NativeTabs.Trigger key={tab.name} name={tab.name}>
          <NativeTabs.Trigger.Label>{tab.label}</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon sf={tab.sf} md={tab.md} />
        </NativeTabs.Trigger>
      ))}
    </NativeTabs>
  );
}

import { NativeTabs } from 'expo-router/native-tabs';

import { Tabs } from '@/constants/tabs';
import { useTheme } from '@/hooks/use-theme';

// System tab bar: Liquid Glass on iOS 26+, Material 3 on Android.
export default function AppTabs() {
  const theme = useTheme();

  return (
    <NativeTabs tintColor={theme.tint} minimizeBehavior="onScrollDown">
      {Tabs.map((tab) => (
        <NativeTabs.Trigger key={tab.name} name={tab.name}>
          <NativeTabs.Trigger.Label>{tab.label}</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon sf={tab.sf} md={tab.md} />
        </NativeTabs.Trigger>
      ))}
    </NativeTabs>
  );
}

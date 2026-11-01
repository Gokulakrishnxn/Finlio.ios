import { Stack } from 'expo-router';

import { ForcedColorScheme } from '@/hooks/use-theme';

/**
 * First-launch flow: welcome → (phone) → intro → free trial. Always dark,
 * in the logo's black and white.
 */
export default function OnboardingLayout() {
  return (
    <ForcedColorScheme value="dark">
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: '#000000' } }} />
    </ForcedColorScheme>
  );
}

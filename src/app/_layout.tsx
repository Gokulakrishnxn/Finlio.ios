import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { AnimatedSplashOverlay } from '@/components/animated-icon';
import { ConfirmHost } from '@/components/confirm-host';
import { UndoToast } from '@/components/undo-toast';
import { useAccount } from '@/data/account-store';
import { useColorScheme } from '@/hooks/use-color-scheme';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const colorScheme = useColorScheme();
  const { ready, onboarded } = useAccount();
  // Until the account loads the splash overlay covers whichever stack mounts.
  const showApp = !ready || onboarded;
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
        <AnimatedSplashOverlay ready={ready} />
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Protected guard={!showApp}>
            <Stack.Screen name="onboarding" />
          </Stack.Protected>
          <Stack.Protected guard={showApp} redirectTo="/onboarding">
            <Stack.Screen name="(tabs)" />
            {/* Focused task presented as a sheet over the tabs (HIG: Sheets). */}
            <Stack.Screen name="expense" options={{ presentation: 'modal' }} />
            <Stack.Screen name="streak" options={{ presentation: 'modal' }} />
            <Stack.Screen name="import" options={{ presentation: 'modal' }} />
            <Stack.Screen name="profile" options={{ presentation: 'modal' }} />
            <Stack.Screen name="subscription" options={{ presentation: 'modal' }} />
            <Stack.Screen name="category" options={{ presentation: 'modal' }} />
            <Stack.Screen name="categories" options={{ presentation: 'modal' }} />
            <Stack.Screen name="category-editor" options={{ presentation: 'modal' }} />
            <Stack.Screen name="split/[id]" />
            <Stack.Screen name="split/activity" />
            <Stack.Screen name="split/new" options={{ presentation: 'modal' }} />
            <Stack.Screen name="split/expense" options={{ presentation: 'modal' }} />
          </Stack.Protected>
          {/* Reachable from onboarding too. */}
          <Stack.Screen name="terms" options={{ presentation: 'modal' }} />
          <Stack.Screen name="privacy" options={{ presentation: 'modal' }} />
          <Stack.Screen name="currency" options={{ presentation: 'modal' }} />
        </Stack>
        <UndoToast />
        <ConfirmHost />
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}

import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, Keyframe } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { FinlioGhost } from '@/components/finlio-logo';

const DURATION = 600;
// Matches the native splash image width in app.json.
const MARK_SIZE = 140;

/**
 * Continues the native launch screen (same black and ghost), then fades and
 * zooms the mark away to reveal the app. Waits for `ready` so the first
 * screen (app or onboarding) is already decided when it is revealed.
 */
export function AnimatedSplashOverlay({ ready }: { ready: boolean }) {
  const [laidOut, setLaidOut] = useState(false);
  const [animate, setAnimate] = useState(false);
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    if (!laidOut || !ready) return;
    SplashScreen.hideAsync().finally(() => setAnimate(true));
  }, [laidOut, ready]);

  if (!visible) return null;

  const fade = new Keyframe({
    0: { opacity: 1 },
    30: { opacity: 1 },
    100: { opacity: 0, easing: Easing.out(Easing.quad) },
  });
  const zoom = new Keyframe({
    0: { transform: [{ scale: 1 }] },
    30: { transform: [{ scale: 0.92 }], easing: Easing.out(Easing.quad) },
    100: { transform: [{ scale: 1.6 }], easing: Easing.in(Easing.quad) },
  });

  return animate ? (
    <Animated.View
      entering={fade.duration(DURATION).withCallback((finished) => {
        'worklet';
        if (finished) scheduleOnRN(setVisible, false);
      })}
      style={styles.overlay}>
      <Animated.View entering={zoom.duration(DURATION)}>
        <FinlioGhost size={MARK_SIZE} />
      </Animated.View>
    </Animated.View>
  ) : (
    <View
      onLayout={() => setLaidOut(true)}
      style={styles.overlay}>
      <FinlioGhost size={MARK_SIZE} />
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: '#000000',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1000,
  },
});

import { Stack } from 'expo-router';

/** First-launch flow: welcome → (phone) → intro → free trial. */
export default function OnboardingLayout() {
  return <Stack screenOptions={{ headerShown: false }} />;
}

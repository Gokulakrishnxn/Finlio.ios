import { router } from 'expo-router';

import { CircleButton } from '@/components/ui';

export function AddExpenseButton({ size }: { size?: number }) {
  return (
    <CircleButton
      label="Add expense"
      icon={{ ios: 'plus', android: 'add' }}
      size={size}
      onPress={() => router.push('/expense')}
    />
  );
}

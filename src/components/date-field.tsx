import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { Platform, Pressable } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useTheme } from '@/hooks/use-theme';
import { formatDay } from '@/lib/format';

export type DateFieldProps = {
  value: Date;
  onChange: (date: Date) => void;
  maximumDate?: Date;
};

// iOS: the system compact date button. Android: the system date dialog.
export function DateField({ value, onChange, maximumDate }: DateFieldProps) {
  const theme = useTheme();
  const scheme = useColorScheme();

  if (Platform.OS === 'ios') {
    return (
      <DateTimePicker
        value={value}
        mode="date"
        display="compact"
        maximumDate={maximumDate}
        accentColor={theme.tint}
        themeVariant={scheme === 'dark' ? 'dark' : 'light'}
        onValueChange={(_, date) => onChange(date)}
      />
    );
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Date, ${formatDay(value.toISOString())}`}
      hitSlop={12}
      onPress={() =>
        DateTimePickerAndroid.open({
          value,
          mode: 'date',
          maximumDate,
          onValueChange: (_, date) => onChange(date),
        })
      }>
      <ThemedText style={{ color: theme.tint }}>{formatDay(value.toISOString())}</ThemedText>
    </Pressable>
  );
}

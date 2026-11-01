import { Fonts } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import type { DateFieldProps } from './date-field';

const pad = (n: number) => String(n).padStart(2, '0');
const toInput = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

// The browser's own date input; keeps the time of day from `value`.
export function DateField({ value, onChange, maximumDate }: DateFieldProps) {
  const theme = useTheme();
  return (
    <input
      type="date"
      aria-label="Date"
      value={toInput(value)}
      max={maximumDate ? toInput(maximumDate) : undefined}
      onChange={(e) => {
        const [y, m, d] = e.target.value.split('-').map(Number);
        if (!y || !m || !d) return;
        const next = new Date(value);
        next.setFullYear(y, m - 1, d);
        onChange(next);
      }}
      style={{
        fontFamily: Fonts.sans,
        fontSize: 17,
        color: theme.tint,
        background: 'transparent',
        border: 'none',
        colorScheme: 'light dark',
      }}
    />
  );
}

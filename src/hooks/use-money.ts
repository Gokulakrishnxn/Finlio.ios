import { useAccount } from '@/data/account-store';
import { currencySymbol, formatMoney } from '@/lib/format';

/** Formats amounts in the currency the user picked in Settings. */
export function useMoney() {
  const { currency } = useAccount();
  return {
    currency,
    symbol: currencySymbol(currency),
    format: (amount: number) => formatMoney(amount, currency),
  };
}

// Money, date and time formatting. The display currency is the user's choice
// (Settings → Currency); rupees are the default because Finlio reads Indian
// bank and UPI alerts.
export const DEFAULT_CURRENCY = 'INR';
export const LOCALE = 'en-IN';

// Indian digit grouping (1,49,999) only suits rupees; other currencies use
// the international style (149,999).
const localeFor = (currency: string) => (currency === 'INR' ? 'en-IN' : 'en');

const moneyFormats = new Map<string, Intl.NumberFormat>();
function moneyFormat(currency: string, display: 'symbol' | 'narrowSymbol' = 'symbol') {
  const key = `${currency}:${display}`;
  let format = moneyFormats.get(key);
  if (!format) {
    try {
      format = new Intl.NumberFormat(localeFor(currency), {
        style: 'currency',
        currency,
        currencyDisplay: display,
      });
    } catch {
      // Not known to this device's Intl data: show the ISO code instead.
      format = new Intl.NumberFormat(localeFor(currency), {
        style: 'currency',
        currency,
        currencyDisplay: 'code',
      });
    }
    moneyFormats.set(key, format);
  }
  return format;
}

const day = new Intl.DateTimeFormat(LOCALE, { day: 'numeric', month: 'short', year: 'numeric' });
const time = new Intl.DateTimeFormat(LOCALE, { hour: '2-digit', minute: '2-digit' });

/** Formats an amount in the given currency, e.g. ₹1,499.00 or $12.50. Use `useMoney` in screens. */
export const formatMoney = (amount: number, currency: string) => moneyFormat(currency).format(amount);
export const formatDay = (iso: string) => day.format(new Date(iso));
export const formatTime = (iso: string) => time.format(new Date(iso));

/** The short symbol shown next to amount fields, e.g. "₹", "$", "€". */
export function currencySymbol(currency: string): string {
  const format = moneyFormat(currency, 'narrowSymbol');
  // Expo Go's Hermes can provide NumberFormat without formatToParts.
  if (typeof format.formatToParts === 'function') {
    const symbol = format.formatToParts(0).find((part) => part.type === 'currency')?.value;
    if (symbol) return symbol;
  }
  const stripped = format.format(0).replace(/[\d\s.,+\u2212-]/g, '');
  return stripped || currency;
}

/** Parses user-typed money ("12", "12.5", "1,499.00"); null if not a positive amount. */
export function parseAmount(text: string): number | null {
  // Commas only group digits (1,49,999.00 or 149,999.00), so drop them.
  const value = Number(text.replace(/,/g, '').trim());
  if (!text.trim() || !Number.isFinite(value) || value <= 0) return null;
  return Math.round(value * 100) / 100;
}

const weekday = new Intl.DateTimeFormat(LOCALE, { weekday: 'long', day: 'numeric', month: 'short' });

/** "Today", "Yesterday", "Monday, 27 Oct", or the full date in another year. */
export function relativeDay(iso: string, now = new Date()): string {
  const date = new Date(iso);
  const midnight = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((midnight(now) - midnight(date)) / 86_400_000);
  if (days === 0) return 'Today';
  if (days === 1) return 'Yesterday';
  return date.getFullYear() === now.getFullYear() ? weekday.format(date) : formatDay(iso);
}

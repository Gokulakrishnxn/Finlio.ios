// Single place to change the display currency and locale.
export const CURRENCY = 'USD';
export const LOCALE = 'en-US';

const money = new Intl.NumberFormat(LOCALE, { style: 'currency', currency: CURRENCY });
const percent = new Intl.NumberFormat(LOCALE, {
  style: 'percent',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
  signDisplay: 'always',
});
const day = new Intl.DateTimeFormat(LOCALE, { day: 'numeric', month: 'short', year: 'numeric' });
const time = new Intl.DateTimeFormat(LOCALE, { hour: '2-digit', minute: '2-digit' });

export const formatMoney = (amount: number) => money.format(amount);
export const formatPercent = (ratio: number) => percent.format(ratio);
export const formatDay = (iso: string) => day.format(new Date(iso));
export const formatTime = (iso: string) => time.format(new Date(iso));

export const currencySymbol =
  money.formatToParts(0).find((part) => part.type === 'currency')?.value ?? CURRENCY;

/** Parses user-typed money ("12", "12.5", "12,50"); null if not a positive amount. */
export function parseAmount(text: string): number | null {
  const value = Number(text.replace(',', '.').trim());
  if (!text.trim() || !Number.isFinite(value) || value <= 0) return null;
  return Math.round(value * 100) / 100;
}

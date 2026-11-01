// Single place to change the display currency and locale. Finlio reads UPI
// and Indian bank alerts, so money is in rupees with Indian digit grouping.
export const CURRENCY = 'INR';
export const LOCALE = 'en-IN';

const moneyFormats = new Map<string, Intl.NumberFormat>();
function moneyFormat(currency: string) {
  let format = moneyFormats.get(currency);
  if (!format) {
    format = new Intl.NumberFormat(LOCALE, { style: 'currency', currency });
    moneyFormats.set(currency, format);
  }
  return format;
}

const percent = new Intl.NumberFormat(LOCALE, {
  style: 'percent',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
  signDisplay: 'always',
});
const day = new Intl.DateTimeFormat(LOCALE, { day: 'numeric', month: 'short', year: 'numeric' });
const time = new Intl.DateTimeFormat(LOCALE, { hour: '2-digit', minute: '2-digit' });

/** Formats in the app currency, or another one for things priced abroad (e.g. US stocks). */
export const formatMoney = (amount: number, currency = CURRENCY) =>
  moneyFormat(currency).format(amount);
export const formatPercent = (ratio: number) => percent.format(ratio);
export const formatDay = (iso: string) => day.format(new Date(iso));
export const formatTime = (iso: string) => time.format(new Date(iso));

export const currencySymbol =
  moneyFormat(CURRENCY).formatToParts(0).find((part) => part.type === 'currency')?.value ??
  CURRENCY;

/** Parses user-typed money ("12", "12.5", "1,499.00"); null if not a positive amount. */
export function parseAmount(text: string): number | null {
  // Commas only group digits in en-IN (1,49,999.00), so drop them.
  const value = Number(text.replace(/,/g, '').trim());
  if (!text.trim() || !Number.isFinite(value) || value <= 0) return null;
  return Math.round(value * 100) / 100;
}

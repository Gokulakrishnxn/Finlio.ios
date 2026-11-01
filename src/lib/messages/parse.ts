// Turns an Indian bank / UPI alert (SMS or email) into a transaction.
// Runs entirely on the device: message text never leaves the phone.

export type Channel = 'upi' | 'card' | 'atm' | 'netbanking' | 'other';

export type ParsedTransaction = {
  kind: 'debit' | 'credit';
  amount: number;
  /** Who was paid, cleaned for display, e.g. "Swiggy" or "Rahul Sharma". */
  merchant: string;
  /** The raw payee text or UPI ID the merchant was read from. */
  payee?: string;
  /** Last digits of the account or card, e.g. "1234". */
  account?: string;
  /** UPI / bank reference number; used to skip duplicates. */
  reference?: string;
  /** ISO timestamp from the message, if it states a date. */
  date?: string;
  channel: Channel;
};

export type SkipReason = 'otp' | 'promotion' | 'not-a-transaction' | 'no-amount';

export type ParseResult =
  | { ok: true; transaction: ParsedTransaction }
  | { ok: false; reason: SkipReason };

const AMOUNT = String.raw`([\d,]+(?:\.\d{1,2})?)`;
const CURRENCY = String.raw`(?:rs\.?|inr|₹)`;

const OTP = /\b(otp|one[- ]time password|verification code|do not share)\b/i;
const PROMO = /\b(cashback|offer|eligible|pre-?approved|apply now|get up to|voucher|reward points|win)\b/i;
const DEBIT = /\b(debited|spent|paid|sent|withdrawn|deducted|purchase|charged|txn of|transaction of)\b/i;
const CREDIT = /\b(credited|received|deposited|refund(?:ed)?)\b/i;
// "Rs 799 due on", "bill of Rs 799 is generated": reminders, not payments.
const REMINDER = /\b(due (?:on|by|date)|is due|bill (?:of|for) .{0,30}(?:generated|due)|will be (?:debited|deducted)|auto-?pay (?:scheduled|set))\b/i;

// Amounts next to these words are balances or limits, not the transaction.
const BALANCE_CONTEXT = /(bal(?:ance)?|avl|available|limit|lmt)[\s.:]*$/i;

export function parseMessage(input: string): ParseResult {
  const text = input.replace(/\s+/g, ' ').trim();
  if (!text) return { ok: false, reason: 'not-a-transaction' };
  if (OTP.test(text)) return { ok: false, reason: 'otp' };
  if (REMINDER.test(text)) return { ok: false, reason: 'not-a-transaction' };

  const isDebit = DEBIT.test(text);
  const isCredit = !isDebit && CREDIT.test(text);
  if (!isDebit && !isCredit) {
    return { ok: false, reason: PROMO.test(text) ? 'promotion' : 'not-a-transaction' };
  }

  const account = findAccount(text);
  const reference = findReference(text);
  // Offers often say "paid" or "spend"; a real alert names an account or a reference.
  if (PROMO.test(text) && !account && !reference) return { ok: false, reason: 'promotion' };

  const amount = findAmount(text);
  if (amount === null) return { ok: false, reason: 'no-amount' };

  const channel = findChannel(text);
  const payee = findPayee(text, isDebit);
  const merchant =
    channel === 'atm'
      ? 'Cash Withdrawal'
      : (payee && cleanMerchant(payee)) || (channel === 'card' ? 'Card payment' : 'UPI payment');

  return {
    ok: true,
    transaction: {
      kind: isDebit ? 'debit' : 'credit',
      amount,
      merchant,
      payee,
      account,
      reference,
      date: findDate(text),
      channel,
    },
  };
}

/** Splits pasted text holding several alerts (separated by blank lines). */
export function splitMessages(input: string): string[] {
  return input
    .split(/\n\s*\n/)
    .map((part) => part.trim())
    .filter(Boolean);
}

function toNumber(raw: string): number | null {
  const value = Number(raw.replace(/,/g, ''));
  return Number.isFinite(value) && value > 0 ? Math.round(value * 100) / 100 : null;
}

function findAmount(text: string): number | null {
  // "debited by 250.0" (SBI) states the amount without a currency.
  const verb = new RegExp(
    String.raw`\b(?:debited|credited|spent|paid|sent|withdrawn)\s+(?:by|with|for|of)?\s*${CURRENCY}?\s*${AMOUNT}`,
    'i',
  ).exec(text);
  if (verb) {
    const value = toNumber(verb[1]);
    if (value !== null) return value;
  }

  const pattern = new RegExp(String.raw`${CURRENCY}\s*${AMOUNT}`, 'gi');
  for (let match = pattern.exec(text); match; match = pattern.exec(text)) {
    if (BALANCE_CONTEXT.test(text.slice(Math.max(0, match.index - 24), match.index))) continue;
    const value = toNumber(match[1]);
    if (value !== null) return value;
  }
  return null;
}

function findAccount(text: string): string | undefined {
  const match =
    /\b(?:a\/c|ac|acct|account|card)(?:\s*no\.?)?(?:\s*ending)?(?:\s*(?:with|in))?\s*[x*.\s]*(\d{3,6})\b/i.exec(
      text,
    );
  return match?.[1];
}

function findReference(text: string): string | undefined {
  const patterns = [
    /\bupi\/p2[ma]\/(\d{6,})\//i,
    /\b(?:upi\s*)?ref(?:erence)?\.?\s*(?:no\.?|number|id)?\s*(?:is)?\s*[:.\-]?\s*([a-z0-9]{6,})/i,
    /\b(?:txn|transaction)\s*(?:id|no\.?|number)\s*(?:is)?\s*[:.\-]?\s*([a-z0-9]{6,})/i,
    /\b(?:rrn|utr)\s*(?:no\.?)?\s*[:.\-]?\s*([a-z0-9]{6,})/i,
    /\bupi\s*[:\-]\s*(\d{9,})/i,
  ];
  for (const pattern of patterns) {
    const match = pattern.exec(text);
    if (match && /\d/.test(match[1])) return match[1];
  }
  return undefined;
}

// Words that end a payee name in alert text. "ref" also ends "Refno"; a
// period only ends a name before a space, so "rahul.sharma@okaxis" survives.
const STOP = String.raw`(?=\s+(?:on|via|using|ref\w*|upi|txn|not you|avl|bal|info|if|from|dated|for|is)\b|\s*[,;(]|\.(?:\s|$)|\s*$)`;
const NAME = String.raw`([a-z0-9@&'._\- ]{2,48}?)`;

const DEBIT_PAYEE = [
  new RegExp(String.raw`\bupi\/p2[ma]\/\d+\/${NAME}(?=\/|\s|$)`, 'i'),
  new RegExp(String.raw`\bto\s+(?:vpa\s+)?${NAME}${STOP}`, 'i'),
  new RegExp(String.raw`\bat\s+${NAME}${STOP}`, 'i'),
  new RegExp(String.raw`;\s*${NAME}\s+credited`, 'i'),
  new RegExp(String.raw`\b(?:by|for)\s+upi-${NAME}${STOP}`, 'i'),
  new RegExp(String.raw`\btowards\s+${NAME}${STOP}`, 'i'),
  new RegExp(String.raw`\bvpa\s+${NAME}${STOP}`, 'i'),
];
const CREDIT_PAYEE = [
  new RegExp(String.raw`\bfrom\s+(?:vpa\s+)?${NAME}${STOP}`, 'i'),
  new RegExp(String.raw`\bvpa\s+${NAME}${STOP}`, 'i'),
  new RegExp(String.raw`\bby\s+${NAME}${STOP}`, 'i'),
];

/**
 * The payee mentioned earliest wins: alerts name the merchant up front and
 * end with boilerplate like "SMS BLOCK to 9215…" or "To dispute, call…".
 */
function findPayee(text: string, isDebit: boolean): string | undefined {
  let best: { value: string; index: number } | undefined;
  for (const pattern of isDebit ? DEBIT_PAYEE : CREDIT_PAYEE) {
    const match = pattern.exec(text);
    const value = match?.[1]?.trim();
    if (!match || !value) continue;
    // Not a payee: the account ("to a/c XX1234"), a phone number, or boilerplate.
    if (/^(?:a\/c|ac|acct|account|your|card|dispute|report|block)\b/i.test(value)) continue;
    if (!/[a-z]/i.test(value)) continue;
    if (!best || match.index < best.index) best = { value, index: match.index };
  }
  return best?.value;
}

const BRAND_NAMES: Record<string, string> = {
  bigbasket: 'BigBasket',
  bookmyshow: 'BookMyShow',
  irctc: 'IRCTC',
  jiomart: 'JioMart',
  makemytrip: 'MakeMyTrip',
  phonepe: 'PhonePe',
  pharmeasy: 'PharmEasy',
  redbus: 'redBus',
  youtube: 'YouTube',
  iocl: 'Indian Oil',
};

const titleCase = (s: string) =>
  s.toLowerCase().replace(/\b[a-z]/g, (c) => c.toUpperCase());

/** "swiggy@axisbank" → "Swiggy", "rahul.sharma@okaxis" → "Rahul Sharma", "AMAZON PAY" → "Amazon Pay". */
export function cleanMerchant(payee: string): string {
  let name = payee.trim().replace(/^vpa\s+/i, '');
  if (name.includes('@')) {
    const [handle, provider] = name.split('@');
    // Payment-gateway handles look like "blinkit.payu" or "paytmqr2810050501"; keep the brand.
    const parts = handle.split(/[._\-]/).filter((p) => /[a-z]/i.test(p));
    const brandish = parts.filter((p) => !/^(payu|razorpay|rzp|paytmqr\w*|pay|bharatpe\w*|qr\w*|upi)$/i.test(p));
    // Only a QR/gateway code ("paytmqr2810…@paytm"): name it after the provider.
    name = brandish.length ? brandish.join(' ').replace(/\d{3,}/g, '') : (provider ?? '');
  }
  name = name.replace(/[*#]+/g, ' ').replace(/\s+/g, ' ').trim().replace(/[.,:;-]+$/, '');
  if (!name) return '';
  const key = name.toLowerCase().replace(/\s+/g, '');
  return BRAND_NAMES[key] ?? (name === name.toUpperCase() || name === name.toLowerCase() ? titleCase(name) : name);
}

function findChannel(text: string): Channel {
  if (/\b(atm|cash withdrawal|withdrawn)\b/i.test(text)) return 'atm';
  if (/\b(upi|vpa)\b|@[a-z]+\b/i.test(text)) return 'upi';
  if (/\b(card|pos)\b/i.test(text)) return 'card';
  if (/\b(neft|imps|rtgs|net ?banking)\b/i.test(text)) return 'netbanking';
  return 'other';
}

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

function fullYear(y: string): number {
  const n = Number(y);
  return y.length <= 2 ? 2000 + n : n;
}

function findDate(text: string): string | undefined {
  let day: number | undefined;
  let month: number | undefined;
  let year: number | undefined;

  // 01-11-26, 01/11/2026, 01.11.26 (Indian banks write day first)
  const numeric = /\b(\d{1,2})[-/.](\d{1,2})[-/.](\d{2}|\d{4})\b/.exec(text);
  // 01-Nov-26, 01 Nov 2026, 01Nov26
  const named = /\b(\d{1,2})[-\s]?([a-z]{3})[a-z]*[-\s,]?\s*(\d{2}|\d{4})\b/i.exec(text);
  // 2026-11-01
  const iso = /\b(\d{4})-(\d{2})-(\d{2})\b/.exec(text);

  if (iso) {
    [year, month, day] = [Number(iso[1]), Number(iso[2]), Number(iso[3])];
  } else if (named && MONTHS.includes(named[2].toLowerCase())) {
    day = Number(named[1]);
    month = MONTHS.indexOf(named[2].toLowerCase()) + 1;
    year = fullYear(named[3]);
  } else if (numeric) {
    day = Number(numeric[1]);
    month = Number(numeric[2]);
    year = fullYear(numeric[3]);
  }
  if (!day || !month || !year || month > 12 || day > 31) return undefined;

  const time = /\b([01]?\d|2[0-3]):([0-5]\d)(?::[0-5]\d)?\s*(am|pm)?\b/i.exec(text);
  let hours = 12;
  let minutes = 0;
  if (time) {
    hours = Number(time[1]) % 24;
    minutes = Number(time[2]);
    const meridiem = time[3]?.toLowerCase();
    if (meridiem === 'pm' && hours < 12) hours += 12;
    if (meridiem === 'am' && hours === 12) hours = 0;
  }
  const date = new Date(year, month - 1, day, hours, minutes);
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
}

// UPI payment links and invite links for WhatsApp and SMS. Finlio never moves
// money: it opens the user's UPI app with the amount filled in, and the user
// confirms afterwards whether they paid.

/** A UPI ID (virtual payment address) such as name@okaxis or 98xxxxxx@ybl. */
export function isUpiId(value: string): boolean {
  return /^[a-z0-9._-]{2,256}@[a-z][a-z0-9.-]{1,64}$/i.test(value.trim());
}

export type UpiApp = 'gpay' | 'phonepe' | 'paytm' | 'upi';

export const upiApps: { id: UpiApp; label: string; color: string; scheme: string }[] = [
  { id: 'gpay', label: 'Google Pay', color: '#1A73E8', scheme: 'tez://upi/pay' },
  { id: 'phonepe', label: 'PhonePe', color: '#5F259F', scheme: 'phonepe://pay' },
  { id: 'paytm', label: 'Paytm', color: '#00BAF2', scheme: 'paytmmp://pay' },
  // Any installed UPI app (BHIM, bank apps…); Android shows a chooser.
  { id: 'upi', label: 'Any UPI', color: '#097939', scheme: 'upi://pay' },
];

export type UpiPayment = {
  /** Payee UPI ID. */
  to: string;
  /** Payee name shown in the UPI app. */
  name: string;
  amount: number;
  note?: string;
};

/** NPCI's UPI deep-link parameters; amounts always have two decimals. */
function query({ to, name, amount, note }: UpiPayment): string {
  const params: [string, string][] = [
    ['pa', to.trim()],
    ['pn', name.trim()],
    ['am', amount.toFixed(2)],
    ['cu', 'INR'],
  ];
  if (note?.trim()) params.push(['tn', note.trim().slice(0, 50)]);
  return params.map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&');
}

export function upiLink(payment: UpiPayment, app: UpiApp = 'upi'): string {
  const scheme = upiApps.find((a) => a.id === app)?.scheme ?? 'upi://pay';
  return `${scheme}?${query(payment)}`;
}

/** Digits with a country code; Indian 10-digit numbers get +91. */
export function phoneDigits(phone: string): string {
  let digits = phone.replace(/\D/g, '');
  if (digits.length === 11 && digits.startsWith('0')) digits = digits.slice(1);
  if (digits.length === 10) digits = `91${digits}`;
  return digits;
}

/** Opens WhatsApp with the message, to one person when their number is known. */
export function whatsAppLink(message: string, phone?: string): string {
  const to = phone ? phoneDigits(phone) : '';
  return `https://wa.me/${to}?text=${encodeURIComponent(message)}`;
}

/** Opens Messages with the text filled in. iOS separates the body with `&`. */
export function smsLink(message: string, phone: string | undefined, ios: boolean): string {
  const to = phone ? `+${phoneDigits(phone)}` : '';
  return `sms:${to}${ios ? '&' : '?'}body=${encodeURIComponent(message)}`;
}

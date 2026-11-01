// Links Finlio opens to settle up: Google Pay to pay, and WhatsApp or SMS to
// ask for money. Finlio never moves money itself, so the user confirms
// afterwards whether they paid.

/** Google Pay opens to its home screen, where the user picks who to pay. */
export const googlePay = {
  label: 'Google Pay',
  ios: 'gpay://',
  android: 'tez://upi',
  store: {
    ios: 'https://apps.apple.com/in/app/google-pay/id1193357041',
    android: 'https://play.google.com/store/apps/details?id=com.google.android.apps.nbu.paisa.user',
  },
};

/** A phone number as it reads in India, such as +91 98765 43210. */
export function displayPhone(phone: string): string {
  const digits = phoneDigits(phone);
  return digits.length === 12 && digits.startsWith('91')
    ? `+91 ${digits.slice(2, 7)} ${digits.slice(7)}`
    : `+${digits}`;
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

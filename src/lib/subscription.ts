// Finlio Pro pricing and trial rules. Kept free of storage and UI so the
// App Store / Play billing integration can reuse it unchanged.

export const TRIAL_DAYS = 7;
/**
 * ₹599 is the App Store India price point closest to US$7 a month. The live
 * price will come from the store product once billing is connected.
 */
export const PRO_PRICE_INR = 599;

export type SubscriptionState = {
  /** When the free trial began; absent until the user starts it. */
  trialStartedAt?: string;
  /** Set when the trial converts to a paid subscription. */
  subscribedAt?: string;
  cancelledAt?: string;
};

export type SubscriptionStatus =
  | { kind: 'none' }
  | { kind: 'trial'; daysLeft: number; endsAt: Date; progress: number }
  | { kind: 'pro'; renewsAt: Date }
  | { kind: 'expired' };

const DAY = 86_400_000;

export function trialEnd(startedAt: string): Date {
  return new Date(new Date(startedAt).getTime() + TRIAL_DAYS * DAY);
}

/** Adds whole months, clamping to the month's last day (31 Jan → 28/29 Feb). */
function addMonths(date: Date, months: number): Date {
  const d = new Date(date);
  const day = d.getDate();
  d.setDate(1);
  d.setMonth(d.getMonth() + months);
  d.setDate(Math.min(day, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()));
  return d;
}

export function subscriptionStatus(state: SubscriptionState, now = new Date()): SubscriptionStatus {
  if (state.subscribedAt && !state.cancelledAt) {
    let renewsAt = addMonths(new Date(state.subscribedAt), 1);
    for (let i = 2; renewsAt <= now; i++) renewsAt = addMonths(new Date(state.subscribedAt), i);
    return { kind: 'pro', renewsAt };
  }
  if (!state.trialStartedAt) return { kind: 'none' };

  const endsAt = trialEnd(state.trialStartedAt);
  const msLeft = endsAt.getTime() - now.getTime();
  if (msLeft <= 0 || state.cancelledAt) return { kind: 'expired' };
  return {
    kind: 'trial',
    endsAt,
    daysLeft: Math.ceil(msLeft / DAY),
    progress: 1 - msLeft / (TRIAL_DAYS * DAY),
  };
}

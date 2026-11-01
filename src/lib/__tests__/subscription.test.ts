import { describe, expect, test } from '@jest/globals';

import { subscriptionStatus, trialEnd } from '../subscription';

const start = '2026-11-01T10:00:00.000Z';
const at = (iso: string) => new Date(iso);

describe('subscriptionStatus', () => {
  test('no trial yet', () => {
    expect(subscriptionStatus({})).toEqual({ kind: 'none' });
  });

  test('trial counts down in whole days', () => {
    const day1 = subscriptionStatus({ trialStartedAt: start }, at('2026-11-01T10:00:01Z'));
    expect(day1).toMatchObject({ kind: 'trial', daysLeft: 7 });
    const last = subscriptionStatus({ trialStartedAt: start }, at('2026-11-08T09:00:00Z'));
    expect(last).toMatchObject({ kind: 'trial', daysLeft: 1 });
  });

  test('trial ends exactly 7 days after it starts', () => {
    expect(trialEnd(start).toISOString()).toBe('2026-11-08T10:00:00.000Z');
    expect(subscriptionStatus({ trialStartedAt: start }, at('2026-11-08T10:00:00Z'))).toEqual({
      kind: 'expired',
    });
  });

  test('cancelling during the trial ends access', () => {
    const status = subscriptionStatus(
      { trialStartedAt: start, cancelledAt: '2026-11-02T00:00:00Z' },
      at('2026-11-03T00:00:00Z'),
    );
    expect(status).toEqual({ kind: 'expired' });
  });

  test('paid plan renews monthly from the subscribe date', () => {
    const status = subscriptionStatus(
      { trialStartedAt: start, subscribedAt: '2027-01-31T10:00:00Z' },
      at('2027-03-05T00:00:00Z'),
    );
    expect(status.kind).toBe('pro');
    if (status.kind === 'pro') expect(status.renewsAt.getMonth()).toBe(2); // 31 Mar
  });
});

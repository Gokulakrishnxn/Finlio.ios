import { describe, expect, test } from '@jest/globals';

import { isUpiId, phoneDigits, smsLink, upiLink, whatsAppLink } from '../upi';

describe('isUpiId', () => {
  test('accepts handles and rejects other text', () => {
    expect(isUpiId('ana.rao@okaxis')).toBe(true);
    expect(isUpiId(' 9876543210@ybl ')).toBe(true);
    expect(isUpiId('ana@')).toBe(false);
    expect(isUpiId('ana rao@okaxis')).toBe(false);
    expect(isUpiId('9876543210')).toBe(false);
  });
});

describe('upiLink', () => {
  const payment = { to: 'ana@okaxis', name: 'Ana Rao', amount: 250, note: 'Goa Trip' };

  test('builds a UPI intent with two-decimal amount', () => {
    expect(upiLink(payment)).toBe(
      'upi://pay?pa=ana%40okaxis&pn=Ana%20Rao&am=250.00&cu=INR&tn=Goa%20Trip',
    );
  });

  test('uses each app scheme', () => {
    expect(upiLink(payment, 'gpay')).toMatch(/^tez:\/\/upi\/pay\?pa=/);
    expect(upiLink(payment, 'phonepe')).toMatch(/^phonepe:\/\/pay\?/);
    expect(upiLink(payment, 'paytm')).toMatch(/^paytmmp:\/\/pay\?/);
  });

  test('drops an empty note', () => {
    expect(upiLink({ ...payment, note: ' ' })).not.toContain('tn=');
  });
});

describe('invite links', () => {
  test('phone numbers get a country code', () => {
    expect(phoneDigits('098765 43210')).toBe('919876543210');
    expect(phoneDigits('+1 (415) 555-0100')).toBe('14155550100');
  });

  test('WhatsApp and SMS carry the message', () => {
    expect(whatsAppLink('Hi there', '98765 43210')).toBe(
      'https://wa.me/919876543210?text=Hi%20there',
    );
    expect(whatsAppLink('Hi')).toBe('https://wa.me/?text=Hi');
    expect(smsLink('Hi', '9876543210', true)).toBe('sms:+919876543210&body=Hi');
    expect(smsLink('Hi', undefined, false)).toBe('sms:?body=Hi');
  });
});

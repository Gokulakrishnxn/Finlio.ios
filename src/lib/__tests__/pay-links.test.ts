import { describe, expect, test } from '@jest/globals';

import { displayPhone, phoneDigits, smsLink, whatsAppLink } from '../pay-links';

describe('invite links', () => {
  test('phone numbers get a country code', () => {
    expect(phoneDigits('098765 43210')).toBe('919876543210');
    expect(phoneDigits('+1 (415) 555-0100')).toBe('14155550100');
    expect(displayPhone('9876543210')).toBe('+91 98765 43210');
    expect(displayPhone('+1 415 555 0100')).toBe('+14155550100');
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

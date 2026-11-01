import { describe, expect, test } from '@jest/globals';

import { parseMessage } from '../../messages/parse';
import { alertText, bodyText, buildQuery, decodeBase64Url, htmlToText } from '../api';

// UTF-8 bytes as a binary string, then base64url without padding (as Gmail sends it).
const base64Url = (text: string) =>
  btoa(unescape(encodeURIComponent(text))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

describe('decoding Gmail bodies', () => {
  test('base64url with UTF-8 (₹) and no padding', () => {
    expect(decodeBase64Url(base64Url('₹450.00 debited ✓'))).toBe('₹450.00 debited ✓');
  });

  test('prefers text/plain inside multipart/alternative', () => {
    const payload = {
      mimeType: 'multipart/alternative',
      parts: [
        { mimeType: 'text/plain', body: { data: base64Url('plain body') } },
        { mimeType: 'text/html', body: { data: base64Url('<p>html body</p>') } },
      ],
    };
    expect(bodyText(payload)).toBe('plain body');
  });

  test('falls back to HTML, nested in multipart/mixed', () => {
    const payload = {
      mimeType: 'multipart/mixed',
      parts: [
        {
          mimeType: 'multipart/related',
          parts: [{ mimeType: 'text/html', body: { data: base64Url('<td>Rs.&nbsp;450</td>') } }],
        },
      ],
    };
    expect(bodyText(payload).trim()).toBe('Rs. 450');
  });

  test('htmlToText drops styles and decodes entities', () => {
    expect(htmlToText('<style>p{}</style><p>&#8377;1,499 at AMAZON&amp;Co</p>').trim()).toBe(
      '₹1,499 at AMAZON&Co',
    );
  });
});

describe('alertText', () => {
  test('cuts the footer so safety advice is not read as an OTP', () => {
    const email = htmlToText(`
      <p>Dear Customer,</p>
      <p>Rs.450.00 has been debited from account **1234 to VPA blinkit.payu@hdfcbank BLINKIT on 01-11-26.
      Your UPI transaction reference number is 430512345678.</p>
      <p>Warm Regards,<br>HDFC Bank</p>
      <p>Never share your OTP, PIN or password with anyone. Get 10% cashback offer on cards!</p>`);
    const text = alertText(email);
    expect(text).not.toMatch(/OTP|cashback/);
    const parsed = parseMessage(text);
    expect(parsed).toMatchObject({
      ok: true,
      transaction: { amount: 450, merchant: 'Blinkit', reference: '430512345678' },
    });
  });
});

test('first sync looks back 30 days; later syncs start at the last one', () => {
  const now = new Date('2026-11-01T00:00:00Z');
  expect(buildQuery(null, now)).toContain(`after:${now.getTime() / 1000 - 30 * 86400}`);
  expect(buildQuery(now)).toContain(`after:${now.getTime() / 1000}`);
  expect(buildQuery(null, now)).toContain('-category:promotions');
});

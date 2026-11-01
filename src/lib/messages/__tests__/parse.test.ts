import { describe, expect, test } from '@jest/globals';

import { categorize } from '../categorize';
import { cleanMerchant, parseMessage, splitMessages, type ParsedTransaction } from '../parse';

function parsed(text: string): ParsedTransaction {
  const result = parseMessage(text);
  if (!result.ok) throw new Error(`Expected a transaction, got "${result.reason}" for: ${text}`);
  return result.transaction;
}

const localDay = (iso?: string) => {
  const d = new Date(iso!);
  return [d.getFullYear(), d.getMonth() + 1, d.getDate()];
};

describe('parseMessage: bank and UPI alerts', () => {
  test('HDFC UPI (multi-line SMS)', () => {
    const tx = parsed(
      'Sent Rs.120.00\nFrom HDFC Bank A/C *1234\nTo ZOMATO\nOn 01/11/26\nRef 430512345678\nNot You?\nCall 18002586161/SMS BLOCK UPI to 7308080808',
    );
    expect(tx).toMatchObject({
      kind: 'debit',
      amount: 120,
      merchant: 'Zomato',
      account: '1234',
      reference: '430512345678',
      channel: 'upi',
    });
    expect(localDay(tx.date)).toEqual([2026, 11, 1]);
  });

  test('SBI UPI: amount without currency, compact date', () => {
    const tx = parsed(
      'Dear UPI user A/C X1234 debited by 250.0 on date 01Nov26 trf to SWIGGY Refno 430512345678. If not u? call 1800111109. -SBI',
    );
    expect(tx).toMatchObject({ kind: 'debit', amount: 250, merchant: 'Swiggy', reference: '430512345678' });
    expect(localDay(tx.date)).toEqual([2026, 11, 1]);
  });

  test('ICICI UPI: payee before "credited"', () => {
    const tx = parsed(
      'ICICI Bank Acct XX123 debited for Rs 500.00 on 01-Nov-26; UBER INDIA credited. UPI:430512345678. Call 18002662 for dispute. SMS BLOCK 123 to 9215676766.',
    );
    expect(tx).toMatchObject({ kind: 'debit', amount: 500, merchant: 'Uber India', reference: '430512345678' });
  });

  test('Axis UPI/P2M with time', () => {
    const tx = parsed(
      'INR 349.00 debited A/c no. XX1234 01-11-26 14:32:05 UPI/P2M/430512345678/NETFLIX Not you? SMS BLOCKUPI Cust ID to 919951860002 Axis Bank',
    );
    expect(tx).toMatchObject({ amount: 349, merchant: 'Netflix', reference: '430512345678' });
    const d = new Date(tx.date!);
    expect([d.getHours(), d.getMinutes()]).toEqual([14, 32]);
  });

  test('Kotak UPI to a person', () => {
    const tx = parsed(
      'Sent Rs.200.00 from Kotak Bank AC X1234 to rahul.sharma@okaxis on 01-11-26.UPI Ref 430512345678. Not you, https://kotak.com/KBANKT/Fraud',
    );
    expect(tx).toMatchObject({ amount: 200, merchant: 'Rahul Sharma', payee: 'rahul.sharma@okaxis' });
    expect(categorize(tx).category).toBe('transfers');
  });

  test('credit card spend ignores the available-limit amount', () => {
    const tx = parsed(
      'INR 1,499.00 spent on ICICI Bank Card XX4364 on 01-Nov-26 at AMAZON PAY. Avl Lmt: INR 45,000.00. To dispute, call 18001080.',
    );
    expect(tx).toMatchObject({ amount: 1499, merchant: 'Amazon Pay', account: '4364', channel: 'card' });
    expect(categorize(tx).category).toBe('shopping');
  });

  test('balance before the amount is skipped', () => {
    const tx = parsed('Avl Bal Rs 12,000.00. Rs 75 debited from A/c XX1234 to VPA chai.point@paytm on 01-11-26');
    expect(tx.amount).toBe(75);
  });

  test('Indian digit grouping', () => {
    expect(parsed('Rs.1,49,999.00 debited from A/c XX1234 at CROMA on 01-11-26').amount).toBe(149999);
  });

  test('HDFC email alert with gateway UPI ID', () => {
    const tx = parsed(
      'Dear Customer, Rs.450.00 has been debited from account **1234 to VPA blinkit.payu@hdfcbank BLINKIT on 01-11-26. Your UPI transaction reference number is 430512345678. If you did not authorize this transaction, please report it.',
    );
    expect(tx).toMatchObject({ amount: 450, merchant: 'Blinkit', reference: '430512345678' });
    expect(categorize(tx).category).toBe('groceries');
  });

  test('ATM withdrawal', () => {
    const tx = parsed('Rs.2000.00 withdrawn at ATM S1AW000123 from A/c XX1234 on 01-11-26. Avl Bal Rs 8000.');
    expect(tx).toMatchObject({ amount: 2000, merchant: 'Cash Withdrawal', channel: 'atm' });
  });

  test('credit is recognized as income', () => {
    const tx = parsed(
      'Rs.5000.00 credited to a/c XX1234 on 01-11-26 by a/c linked to VPA employer@hdfcbank (UPI Ref No 430512345678).',
    );
    expect(tx.kind).toBe('credit');
  });
});

describe('parseMessage: messages that are not expenses', () => {
  test.each([
    ['OTP', '123456 is your OTP for a transaction of Rs 500 at AMAZON. Do not share it with anyone.', 'otp'],
    ['offer', 'Get Rs.500 cashback on your first UPI payment! T&C apply.', 'promotion'],
    ['loan offer', 'Congrats! You are eligible for a pre-approved loan of Rs 5,00,000. Apply now.', 'promotion'],
    ['bill reminder', 'Your Airtel bill of Rs 799 is due on 05-11-26. Pay now to avoid late fee.', 'not-a-transaction'],
    ['upcoming auto-debit', 'Rs 199 will be debited from your A/c XX1234 on 05-11-26 for Netflix autopay.', 'not-a-transaction'],
    ['chat', 'See you at 7?', 'not-a-transaction'],
  ])('%s', (_, text, reason) => {
    expect(parseMessage(text)).toEqual({ ok: false, reason });
  });
});

describe('cleanMerchant', () => {
  test.each([
    ['swiggy@axisbank', 'Swiggy'],
    ['paytmqr281005050101@paytm', 'Paytm'],
    ['BIGBASKET', 'BigBasket'],
    ['VPA irctc@sbi', 'IRCTC'],
    ['Chai Point', 'Chai Point'],
  ])('%s → %s', (input, expected) => {
    expect(cleanMerchant(input)).toBe(expected);
  });
});

describe('categorize', () => {
  const tx = (merchant: string, payee?: string): ParsedTransaction => ({
    kind: 'debit',
    amount: 100,
    merchant,
    payee,
    channel: 'upi',
  });

  test.each([
    ['Swiggy', 'dining'],
    ['Zepto', 'groceries'],
    ['Uber India', 'transport'],
    ['Airtel', 'utilities'],
    ['Netflix', 'entertainment'],
    ['Amazon Prime', 'entertainment'],
    ['Amazon', 'shopping'],
    ['Apollo Pharmacy', 'health'],
    ['Acme Traders', 'other'],
  ])('%s → %s', (merchant, category) => {
    expect(categorize(tx(merchant)).category).toBe(category);
  });

  test("the user's earlier choice wins over the rules", () => {
    expect(categorize(tx('Swiggy'), { swiggy: 'groceries' })).toEqual({
      category: 'groceries',
      basis: 'learned',
    });
  });
});

test('splitMessages separates alerts by blank lines', () => {
  expect(splitMessages('Rs 1 debited\nline two\n\n\nRs 2 debited\n')).toEqual([
    'Rs 1 debited\nline two',
    'Rs 2 debited',
  ]);
});

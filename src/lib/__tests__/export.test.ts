import { describe, expect, test } from '@jest/globals';

import { expensesCsv, exportFileName } from '../export';

describe('expensesCsv', () => {
  const label = (id: string) => (id === 'food' ? 'Food & Drinks' : id);

  test('writes a header and oldest-first rows', () => {
    const csv = expensesCsv(
      [
        {
          id: '2',
          title: 'Taxi',
          category: 'travel',
          amount: 120,
          date: new Date(2026, 10, 2, 9, 5).toISOString(),
        },
        {
          id: '1',
          title: 'Lunch',
          category: 'food',
          amount: 250.5,
          date: new Date(2026, 10, 1, 13, 30).toISOString(),
        },
      ],
      label,
    );
    expect(csv.split('\r\n')).toEqual([
      'Date,Time,Title,Category,Amount,Note,Source,Reference',
      '2026-11-01,13:30,Lunch,Food & Drinks,250.50,,,',
      '2026-11-02,09:05,Taxi,travel,120.00,,,',
    ]);
  });

  test('quotes cells with commas, quotes and line breaks', () => {
    const csv = expensesCsv(
      [
        {
          id: '1',
          title: 'Rice, dal',
          category: 'food',
          amount: 80,
          date: new Date(2026, 0, 1).toISOString(),
          note: 'said "thanks"\nlater',
        },
      ],
      label,
    );
    expect(csv).toContain('"Rice, dal"');
    expect(csv).toContain('"said ""thanks""\nlater"');
  });

  test('names the file by date', () => {
    expect(exportFileName(new Date(2026, 10, 1))).toBe('finlio-expenses-2026-11-01.csv');
  });
});

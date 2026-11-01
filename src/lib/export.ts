// Turns expenses into a CSV file the user can open in Sheets or Excel.
import type { Expense } from '@/data/mock';

const HEADER = ['Date', 'Time', 'Title', 'Category', 'Amount', 'Note', 'Source', 'Reference'];

/** Quotes a cell when it holds a comma, quote or line break (RFC 4180). */
function cell(value: string | number | undefined): string {
  const text = value === undefined ? '' : String(value);
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

const pad = (n: number) => String(n).padStart(2, '0');

/** One row per expense, oldest first, with dates and times in local time. */
export function expensesCsv(items: Expense[], categoryLabel: (id: string) => string): string {
  const rows = [...items]
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((e) => {
      const d = new Date(e.date);
      return [
        `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`,
        `${pad(d.getHours())}:${pad(d.getMinutes())}`,
        e.title,
        categoryLabel(e.category),
        e.amount.toFixed(2),
        e.note,
        e.source,
        e.reference,
      ];
    });
  return [HEADER, ...rows].map((row) => row.map(cell).join(',')).join('\r\n');
}

/** A file name such as finlio-expenses-2026-11-01.csv. */
export function exportFileName(now = new Date()): string {
  return `finlio-expenses-${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}.csv`;
}

// Logging streak, modeled on Snapchat streaks: a day counts when the user
// logs money (adds an expense or checks in a no-spend day). The streak is
// the run of consecutive days ending today, or yesterday while today is
// still open.

/** Streaks are "lit" from this many days, like Snapchat's three. */
export const LIT_AFTER_DAYS = 3;

const pad = (n: number) => String(n).padStart(2, '0');

/** Local calendar day, e.g. "2026-11-01". */
export function dayKey(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function addDays(date: Date, days: number): Date {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

export type Streak = {
  /** Consecutive logged days ending today (or yesterday if today isn't logged yet). */
  count: number;
  loggedToday: boolean;
  /** Streak is alive but breaks at midnight unless today gets logged. */
  atRisk: boolean;
  lit: boolean;
  longest: number;
};

export function computeStreak(days: readonly string[], now = new Date()): Streak {
  const logged = new Set(days);
  const loggedToday = logged.has(dayKey(now));

  let count = 0;
  for (let d = loggedToday ? now : addDays(now, -1); logged.has(dayKey(d)); d = addDays(d, -1)) {
    count++;
  }

  return {
    count,
    loggedToday,
    atRisk: count > 0 && !loggedToday,
    lit: count >= LIT_AFTER_DAYS,
    longest: Math.max(count, longestRun(logged)),
  };
}

function longestRun(logged: Set<string>): number {
  let best = 0;
  for (const key of logged) {
    const [y, m, d] = key.split('-').map(Number);
    const start = new Date(y, m - 1, d);
    // Only count from the first day of each run.
    if (logged.has(dayKey(addDays(start, -1)))) continue;
    let run = 0;
    for (let day = start; logged.has(dayKey(day)); day = addDays(day, 1)) run++;
    best = Math.max(best, run);
  }
  return best;
}

/** Hours left today, for the "streak ends in 5h" warning. */
export function hoursLeftToday(now = new Date()): number {
  const midnight = new Date(now);
  midnight.setHours(24, 0, 0, 0);
  return Math.max(1, Math.ceil((midnight.getTime() - now.getTime()) / 3_600_000));
}

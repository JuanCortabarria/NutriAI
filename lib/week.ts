// Pure date helpers for weekly plans. Weeks start on Monday (spec §4).

/** Monday (00:00 local) of the week containing `date`. */
export function mondayOf(date: Date = new Date()): Date {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  const offset = (d.getDay() + 6) % 7; // 0 = Monday … 6 = Sunday
  d.setDate(d.getDate() - offset);
  return d;
}

export function addDays(date: Date, days: number): Date {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

/** Local calendar date as `YYYY-MM-DD` (matches a Postgres `date` column). */
export function toDateString(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** Index (0 = Monday … 6 = Sunday) of today within its week, or -1 if `weekStart` isn't this week. */
export function todayIndex(weekStart: Date, now: Date = new Date()): number {
  const start = mondayOf(weekStart);
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  const diff = Math.round((today.getTime() - start.getTime()) / 86_400_000);
  return diff >= 0 && diff <= 6 ? diff : -1;
}

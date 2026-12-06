export const REFERENCE_DATE = "2026-12-06";

const MS_PER_DAY = 86_400_000;

/**
 * Parses an ISO YYYY-MM-DD string into UTC midnight epoch ms.
 * Returns null if invalid.
 */
export function parseIsoDateUtc(dateStr: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    return null;
  }
  const [yearStr, monthStr, dayStr] = dateStr.split("-");
  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);
  const ms = Date.UTC(year, month - 1, day);
  const d = new Date(ms);
  if (
    Number.isNaN(ms) ||
    d.getUTCFullYear() !== year ||
    d.getUTCMonth() !== month - 1 ||
    d.getUTCDate() !== day
  ) {
    return null;
  }
  return ms;
}

/**
 * Computes integer day difference: (targetDate - baseDate) in UTC days.
 */
export function diffDaysUtc(targetDate: string, baseDate: string): number {
  const targetMs = parseIsoDateUtc(targetDate);
  const baseMs = parseIsoDateUtc(baseDate);
  if (targetMs === null || baseMs === null) {
    return 0;
  }
  return Math.round((targetMs - baseMs) / MS_PER_DAY);
}

/**
 * Adds integer days to an ISO YYYY-MM-DD date string in UTC.
 */
export function addDaysIso(baseDate: string, days: number): string {
  const baseMs = parseIsoDateUtc(baseDate);
  if (baseMs === null || !Number.isFinite(days)) {
    return baseDate;
  }
  const next = new Date(baseMs + Math.round(days) * MS_PER_DAY);
  return next.toISOString().slice(0, 10);
}

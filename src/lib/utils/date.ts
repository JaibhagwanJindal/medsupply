export const REFERENCE_DATE = "2026-12-06";

const MS_PER_DAY = 86_400_000;
const MAX_DATE_CACHE_SIZE = 512;

const parsedDateCache = new Map<string, number | null>();
const addDaysCache = new Map<string, string>();

/**
 * Parses an ISO YYYY-MM-DD string into UTC midnight epoch ms.
 * Returns null if invalid. Uses bounded memoization for repeated dataset dates.
 */
export function parseIsoDateUtc(dateStr: string): number | null {
  const cached = parsedDateCache.get(dateStr);
  if (cached !== undefined) {
    return cached;
  }

  let result: number | null = null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    const [yearStr, monthStr, dayStr] = dateStr.split("-");
    const year = Number(yearStr);
    const month = Number(monthStr);
    const day = Number(dayStr);
    const ms = Date.UTC(year, month - 1, day);
    const d = new Date(ms);
    if (
      !Number.isNaN(ms) &&
      d.getUTCFullYear() === year &&
      d.getUTCMonth() === month - 1 &&
      d.getUTCDate() === day
    ) {
      result = ms;
    }
  }

  if (parsedDateCache.size >= MAX_DATE_CACHE_SIZE) {
    parsedDateCache.clear();
  }
  parsedDateCache.set(dateStr, result);
  return result;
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
  if (!Number.isFinite(days)) {
    return baseDate;
  }
  const roundedDays = Math.round(days);
  const cacheKey = `${baseDate}|${roundedDays}`;
  const cached = addDaysCache.get(cacheKey);
  if (cached !== undefined) {
    return cached;
  }

  const baseMs = parseIsoDateUtc(baseDate);
  if (baseMs === null) {
    return baseDate;
  }

  const iso = new Date(baseMs + roundedDays * MS_PER_DAY).toISOString().slice(0, 10);
  if (addDaysCache.size >= MAX_DATE_CACHE_SIZE) {
    addDaysCache.clear();
  }
  addDaysCache.set(cacheKey, iso);
  return iso;
}

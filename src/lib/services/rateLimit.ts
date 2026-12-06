interface RateLimitEntry {
  timestamps: number[];
}

const store = new Map<string, RateLimitEntry>();
const MAX_STORE_ENTRIES = 500;

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAfterMs: number;
}

/**
 * Simple in-memory sliding-window rate limiter for API route protection.
 */
export function checkRateLimit(
  key: string,
  limit = 20,
  windowMs = 60_000,
  now = Date.now(),
): RateLimitResult {
  if (store.size > MAX_STORE_ENTRIES) {
    // Evict oldest entries to prevent unbounded memory growth
    const firstKey = store.keys().next().value;
    if (firstKey !== undefined) {
      store.delete(firstKey);
    }
  }

  const entry = store.get(key) ?? { timestamps: [] };
  const cutoff = now - windowMs;
  const recent = entry.timestamps.filter((ts) => ts > cutoff);

  if (recent.length >= limit) {
    const oldest = recent[0] ?? now;
    store.set(key, { timestamps: recent });
    return {
      allowed: false,
      remaining: 0,
      resetAfterMs: Math.max(1000, oldest + windowMs - now),
    };
  }

  recent.push(now);
  store.set(key, { timestamps: recent });
  return {
    allowed: true,
    remaining: Math.max(0, limit - recent.length),
    resetAfterMs: windowMs,
  };
}

export function resetRateLimitStore(): void {
  store.clear();
}

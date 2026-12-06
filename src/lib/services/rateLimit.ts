const store = new Map<string, number[]>();
const MAX_STORE_ENTRIES = 500;

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAfterMs: number;
}

/**
 * In-memory sliding-window rate limiter with O(1) bounded eviction and
 * in-place timestamp pruning.
 */
export function checkRateLimit(
  key: string,
  limit = 20,
  windowMs = 60_000,
  now = Date.now(),
): RateLimitResult {
  if (store.size > MAX_STORE_ENTRIES) {
    const firstKey = store.keys().next().value;
    if (firstKey !== undefined) {
      store.delete(firstKey);
    }
  }

  let timestamps = store.get(key);
  if (!timestamps) {
    timestamps = [];
    store.set(key, timestamps);
  }

  const cutoff = now - windowMs;
  while (timestamps.length > 0 && timestamps[0] <= cutoff) {
    timestamps.shift();
  }

  if (timestamps.length >= limit) {
    const oldest = timestamps[0] ?? now;
    return {
      allowed: false,
      remaining: 0,
      resetAfterMs: Math.max(1000, oldest + windowMs - now),
    };
  }

  timestamps.push(now);
  return {
    allowed: true,
    remaining: Math.max(0, limit - timestamps.length),
    resetAfterMs: windowMs,
  };
}

export function resetRateLimitStore(): void {
  store.clear();
}

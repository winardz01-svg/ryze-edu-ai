/**
 * Small in-memory rate limiter for the public /api/study endpoint.
 *
 * Why: the route spends the owner's OpenRouter key, so an open endpoint can be drained by anyone.
 *
 * Limits of this approach (be honest about them):
 *  - State lives in one server process. On serverless hosts (Vercel, etc.) each instance has its own
 *    counter, so this is a speed bump, not a hard cap. For a hard cap use a shared store (Upstash Redis, etc.).
 *  - The client address comes from proxy headers. They are only trustworthy when a proxy you control sets them.
 */

export interface RateLimiter {
  /** Records one hit for `key`. `allowed: false` means the caller should get a 429. */
  hit(key: string, now?: number): { allowed: boolean; remaining: number; retryAfterSeconds: number };
}

export function createRateLimiter(options: { limit: number; windowMs: number; maxKeys?: number }): RateLimiter {
  const { limit, windowMs, maxKeys = 5_000 } = options;
  const windows = new Map<string, { start: number; count: number }>();

  function prune(now: number) {
    for (const [key, w] of windows) if (now - w.start >= windowMs) windows.delete(key);
    // Still too big (many distinct clients inside one window): drop the oldest entries.
    for (const key of windows.keys()) {
      if (windows.size <= maxKeys) break;
      windows.delete(key);
    }
  }

  return {
    hit(key, now = Date.now()) {
      // limit <= 0 switches the limiter off.
      if (limit <= 0) return { allowed: true, remaining: Number.POSITIVE_INFINITY, retryAfterSeconds: 0 };
      if (windows.size > maxKeys) prune(now);

      const current = windows.get(key);
      if (!current || now - current.start >= windowMs) {
        windows.set(key, { start: now, count: 1 });
        return { allowed: true, remaining: limit - 1, retryAfterSeconds: 0 };
      }

      current.count += 1;
      const retryAfterSeconds = Math.max(1, Math.ceil((current.start + windowMs - now) / 1000));
      return current.count > limit
        ? { allowed: false, remaining: 0, retryAfterSeconds }
        : { allowed: true, remaining: limit - current.count, retryAfterSeconds: 0 };
    },
  };
}

/** Best-effort client identity from proxy headers. Falls back to one shared bucket. */
export function clientKey(headers: Pick<Headers, "get">): string {
  const forwarded = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || headers.get("x-real-ip")?.trim() || "unknown";
}

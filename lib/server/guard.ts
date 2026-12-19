import { NextResponse } from "next/server";
import { clientKey, createRateLimiter } from "./rateLimit";

/**
 * One shared rate limit for every AI route, so a client cannot dodge it by switching endpoints.
 * One study pack is 4 requests and each diagnosis is 1, so the default leaves room for several packs a minute.
 * Set RATE_LIMIT_PER_MINUTE=0 to switch it off (for example in local development).
 */
const configured = Number.parseInt(process.env.RATE_LIMIT_PER_MINUTE ?? "", 10);
const limiter = createRateLimiter({ limit: Number.isNaN(configured) ? 40 : configured, windowMs: 60_000 });

/** Returns a ready-made 429 response when the caller is over the limit, otherwise null. Call it before any paid work. */
export function rejectIfLimited(request: Request): NextResponse | null {
  const rate = limiter.hit(clientKey(request.headers));
  if (rate.allowed) return null;
  return NextResponse.json(
    { error: `Too many requests. Try again in ${rate.retryAfterSeconds} seconds.` },
    { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } },
  );
}

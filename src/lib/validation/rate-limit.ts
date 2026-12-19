import { AppError } from "@/lib/errors/app-error";

interface RateLimitBucket {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, RateLimitBucket>();

export function checkRateLimit(
  key: string,
  limit = 30,
  windowMs = 60_000,
): { remaining: number; resetAt: number } {
  const now = Date.now();
  const existing = buckets.get(key);

  if (!existing || now >= existing.resetAt) {
    const resetAt = now + windowMs;
    buckets.set(key, { count: 1, resetAt });
    return { remaining: limit - 1, resetAt };
  }

  if (existing.count >= limit) {
    throw new AppError(
      "RATE_LIMIT_ERROR",
      "Rate limit exceeded. Please try again shortly.",
      429,
    );
  }

  existing.count += 1;
  return { remaining: limit - existing.count, resetAt: existing.resetAt };
}

export function clearRateLimitBuckets() {
  buckets.clear();
}

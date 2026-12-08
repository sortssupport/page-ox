/**
 * Small in-memory request limiting helpers.
 *
 * These are per-process: they reset on restart and are not shared between server instances. They are
 * a first line of defence; put a shared limiter (reverse proxy, CDN/WAF, Redis) in front for more.
 */

/**
 * Best-effort client IP.
 *
 * `X-Forwarded-For` is "client, proxy1, proxy2, ..." where every proxy APPENDS the address it saw, so
 * only the entries added by your own proxies can be trusted; anything to their left may be forged by
 * the client. TRUSTED_PROXY_HOPS (default 1) is how many proxies you run in front of Next.js: the
 * address `hops` entries from the right is the one your outermost proxy recorded.
 */
export function getClientIp(request: Request): string {
  const hops = Math.max(1, Number.parseInt(process.env.TRUSTED_PROXY_HOPS ?? "1", 10) || 1);
  const forwarded = request.headers
    .get("x-forwarded-for")
    ?.split(",")
    .map((part) => part.trim())
    .filter(Boolean);
  if (forwarded && forwarded.length > 0) return forwarded[Math.max(0, forwarded.length - hops)];
  return request.headers.get("x-real-ip")?.trim() || "unknown";
}

/** Fixed-window counter: `limit` events per `windowMs` per key. */
export class RateLimiter {
  private readonly entries = new Map<string, { count: number; start: number }>();
  private readonly limit: number;
  private readonly windowMs: number;
  private readonly maxKeys: number;

  constructor(limit: number, windowMs: number, maxKeys = 5000) {
    this.limit = limit;
    this.windowMs = windowMs;
    this.maxKeys = maxKeys;
  }

  /** True when the key has already used its allowance in the current window. */
  isLimited(key: string, now = Date.now()): boolean {
    const entry = this.entries.get(key);
    if (!entry) return false;
    if (now - entry.start > this.windowMs) {
      this.entries.delete(key);
      return false;
    }
    return entry.count >= this.limit;
  }

  /** Count one event. Returns true when the key is now over its allowance. */
  hit(key: string, now = Date.now()): boolean {
    const entry = this.entries.get(key);
    if (!entry || now - entry.start > this.windowMs) this.entries.set(key, { count: 1, start: now });
    else entry.count += 1;
    if (this.entries.size > this.maxKeys) this.prune(now);
    return (this.entries.get(key)?.count ?? 0) > this.limit;
  }

  reset(key: string): void {
    this.entries.delete(key);
  }

  /** Seconds until the key's window ends (for Retry-After). */
  retryAfterSeconds(key: string, now = Date.now()): number {
    const entry = this.entries.get(key);
    if (!entry) return 0;
    return Math.max(1, Math.ceil((entry.start + this.windowMs - now) / 1000));
  }

  private prune(now: number): void {
    for (const [k, v] of this.entries) if (now - v.start > this.windowMs) this.entries.delete(k);
    // Still too many keys (e.g. a flood of distinct IPs): drop the oldest.
    while (this.entries.size > this.maxKeys) {
      const oldest = this.entries.keys().next().value;
      if (oldest === undefined) break;
      this.entries.delete(oldest);
    }
  }
}

/** Limits how many async jobs run at once, with a bounded wait queue. */
export class ConcurrencyLimiter {
  private active = 0;
  private readonly waiting: (() => void)[] = [];
  private readonly maxActive: number;
  private readonly maxQueued: number;

  constructor(maxActive: number, maxQueued: number) {
    this.maxActive = maxActive;
    this.maxQueued = maxQueued;
  }

  /** Run `job` when a slot is free. Returns null (without running) when the queue is full. */
  async run<T>(job: () => Promise<T>): Promise<{ value: T } | null> {
    if (this.active >= this.maxActive) {
      if (this.waiting.length >= this.maxQueued) return null;
      await new Promise<void>((resolve) => this.waiting.push(resolve));
    } else {
      this.active += 1;
    }
    try {
      return { value: await job() };
    } finally {
      const next = this.waiting.shift();
      if (next) next(); // hand the slot straight to the next waiter
      else this.active -= 1;
    }
  }
}

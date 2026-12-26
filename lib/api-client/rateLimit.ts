// A 429 without a usable Retry-After still means "wait"; this is the shortest
// honest default. The server may cap its own window higher.
const DEFAULT_RETRY_AFTER_SECONDS = 30;
const MAX_RETRY_AFTER_SECONDS = 300;

/** The short wait the server asked for after a 429. */
export interface ApiRateLimit {
  retryAfterSeconds: number;
}

export function parseRetryAfter(value: string | null, now = Date.now()): number {
  const clamp = (seconds: number) =>
    Math.min(MAX_RETRY_AFTER_SECONDS, Math.max(1, Math.ceil(seconds)));
  if (!value) return DEFAULT_RETRY_AFTER_SECONDS;
  const seconds = Number(value);
  if (Number.isFinite(seconds) && seconds >= 0) return clamp(seconds);
  const at = Date.parse(value);
  if (Number.isFinite(at)) return clamp((at - now) / 1000);
  return DEFAULT_RETRY_AFTER_SECONDS;
}

/**
 * Page-scoped rate-limit tracker: the same endpoint must succeed before the
 * notice clears, so a healthy background request cannot hide a blocked list.
 * The server's Retry-After window also clears it automatically.
 */
export class RateLimitTracker {
  private readonly listeners = new Set<(limit: ApiRateLimit | null) => void>();
  private current: ApiRateLimit | null = null;
  private blockedPath: string | null = null;
  private expiry: ReturnType<typeof setTimeout> | null = null;

  public isLimited(path: string): boolean {
    return this.current !== null && this.blockedPath === path.split('?')[0];
  }

  public subscribe(listener: ((limit: ApiRateLimit | null) => void) | null): () => void {
    if (!listener) {
      this.listeners.clear();
      return () => undefined;
    }
    this.listeners.add(listener);
    listener(this.current);
    return () => this.listeners.delete(listener);
  }

  public report(path: string, retryAfter: string | null): void {
    const retryAfterSeconds = parseRetryAfter(retryAfter);
    this.current = { retryAfterSeconds };
    this.blockedPath = path.split('?')[0];
    if (this.expiry) clearTimeout(this.expiry);
    this.expiry = setTimeout(() => {
      this.expiry = null;
      this.current = null;
      this.blockedPath = null;
      this.notify();
    }, retryAfterSeconds * 1000);
    this.notify();
  }

  /** A successful request to the blocked endpoint proves the wait is over. */
  public clear(path: string): void {
    if (!this.current || this.blockedPath !== path.split('?')[0]) return;
    if (this.expiry) clearTimeout(this.expiry);
    this.expiry = null;
    this.current = null;
    this.blockedPath = null;
    this.notify();
  }

  private notify(): void {
    for (const listener of [...this.listeners]) listener(this.current);
  }
}

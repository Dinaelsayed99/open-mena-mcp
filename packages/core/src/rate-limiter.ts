import { McpToolError } from "./errors.js";

export interface RateLimiterOptions {
  /** Maximum burst size (bucket capacity). */
  capacity: number;
  /** Tokens added per second. */
  refillPerSecond: number;
  /** Injectable clock in ms, for tests. */
  now?: () => number;
}

/** Token bucket rate limiter. */
export class RateLimiter {
  private tokens: number;
  private last: number;
  private readonly capacity: number;
  private readonly refillPerSecond: number;
  private readonly now: () => number;

  constructor(options: RateLimiterOptions) {
    if (options.capacity <= 0 || options.refillPerSecond <= 0) {
      throw new McpToolError("INVALID_INPUT", "capacity and refillPerSecond must be positive");
    }
    this.capacity = options.capacity;
    this.refillPerSecond = options.refillPerSecond;
    this.now = options.now ?? Date.now;
    this.tokens = options.capacity;
    this.last = this.now();
  }

  private refill(): void {
    const t = this.now();
    const elapsed = Math.max(0, t - this.last) / 1000;
    this.tokens = Math.min(this.capacity, this.tokens + elapsed * this.refillPerSecond);
    this.last = t;
  }

  /** Take a token if available. Returns false when limited. */
  tryAcquire(): boolean {
    this.refill();
    if (this.tokens >= 1) {
      this.tokens -= 1;
      return true;
    }
    return false;
  }

  /** Milliseconds until the next token is available (0 if available now). */
  msUntilAvailable(): number {
    this.refill();
    if (this.tokens >= 1) return 0;
    return Math.ceil(((1 - this.tokens) / this.refillPerSecond) * 1000);
  }

  /** Take a token or throw a RATE_LIMITED error. */
  acquireOrThrow(): void {
    if (!this.tryAcquire()) {
      throw new McpToolError("RATE_LIMITED", "Local rate limit exceeded", {
        details: { retryAfterMs: this.msUntilAvailable() },
      });
    }
  }
}

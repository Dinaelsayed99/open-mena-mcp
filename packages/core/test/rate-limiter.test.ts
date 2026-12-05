import { describe, expect, it } from "vitest";
import { McpToolError, RateLimiter } from "../src/index.js";

describe("RateLimiter", () => {
  it("allows a burst then limits, then refills", () => {
    let t = 0;
    const rl = new RateLimiter({ capacity: 2, refillPerSecond: 1, now: () => t });
    expect(rl.tryAcquire()).toBe(true);
    expect(rl.tryAcquire()).toBe(true);
    expect(rl.tryAcquire()).toBe(false);
    expect(rl.msUntilAvailable()).toBe(1000);
    t = 1000;
    expect(rl.tryAcquire()).toBe(true);
    expect(rl.tryAcquire()).toBe(false);
  });

  it("never exceeds capacity", () => {
    let t = 0;
    const rl = new RateLimiter({ capacity: 1, refillPerSecond: 10, now: () => t });
    t = 100000;
    expect(rl.tryAcquire()).toBe(true);
    expect(rl.tryAcquire()).toBe(false);
  });

  it("acquireOrThrow throws RATE_LIMITED", () => {
    const rl = new RateLimiter({ capacity: 1, refillPerSecond: 1, now: () => 0 });
    rl.acquireOrThrow();
    try {
      rl.acquireOrThrow();
      expect.unreachable();
    } catch (e) {
      expect((e as McpToolError).code).toBe("RATE_LIMITED");
    }
  });

  it("rejects bad options", () => {
    expect(() => new RateLimiter({ capacity: 0, refillPerSecond: 1 })).toThrow(McpToolError);
  });
});

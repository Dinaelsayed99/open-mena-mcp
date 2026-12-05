import { describe, expect, it } from "vitest";
import { z } from "zod";
import {
  McpToolError,
  createLogger,
  isoDate,
  parseInput,
  redact,
  requireEnv,
} from "../src/index.js";

describe("logger", () => {
  it("writes JSON lines, filters by level and redacts secrets", () => {
    const lines: string[] = [];
    const log = createLogger({
      level: "info",
      name: "svc",
      write: (l) => lines.push(l),
      now: () => new Date("2026-01-01T00:00:00Z"),
    });
    log.debug("hidden");
    log.child("http").info("req", { apiKey: "abc", nested: { Authorization: "Bearer x" }, ok: 1 });
    expect(lines).toHaveLength(1);
    expect(JSON.parse(lines[0] ?? "{}")).toEqual({
      time: "2026-01-01T00:00:00.000Z",
      level: "info",
      logger: "svc.http",
      msg: "req",
      apiKey: "[REDACTED]",
      nested: { Authorization: "[REDACTED]" },
      ok: 1,
    });
  });

  it("redact handles arrays and primitives", () => {
    expect(redact([{ password: "p" }, 1])).toEqual([{ password: "[REDACTED]" }, 1]);
    expect(redact("s")).toBe("s");
  });
});

describe("zod helpers", () => {
  it("parseInput returns data or throws INVALID_INPUT", () => {
    const schema = z.object({ date: isoDate });
    expect(parseInput(schema, { date: "2026-12-05" })).toEqual({ date: "2026-12-05" });
    try {
      parseInput(schema, { date: "05/12/2026" });
      expect.unreachable();
    } catch (e) {
      expect((e as McpToolError).code).toBe("INVALID_INPUT");
      expect((e as McpToolError).message).toContain("date");
    }
  });

  it("requireEnv throws AUTH_MISSING", () => {
    expect(requireEnv("X", { X: "v" })).toBe("v");
    expect(() => requireEnv("X", {})).toThrow(/AUTH_MISSING|Missing required/);
  });
});

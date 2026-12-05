import { describe, expect, it } from "vitest";
import {
  McpToolError,
  codeFromHttpStatus,
  toMcpToolError,
  toolError,
  toolOk,
  wrapTool,
} from "../src/index.js";

describe("errors", () => {
  it("maps http status to codes", () => {
    expect(codeFromHttpStatus(401)).toBe("AUTH_FAILED");
    expect(codeFromHttpStatus(404)).toBe("NOT_FOUND");
    expect(codeFromHttpStatus(429)).toBe("RATE_LIMITED");
    expect(codeFromHttpStatus(422)).toBe("INVALID_INPUT");
    expect(codeFromHttpStatus(500)).toBe("UPSTREAM_ERROR");
  });

  it("wraps unknown errors as INTERNAL", () => {
    expect(toMcpToolError(new Error("boom")).code).toBe("INTERNAL");
    expect(toMcpToolError("x").message).toBe("Unknown error");
    const e = new McpToolError("NOT_FOUND", "nope");
    expect(toMcpToolError(e)).toBe(e);
  });

  it("builds ok and error results", () => {
    expect(toolOk({ a: 1 }).content[0]?.text).toContain('"a": 1');
    const r = toolError(new McpToolError("RATE_LIMITED", "slow", { status: 429 }));
    expect(r.isError).toBe(true);
    expect(JSON.parse(r.content[0]?.text ?? "{}")).toEqual({
      code: "RATE_LIMITED",
      message: "slow",
      status: 429,
    });
  });

  it("wrapTool converts thrown errors", async () => {
    const ok = await wrapTool(async (n: number) => n + 1)(1);
    expect(ok.content[0]?.text).toBe("2");
    const bad = await wrapTool(() => {
      throw new McpToolError("NOT_FOUND", "gone");
    })(undefined);
    expect(bad.isError).toBe(true);
  });
});

import { McpToolError } from "@open-mena-mcp/core";
import { describe, expect, it } from "vitest";

import { DEFAULT_BASE_URL, DEFAULT_TIMEOUT_MS, readConfig } from "./config.js";

describe("readConfig", () => {
  it("requires BOSTA_API_KEY", () => {
    expect(() => readConfig({})).toThrow(McpToolError);
    try {
      readConfig({});
    } catch (error) {
      expect((error as McpToolError).code).toBe("AUTH_MISSING");
    }
  });

  it("uses the documented defaults", () => {
    const config = readConfig({ BOSTA_API_KEY: "key-123" });
    expect(config.apiKey).toBe("key-123");
    expect(config.baseUrl).toBe(DEFAULT_BASE_URL);
    expect(config.authPrefix).toBe("");
    expect(config.timeoutMs).toBe(DEFAULT_TIMEOUT_MS);
  });

  it("strips trailing slashes from the base URL", () => {
    const config = readConfig({
      BOSTA_API_KEY: "k",
      BOSTA_BASE_URL: "https://example.test/api/v2//",
    });
    expect(config.baseUrl).toBe("https://example.test/api/v2");
  });

  it("rejects a base URL that is not http(s)", () => {
    expect(() => readConfig({ BOSTA_API_KEY: "k", BOSTA_BASE_URL: "example.test/api" })).toThrow(
      /must start with http/u,
    );
  });

  it("rejects a bad timeout", () => {
    expect(() => readConfig({ BOSTA_API_KEY: "k", BOSTA_TIMEOUT_MS: "0" })).toThrow(
      /positive integer/u,
    );
    expect(() => readConfig({ BOSTA_API_KEY: "k", BOSTA_TIMEOUT_MS: "soon" })).toThrow(
      /positive integer/u,
    );
  });

  it("accepts an auth prefix and a custom timeout", () => {
    const config = readConfig({
      BOSTA_API_KEY: "k",
      BOSTA_AUTH_PREFIX: "Bearer ",
      BOSTA_TIMEOUT_MS: "5000",
    });
    expect(config.authPrefix).toBe("Bearer ");
    expect(config.timeoutMs).toBe(5000);
  });
});

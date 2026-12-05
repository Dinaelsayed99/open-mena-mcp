/**
 * Runtime configuration for the Bosta client.
 *
 * The API key is read from the environment only. It is never written to a log, an
 * error message or a tool result: the client sends it in the Authorization header and
 * nothing else in this package touches it.
 */

import { McpToolError, requireEnv } from "@open-mena-mcp/core";

/** Bosta v2 base URL. The OpenAPI document lists http, but http redirects (308) to https. */
export const DEFAULT_BASE_URL = "https://app.bosta.co/api/v2";
export const DEFAULT_TIMEOUT_MS = 15_000;

export interface BostaConfig {
  /** Bosta API key, sent verbatim in the Authorization header. */
  apiKey: string;
  /** Base URL without a trailing slash, for example https://app.bosta.co/api/v2 */
  baseUrl: string;
  /** Optional prefix put before the key, for example "Bearer " on accounts that expect it. */
  authPrefix: string;
  /** Per-request timeout in milliseconds. */
  timeoutMs: number;
}

function readTimeout(raw: string | undefined): number {
  if (raw === undefined || raw.trim() === "") return DEFAULT_TIMEOUT_MS;
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    throw new McpToolError("INVALID_INPUT", "BOSTA_TIMEOUT_MS must be a positive integer");
  }
  return parsed;
}

function readBaseUrl(raw: string | undefined): string {
  const value = (raw ?? DEFAULT_BASE_URL).trim().replace(/\/+$/u, "");
  if (!/^https?:\/\//u.test(value)) {
    throw new McpToolError("INVALID_INPUT", "BOSTA_BASE_URL must start with http:// or https://");
  }
  return value;
}

/** Read the client configuration from the environment, throwing AUTH_MISSING without a key. */
export function readConfig(env: Record<string, string | undefined> = process.env): BostaConfig {
  const apiKey = requireEnv("BOSTA_API_KEY", env).trim();
  if (apiKey === "") {
    throw new McpToolError("AUTH_MISSING", "BOSTA_API_KEY is set but empty");
  }
  return {
    apiKey,
    baseUrl: readBaseUrl(env.BOSTA_BASE_URL),
    authPrefix: env.BOSTA_AUTH_PREFIX ?? "",
    timeoutMs: readTimeout(env.BOSTA_TIMEOUT_MS),
  };
}

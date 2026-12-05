/**
 * Minimal Bosta v2 HTTP client.
 *
 * Every request goes through `BostaClient.request`, which keeps the transport in one
 * place: tests replace `fetch` with a stub, so the suite makes no live network call and
 * needs no API key.
 */

import { McpToolError, codeFromHttpStatus } from "@open-mena-mcp/core";

import type { BostaConfig } from "./config.js";

export type HttpMethod = "GET" | "POST";

export interface RequestInitLike {
  method: string;
  headers: Record<string, string>;
  body?: string;
  signal?: AbortSignal;
}

export interface ResponseLike {
  ok: boolean;
  status: number;
  text(): Promise<string>;
}

/** The slice of fetch this client needs, so tests can pass a plain function. */
export type FetchLike = (url: string, init: RequestInitLike) => Promise<ResponseLike>;

export interface RequestOptions {
  /** Query parameters; undefined values are dropped. */
  query?: Record<string, string | number | boolean | undefined>;
  /** JSON request body. */
  body?: unknown;
}

interface BostaEnvelope {
  success?: unknown;
  message?: unknown;
  errorCode?: unknown;
  data?: unknown;
}

function asEnvelope(value: unknown): BostaEnvelope | null {
  return typeof value === "object" && value !== null ? value : null;
}

function parseJson(text: string): unknown {
  if (text.trim() === "") return null;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return undefined;
  }
}

function bostaError(status: number, payload: unknown): McpToolError {
  const envelope = asEnvelope(payload);
  const message =
    typeof envelope?.message === "string" && envelope.message !== ""
      ? envelope.message
      : `Bosta API returned HTTP ${String(status)}`;
  const details: Record<string, unknown> = { status };
  if (envelope?.errorCode !== undefined) details.errorCode = envelope.errorCode;
  return new McpToolError(codeFromHttpStatus(status), message, { status, details });
}

export class BostaClient {
  private readonly config: BostaConfig;
  private readonly fetchImpl: FetchLike;

  constructor(config: BostaConfig, fetchImpl: FetchLike = fetch) {
    this.config = config;
    this.fetchImpl = fetchImpl;
  }

  /** Send a request and return the parsed JSON body of a successful response. */
  async request(method: HttpMethod, path: string, options: RequestOptions = {}): Promise<unknown> {
    const url = new URL(this.config.baseUrl + path);
    for (const [key, value] of Object.entries(options.query ?? {})) {
      if (value === undefined) continue;
      url.searchParams.set(key, String(value));
    }

    const headers: Record<string, string> = {
      accept: "application/json",
      authorization: this.config.authPrefix + this.config.apiKey,
    };
    const init: RequestInitLike = {
      method,
      headers,
      signal: AbortSignal.timeout(this.config.timeoutMs),
    };
    if (options.body !== undefined) {
      headers["content-type"] = "application/json";
      init.body = JSON.stringify(options.body);
    }

    let response: ResponseLike;
    try {
      response = await this.fetchImpl(url.toString(), init);
    } catch (error) {
      const name = error instanceof Error ? error.name : "";
      if (name === "TimeoutError" || name === "AbortError") {
        throw new McpToolError(
          "TIMEOUT",
          `The Bosta API did not answer within ${String(this.config.timeoutMs)} ms`,
          { cause: error },
        );
      }
      const reason = error instanceof Error ? error.message : String(error);
      throw new McpToolError("UPSTREAM_ERROR", `Could not reach the Bosta API: ${reason}`, {
        cause: error,
      });
    }

    const payload = parseJson(await response.text());

    if (!response.ok) throw bostaError(response.status, payload);
    if (payload === undefined) {
      throw new McpToolError("UPSTREAM_ERROR", "The Bosta API returned a non-JSON response", {
        status: response.status,
      });
    }
    const envelope = asEnvelope(payload);
    if (envelope !== null && envelope.success === false) throw bostaError(response.status, payload);
    return payload;
  }
}

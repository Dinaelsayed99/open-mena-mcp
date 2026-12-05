import { McpToolError, RateLimiter, codeFromHttpStatus } from "@open-mena-mcp/core";

/** Base URL of the AlAdhan API v1, per https://aladhan.com/prayer-times-api */
export const ALADHAN_BASE_URL = "https://api.aladhan.com/v1";

export interface AladhanClientOptions {
  baseUrl?: string;
  limiter?: RateLimiter;
  /** Injectable fetch so tests can mock HTTP without any network. */
  fetchImpl?: typeof fetch;
}

/** Every AlAdhan API response is a { code, status, data } envelope. */
interface ApiEnvelope {
  code: number;
  status: string;
  data: unknown;
}

function asEnvelope(body: unknown): ApiEnvelope | undefined {
  if (typeof body !== "object" || body === null) return undefined;
  const candidate = body as { code?: unknown; status?: unknown };
  if (typeof candidate.code !== "number" || typeof candidate.status !== "string") {
    return undefined;
  }
  return body as ApiEnvelope;
}

function apiErrorMessage(body: unknown, fallback: string): string {
  const envelope = asEnvelope(body);
  if (envelope !== undefined && typeof envelope.data === "string") {
    return envelope.data;
  }
  return fallback;
}

/** Minimal HTTP client for the AlAdhan API with a polite local rate limit. */
export class AladhanClient {
  private readonly baseUrl: string;
  private readonly limiter: RateLimiter;
  private readonly fetchImpl: typeof fetch;

  constructor(options: AladhanClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? ALADHAN_BASE_URL;
    this.limiter = options.limiter ?? new RateLimiter({ capacity: 10, refillPerSecond: 2 });
    this.fetchImpl = options.fetchImpl ?? fetch;
  }

  /**
   * GET {baseUrl}{path}?{params} and unwrap the data field of the envelope.
   * Throws McpToolError on HTTP errors and on non-200 envelope codes.
   */
  async get(path: string, params: Record<string, string> = {}): Promise<unknown> {
    if (!this.limiter.tryAcquire()) {
      throw new McpToolError("RATE_LIMITED", "Local rate limit reached; retry in a moment.");
    }
    const query = new URLSearchParams(params).toString();
    const url = this.baseUrl + path + (query.length > 0 ? "?" + query : "");
    const response = await this.fetchImpl(url, { headers: { accept: "application/json" } });
    const body: unknown = await response.json().catch(() => undefined);
    if (!response.ok) {
      throw new McpToolError(
        codeFromHttpStatus(response.status),
        apiErrorMessage(body, "AlAdhan API responded with HTTP " + String(response.status)),
        { status: response.status, details: body },
      );
    }
    const envelope = asEnvelope(body);
    if (envelope === undefined) {
      throw new McpToolError("UPSTREAM_ERROR", "Unexpected response shape from the AlAdhan API", {
        details: body,
      });
    }
    if (envelope.code !== 200) {
      throw new McpToolError("UPSTREAM_ERROR", apiErrorMessage(body, "AlAdhan API error"), {
        status: envelope.code,
        details: body,
      });
    }
    return envelope.data;
  }
}

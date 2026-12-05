import {
  McpToolError,
  RateLimiter,
  codeFromHttpStatus,
  requireEnv,
  type McpErrorCode,
} from "@open-mena-mcp/core";

/** Base URL of the Moyasar API v1, per https://docs.moyasar.com/api/api-introduction */
export const MOYASAR_BASE_URL = "https://api.moyasar.com/v1";

/** Environment variable holding the secret key (the HTTP Basic username). */
export const MOYASAR_SECRET_KEY_ENV = "MOYASAR_SECRET_KEY";

export interface MoyasarClientOptions {
  /** Secret key. When omitted it is read from MOYASAR_SECRET_KEY at call time. */
  secretKey?: string;
  baseUrl?: string;
  limiter?: RateLimiter;
  /** Injectable fetch so tests can mock HTTP without any network. */
  fetchImpl?: typeof fetch;
}

/**
 * Error types documented at https://docs.moyasar.com/api/errors.
 * Anything not listed here falls back to the HTTP status code.
 */
export function codeFromErrorType(type: string): McpErrorCode | undefined {
  switch (type) {
    case "validation_error":
    case "invalid_request_error":
    case "invalid_request":
    case "used_given_id":
      return "INVALID_INPUT";
    case "authentication_error":
      return "AUTH_FAILED";
    case "record_not_found":
      return "NOT_FOUND";
    case "rate_limit_error":
      return "RATE_LIMITED";
    case "account_inactive_error":
    case "api_error":
      return "UPSTREAM_ERROR";
    default:
      return undefined;
  }
}

/** Pull { type, message } out of a Moyasar error body without trusting its shape. */
function errorParts(body: unknown): { type?: string; message?: string } {
  if (typeof body !== "object" || body === null) return {};
  const candidate = body as { type?: unknown; message?: unknown };
  const parts: { type?: string; message?: string } = {};
  if (typeof candidate.type === "string") parts.type = candidate.type;
  if (typeof candidate.message === "string") parts.message = candidate.message;
  return parts;
}

export interface MoyasarRequestOptions {
  query?: Record<string, string>;
  body?: unknown;
}

/**
 * Minimal HTTP client for the Moyasar API.
 *
 * Authentication is HTTP Basic with the secret key as the username and an empty
 * password (https://docs.moyasar.com/api/authentication). The key is never put
 * in a URL, a log line or an error message.
 */
export class MoyasarClient {
  private readonly baseUrl: string;
  private readonly limiter: RateLimiter;
  private readonly fetchImpl: typeof fetch;
  private readonly explicitKey: string | undefined;

  constructor(options: MoyasarClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? MOYASAR_BASE_URL;
    this.limiter = options.limiter ?? new RateLimiter({ capacity: 10, refillPerSecond: 2 });
    this.fetchImpl = options.fetchImpl ?? fetch;
    this.explicitKey = options.secretKey;
  }

  /** Resolved lazily so the server can start and list tools without a key. */
  private secretKey(): string {
    if (this.explicitKey !== undefined && this.explicitKey.length > 0) return this.explicitKey;
    return requireEnv(MOYASAR_SECRET_KEY_ENV);
  }

  private authorizationHeader(key: string): string {
    // Basic auth: username = secret key, password = empty string.
    return "Basic " + Buffer.from(key + ":", "utf8").toString("base64");
  }

  /** Perform one request and return the parsed JSON body (or undefined for an empty body). */
  async request(
    method: "GET" | "POST",
    path: string,
    options: MoyasarRequestOptions = {},
  ): Promise<unknown> {
    const key = this.secretKey();
    if (!this.limiter.tryAcquire()) {
      throw new McpToolError("RATE_LIMITED", "Local rate limit reached; retry in a moment.");
    }

    const query = new URLSearchParams(options.query ?? {}).toString();
    const url = this.baseUrl + path + (query.length > 0 ? "?" + query : "");

    const headers: Record<string, string> = {
      accept: "application/json",
      authorization: this.authorizationHeader(key),
    };
    const init: RequestInit = { method, headers };
    if (options.body !== undefined) {
      headers["content-type"] = "application/json";
      init.body = JSON.stringify(options.body);
    }

    let response: Response;
    try {
      response = await this.fetchImpl(url, init);
    } catch (err) {
      throw new McpToolError("UPSTREAM_ERROR", "Network error talking to the Moyasar API", {
        cause: err,
      });
    }

    const text = await response.text();
    let body: unknown;
    if (text.length > 0) {
      try {
        body = JSON.parse(text);
      } catch {
        body = undefined;
      }
    }

    if (!response.ok) {
      const parts = errorParts(body);
      const code =
        (parts.type !== undefined ? codeFromErrorType(parts.type) : undefined) ??
        codeFromHttpStatus(response.status);
      const message = parts.message ?? "Moyasar API responded with HTTP " + String(response.status);
      throw new McpToolError(code, message, { status: response.status, details: body });
    }

    return body;
  }

  get(path: string, query?: Record<string, string>): Promise<unknown> {
    return this.request("GET", path, query === undefined ? {} : { query });
  }

  post(path: string, body: unknown): Promise<unknown> {
    return this.request("POST", path, { body });
  }
}

import { McpToolError, RateLimiter, codeFromHttpStatus } from "@open-mena-mcp/core";

export const BAHRAIN_BASE_URL = "https://data.gov.bh/api/explore/v2.1/catalog/datasets";
const MAX_BYTES = 1024 * 1024;
const TIMEOUT_MS = 10_000;

type Query = Record<string, string | number | boolean | undefined>;
type Format = "json" | "jsonl" | "csv";

export interface BahrainClientOptions {
  fetchImpl?: typeof fetch;
  limiter?: RateLimiter;
}

/** A row limit alone cannot bound a dataset with large text or geometry fields. */
async function readText(response: Response, format: Format): Promise<string> {
  if (!response.body) throw new McpToolError("UPSTREAM_ERROR", "Missing response body.");
  const reader = response.body.getReader();
  // Bahrain CSV starts with a UTF-8 BOM. Keep it in raw text exports.
  const decoder = new TextDecoder("utf-8", { fatal: true, ignoreBOM: format !== "json" });
  let size = 0;
  let text = "";
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return text + decoder.decode();
      size += value.byteLength;
      if (size > MAX_BYTES) {
        throw new McpToolError(
          "UPSTREAM_ERROR",
          "Response exceeds 1 MiB. Select fewer fields or rows.",
        );
      }
      text += decoder.decode(value, { stream: true });
    }
  } finally {
    await reader.cancel().catch(() => undefined);
  }
}

export class BahrainClient {
  private readonly fetchImpl: typeof fetch;
  private readonly limiter: RateLimiter;

  constructor(options: BahrainClientOptions = {}) {
    this.fetchImpl = options.fetchImpl ?? fetch;
    this.limiter = options.limiter ?? new RateLimiter({ capacity: 5, refillPerSecond: 1 });
  }

  async get(suffix: string, query: Query, format: Format = "json"): Promise<unknown> {
    const url = new URL(BAHRAIN_BASE_URL + suffix);
    for (const [name, value] of Object.entries(query)) {
      if (value !== undefined) url.searchParams.set(name, String(value));
    }
    this.limiter.acquireOrThrow();
    const signal = AbortSignal.timeout(TIMEOUT_MS);
    try {
      const response = await this.fetchImpl(url, {
        method: "GET",
        headers: { accept: format === "csv" ? "text/csv" : "application/json" },
        credentials: "omit",
        redirect: "error",
        signal,
      });
      if (!response.ok) {
        const status = response.status;
        await response.body?.cancel().catch(() => undefined);
        throw new McpToolError(
          codeFromHttpStatus(status),
          "Bahrain Open Data returned HTTP " + status,
          {
            status,
          },
        );
      }
      const text = await readText(response, format);
      // The portal also labels line-delimited JSON as application/json.
      return format === "json" ? (JSON.parse(text) as unknown) : text;
    } catch (error) {
      if (error instanceof McpToolError) throw error;
      if (signal.aborted || (error instanceof Error && error.name === "TimeoutError")) {
        throw new McpToolError("TIMEOUT", "Bahrain Open Data did not respond within 10 seconds.");
      }
      throw new McpToolError("UPSTREAM_ERROR", "Could not read a Bahrain Open Data response.");
    }
  }
}

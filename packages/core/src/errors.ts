/** Error codes shared by all open-mena-mcp servers. */
export type McpErrorCode =
  | "INVALID_INPUT"
  | "AUTH_MISSING"
  | "AUTH_FAILED"
  | "NOT_FOUND"
  | "RATE_LIMITED"
  | "UPSTREAM_ERROR"
  | "TIMEOUT"
  | "INTERNAL";

export class McpToolError extends Error {
  readonly code: McpErrorCode;
  readonly status?: number;
  readonly details?: unknown;

  constructor(
    code: McpErrorCode,
    message: string,
    options: { status?: number; details?: unknown; cause?: unknown } = {},
  ) {
    super(message, options.cause === undefined ? undefined : { cause: options.cause });
    this.name = "McpToolError";
    this.code = code;
    if (options.status !== undefined) this.status = options.status;
    if (options.details !== undefined) this.details = options.details;
  }
}

/** Shape of an MCP tool result (compatible with the official SDK's CallToolResult). */
export interface ToolResult {
  [key: string]: unknown;
  content: { type: "text"; text: string }[];
  isError?: boolean;
}

/** Map an HTTP status code to an error code. */
export function codeFromHttpStatus(status: number): McpErrorCode {
  if (status === 401 || status === 403) return "AUTH_FAILED";
  if (status === 404) return "NOT_FOUND";
  if (status === 429) return "RATE_LIMITED";
  if (status === 400 || status === 422) return "INVALID_INPUT";
  if (status === 408 || status === 504) return "TIMEOUT";
  return "UPSTREAM_ERROR";
}

/** Convert anything thrown into an McpToolError. Never leaks stack traces. */
export function toMcpToolError(err: unknown): McpToolError {
  if (err instanceof McpToolError) return err;
  if (err instanceof Error) {
    return new McpToolError("INTERNAL", err.message, { cause: err });
  }
  return new McpToolError("INTERNAL", "Unknown error", { details: String(err) });
}

/** Build a successful tool result from JSON-serialisable data. */
export function toolOk(data: unknown): ToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data, null, 2);
  return { content: [{ type: "text", text }] };
}

/** Build an error tool result for the MCP client. */
export function toolError(err: unknown): ToolResult {
  const e = toMcpToolError(err);
  const payload: Record<string, unknown> = { code: e.code, message: e.message };
  if (e.status !== undefined) payload.status = e.status;
  return { isError: true, content: [{ type: "text", text: JSON.stringify(payload) }] };
}

/** Wrap a tool handler so thrown errors become MCP error results. */
export function wrapTool<A>(handler: (args: A) => Promise<unknown> | unknown) {
  return async (args: A): Promise<ToolResult> => {
    try {
      return toolOk(await handler(args));
    } catch (err) {
      return toolError(err);
    }
  };
}

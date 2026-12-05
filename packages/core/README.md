# @open-mena-mcp/core

Shared building blocks for the open-mena-mcp servers: error handling, a token-bucket rate limiter, a structured logger (writes to stderr, redacts secrets) and Zod helpers.

```ts
import { McpToolError, wrapTool, createLogger, RateLimiter, parseInput } from "@open-mena-mcp/core";
```

- `McpToolError`, `toolOk`, `toolError`, `wrapTool`: turn thrown errors into MCP tool results with stable error codes.
- `RateLimiter`: local token bucket (`tryAcquire`, `acquireOrThrow`).
- `createLogger`: JSON-lines logger on stderr so stdout stays clean for the stdio MCP transport.
- `parseInput`, `isoDate`, `requireEnv`: Zod helpers with readable `INVALID_INPUT` and `AUTH_MISSING` errors.

Requires Node.js 20 or newer. MIT licensed. Part of [open-mena-mcp](https://github.com/Dinaelsayed99/open-mena-mcp).

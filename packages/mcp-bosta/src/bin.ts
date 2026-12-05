#!/usr/bin/env node
/**
 * stdio entrypoint for @open-mena-mcp/bosta.
 *
 * Nothing may be written to stdout except MCP protocol frames, so all logging goes to
 * stderr through the core structured logger. The API key is never logged.
 */

import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { createLogger, type LogLevel } from "@open-mena-mcp/core";

import { SERVER_NAME, SERVER_VERSION, createServer, describeTarget } from "./server.js";

async function main(): Promise<void> {
  const level: LogLevel = process.env.LOG_LEVEL === "debug" ? "debug" : "info";
  const logger = createLogger({ name: "bosta", level });

  if (process.env.BOSTA_API_KEY === undefined || process.env.BOSTA_API_KEY.trim() === "") {
    logger.warn("BOSTA_API_KEY is not set: tool calls will fail with AUTH_MISSING", {
      hint: "Create a key in the Bosta dashboard under Settings > API Integration.",
    });
  }

  const server = createServer();
  const transport = new StdioServerTransport();
  await server.connect(transport);

  logger.info("MCP server running on stdio", {
    server: SERVER_NAME,
    version: SERVER_VERSION,
    api: describeTarget(),
  });
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  process.stderr.write(`Failed to start ${SERVER_NAME}: ${message}\n`);
  process.exit(1);
});

#!/usr/bin/env node
/**
 * stdio entrypoint for @open-mena-mcp/arabic-tools.
 *
 * Nothing may be written to stdout except MCP protocol frames, so all logging goes
 * to stderr through the core structured logger.
 */

import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { createLogger, type LogLevel } from "@open-mena-mcp/core";

import { SERVER_NAME, SERVER_VERSION, createServer } from "./server.js";

async function main(): Promise<void> {
  const level: LogLevel = process.env.LOG_LEVEL === "debug" ? "debug" : "info";
  const logger = createLogger({ name: "arabic-tools", level });

  const server = createServer();
  const transport = new StdioServerTransport();
  await server.connect(transport);

  logger.info("MCP server running on stdio", { server: SERVER_NAME, version: SERVER_VERSION });
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  process.stderr.write(`Failed to start ${SERVER_NAME}: ${message}\n`);
  process.exit(1);
});

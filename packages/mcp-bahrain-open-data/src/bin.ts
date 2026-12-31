#!/usr/bin/env node
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { createLogger } from "@open-mena-mcp/core";

import { createServer } from "./server.js";

const logger = createLogger({ name: "bahrain-open-data" });
try {
  await createServer().connect(new StdioServerTransport());
  logger.info("Bahrain Open Data MCP server running on stdio");
} catch {
  logger.error("Could not start Bahrain Open Data on stdio");
  process.exitCode = 1;
}

import { fileURLToPath } from "node:url";

import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { expect, it } from "vitest";

it("initializes the built server and lists exactly four read-only tools", async () => {
  const client = new Client({ name: "bahrain-stdio-test", version: "0.1.0" });
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [fileURLToPath(new URL("../dist/bin.js", import.meta.url))],
    stderr: "pipe",
  });
  try {
    await client.connect(transport);
    const { tools } = await client.listTools();
    expect(tools.map((tool) => tool.name).sort()).toEqual([
      "export_dataset",
      "get_dataset",
      "list_datasets",
      "query_records",
    ]);
    for (const tool of tools) {
      expect(tool.annotations?.readOnlyHint).toBe(true);
      expect(tool.description).toContain("No key or write scope");
      for (const field of Object.values(tool.inputSchema.properties ?? {})) {
        expect(field).toHaveProperty("description");
      }
    }
  } finally {
    await client.close();
  }
}, 20_000);

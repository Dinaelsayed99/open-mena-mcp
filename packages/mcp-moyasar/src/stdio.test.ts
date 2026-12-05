import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { describe, expect, it } from "vitest";

/** Path of the built entry point, one level up from src/. */
const distEntry = fileURLToPath(new URL("../dist/index.js", import.meta.url));

/** The built server must exist for a real stdio handshake; skip on a clean checkout. */
const built = existsSync(distEntry);

function childEnv(): Record<string, string> {
  const env: Record<string, string> = {};
  for (const [key, value] of Object.entries(process.env)) {
    if (value !== undefined) env[key] = value;
  }
  // A dummy test key: the handshake only lists tools, it never calls the API.
  env.MOYASAR_SECRET_KEY = "sk_test_handshake_only";
  return env;
}

describe.skipIf(!built)("stdio handshake (built server)", () => {
  it("answers initialize and lists exactly the five documented tools", async () => {
    const transport = new StdioClientTransport({
      command: process.execPath,
      args: [distEntry],
      env: childEnv(),
      stderr: "pipe",
    });
    const client = new Client({ name: "moyasar-handshake-test", version: "0.0.0" });
    try {
      await client.connect(transport);
      const listed = await client.listTools();
      const names = listed.tools.map((tool) => tool.name).sort();
      expect(names).toEqual([
        "create_invoice",
        "fetch_invoice",
        "fetch_payment",
        "list_invoices",
        "list_payments",
      ]);
      const create = listed.tools.find((tool) => tool.name === "create_invoice");
      expect(create?.description ?? "").toContain("WRITE ACTION");
      for (const tool of listed.tools) {
        expect(tool.inputSchema.type).toBe("object");
      }
    } finally {
      await client.close();
    }
  }, 20000);
});

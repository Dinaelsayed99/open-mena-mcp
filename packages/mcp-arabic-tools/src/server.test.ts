import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { describe, expect, it } from "vitest";

import { SERVER_NAME, SERVER_VERSION, createServer } from "./server.js";

const TOOL_NAMES = [
  "clean_rtl_text",
  "convert_hijri_gregorian",
  "convert_numerals",
  "normalize_arabic",
  "strip_diacritics",
];

const MARKED = "\u0645\u064f\u062d\u064e\u0645\u0651\u064e\u062f";

function textOf(result: unknown): string {
  if (typeof result !== "object" || result === null) {
    throw new Error("expected a tool result object");
  }
  const content = (result as { content?: unknown }).content;
  if (!Array.isArray(content) || content.length === 0) {
    throw new Error("expected a non-empty content array");
  }
  const first: unknown = content[0];
  if (typeof first !== "object" || first === null) throw new Error("expected a content object");
  const entry = first as { type?: unknown; text?: unknown };
  if (typeof entry.text !== "string") throw new Error("expected text content");
  return entry.text;
}

function jsonOf(result: unknown): Record<string, unknown> {
  const parsed: unknown = JSON.parse(textOf(result));
  if (typeof parsed !== "object" || parsed === null) throw new Error("expected a JSON object");
  return parsed as Record<string, unknown>;
}

async function withClient(run: (client: Client) => Promise<void>): Promise<void> {
  const server = createServer();
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  const client = new Client({ name: "arabic-tools-test", version: "0.0.0" });
  await Promise.all([server.connect(serverTransport), client.connect(clientTransport)]);
  try {
    await run(client);
  } finally {
    await client.close();
    await server.close();
  }
}

describe(`${SERVER_NAME} over MCP`, () => {
  it("identifies itself with the package name and version", () => {
    expect(SERVER_NAME).toBe("@open-mena-mcp/arabic-tools");
    expect(SERVER_VERSION).toBe("0.1.0");
  });

  it("lists the five tools with descriptions on every input field", async () => {
    await withClient(async (client) => {
      const { tools } = await client.listTools();
      expect(tools.map((tool) => tool.name).sort()).toEqual(TOOL_NAMES);

      for (const tool of tools) {
        expect(tool.description?.length ?? 0, `${tool.name} needs a description`).toBeGreaterThan(
          20,
        );
        const schema = tool.inputSchema;
        const properties: Record<string, unknown> = schema.properties ?? {};
        const fields = Object.keys(properties);
        expect(fields.length, `${tool.name} needs input fields`).toBeGreaterThan(0);
        for (const field of fields) {
          const property = properties[field];
          if (typeof property !== "object" || property === null) {
            throw new Error(`${tool.name}.${field} has no schema`);
          }
          const described = property as { description?: unknown };
          expect(typeof described.description, `${tool.name}.${field} needs a .describe()`).toBe(
            "string",
          );
        }
      }
    });
  });

  it("normalizes Arabic text", async () => {
    await withClient(async (client) => {
      const result = await client.callTool({
        name: "normalize_arabic",
        arguments: { text: "\u0623\u062d\u0645\u062f" },
      });
      const payload = jsonOf(result);
      expect(payload.text).toBe("\u0627\u062d\u0645\u062f");
      expect(payload.replacedLetters).toBe(1);
    });
  });

  it("strips diacritics", async () => {
    await withClient(async (client) => {
      const result = await client.callTool({
        name: "strip_diacritics",
        arguments: { text: MARKED },
      });
      const payload = jsonOf(result);
      expect(payload.text).toBe("\u0645\u062d\u0645\u062f");
      expect(payload.removed).toBe(4);
    });
  });

  it("converts numerals", async () => {
    await withClient(async (client) => {
      const result = await client.callTool({
        name: "convert_numerals",
        arguments: { text: "2026", to: "eastern" },
      });
      expect(jsonOf(result).text).toBe("\u0662\u0660\u0662\u0666");
    });
  });

  it("converts a Gregorian date to Hijri", async () => {
    await withClient(async (client) => {
      const result = await client.callTool({
        name: "convert_hijri_gregorian",
        arguments: { date: "2026-12-05", direction: "gregorian_to_hijri" },
      });
      const payload = jsonOf(result);
      expect(payload.calendar).toBe("islamic-umalqura");
      const hijri = payload.hijri as { iso?: unknown } | undefined;
      expect(hijri?.iso).toBe("1448-06-25");
    });
  });

  it("cleans RTL text", async () => {
    await withClient(async (client) => {
      const result = await client.callTool({
        name: "clean_rtl_text",
        arguments: { text: "\u200f\u0645\u0631\u062d\u0628\u0627\u060c\u0643\u064a\u0641" },
      });
      const payload = jsonOf(result);
      expect(payload.text).toBe("\u0645\u0631\u062d\u0628\u0627\u060c \u0643\u064a\u0641");
      expect(payload.direction).toBe("rtl");
    });
  });

  it("returns an MCP error result with a code for invalid input", async () => {
    await withClient(async (client) => {
      const result = await client.callTool({
        name: "convert_hijri_gregorian",
        arguments: { date: "1447-08-30", direction: "hijri_to_gregorian" },
      });
      expect((result as { isError?: unknown }).isError).toBe(true);
      const payload = jsonOf(result);
      expect(payload.code).toBe("INVALID_INPUT");
      expect(String(payload.message)).toContain("does not exist");
    });
  });

  it("rejects a call that is missing a required field", async () => {
    await withClient(async (client) => {
      const result = await client.callTool({
        name: "convert_numerals",
        arguments: { text: "12" },
      });
      // The SDK validates the input schema before the handler runs, so the client
      // gets a protocol-level error result rather than a tool payload.
      expect((result as { isError?: unknown }).isError).toBe(true);
      expect(textOf(result).length).toBeGreaterThan(0);
    });
  });
});

const distEntry = fileURLToPath(new URL("../dist/index.js", import.meta.url));

describe.skipIf(!existsSync(distEntry))("stdio transport", () => {
  it("completes an initialize handshake and lists the tools over a real child process", async () => {
    const transport = new StdioClientTransport({
      command: process.execPath,
      args: [distEntry],
      stderr: "pipe",
    });
    const client = new Client({ name: "arabic-tools-stdio-test", version: "0.0.0" });
    await client.connect(transport);
    try {
      const { tools } = await client.listTools();
      expect(tools.map((tool) => tool.name).sort()).toEqual(TOOL_NAMES);
      const result = await client.callTool({
        name: "convert_hijri_gregorian",
        arguments: { date: "1447-09-01", direction: "hijri_to_gregorian" },
      });
      const payload = jsonOf(result);
      const gregorian = payload.gregorian as { iso?: unknown } | undefined;
      expect(gregorian?.iso).toBe("2026-02-18");
    } finally {
      await client.close();
    }
  }, 30_000);
});

import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { describe, expect, it } from "vitest";

import { BostaClient, type FetchLike } from "./client.js";
import type { BostaConfig } from "./config.js";
import { SERVER_NAME, SERVER_VERSION, createServer } from "./server.js";

const TOOL_NAMES = [
  "calculate_delivery_pricing",
  "list_deliveries",
  "list_pickup_locations",
  "track_delivery",
];

const CONFIG: BostaConfig = {
  apiKey: "test-key",
  baseUrl: "https://app.bosta.co/api/v2",
  authPrefix: "",
  timeoutMs: 1000,
};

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
  const entry = first as { text?: unknown };
  if (typeof entry.text !== "string") throw new Error("expected text content");
  return entry.text;
}

function jsonOf(result: unknown): Record<string, unknown> {
  const parsed: unknown = JSON.parse(textOf(result));
  if (typeof parsed !== "object" || parsed === null) throw new Error("expected a JSON object");
  return parsed as Record<string, unknown>;
}

function stubClient(body: string, status = 200): { client: BostaClient; urls: string[] } {
  const urls: string[] = [];
  const impl: FetchLike = (url) => {
    urls.push(url);
    return Promise.resolve({ ok: status < 400, status, text: () => Promise.resolve(body) });
  };
  return { client: new BostaClient(CONFIG, impl), urls };
}

async function withClient(
  client: BostaClient | undefined,
  run: (client: Client) => Promise<void>,
): Promise<void> {
  const server = client === undefined ? createServer() : createServer({ client });
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  const mcp = new Client({ name: "bosta-test", version: "0.0.0" });
  await Promise.all([server.connect(serverTransport), mcp.connect(clientTransport)]);
  try {
    await run(mcp);
  } finally {
    await mcp.close();
    await server.close();
  }
}

const okBody =
  '{"success":true,"message":"Done successfully.","data":{"trackingNumber":"5108002","state":{"code":10,"value":"Pickup requested"}}}';

describe(`${SERVER_NAME} over MCP`, () => {
  it("identifies itself with the package name and version", () => {
    expect(SERVER_NAME).toBe("@open-mena-mcp/bosta");
    expect(SERVER_VERSION).toBe("0.1.0");
  });

  it("lists the four read tools with a description on every input field", async () => {
    await withClient(stubClient(okBody).client, async (client) => {
      const { tools } = await client.listTools();
      expect(tools.map((tool) => tool.name).sort()).toEqual(TOOL_NAMES);

      for (const tool of tools) {
        expect(tool.description?.length ?? 0, `${tool.name} needs a description`).toBeGreaterThan(
          20,
        );
        const properties: Record<string, unknown> = tool.inputSchema.properties ?? {};
        for (const [field, value] of Object.entries(properties)) {
          if (typeof value !== "object" || value === null) {
            throw new Error(`${tool.name}.${field} has no schema`);
          }
          const described = value as { description?: unknown };
          expect(typeof described.description, `${tool.name}.${field} needs a .describe()`).toBe(
            "string",
          );
        }
      }
    });
  });

  it("tracks a delivery through the MCP protocol", async () => {
    const stub = stubClient(okBody);
    await withClient(stub.client, async (client) => {
      const result = await client.callTool({
        name: "track_delivery",
        arguments: { tracking_number: "5108002" },
      });
      const payload = jsonOf(result);
      expect(payload.success).toBe(true);
      expect(stub.urls).toEqual(["https://app.bosta.co/api/v2/deliveries/business/5108002"]);
    });
  });

  it("surfaces a Bosta error as an MCP error result", async () => {
    const stub = stubClient(
      '{"success":false,"message":"Invalid authorization token or API key.","errorCode":1028}',
      401,
    );
    await withClient(stub.client, async (client) => {
      const result = await client.callTool({
        name: "list_pickup_locations",
        arguments: {},
      });
      expect((result as { isError?: unknown }).isError).toBe(true);
      const payload = jsonOf(result);
      expect(payload.code).toBe("AUTH_FAILED");
      expect(payload.message).toBe("Invalid authorization token or API key.");
    });
  });

  it("returns AUTH_MISSING when no API key is configured", async () => {
    const saved = process.env.BOSTA_API_KEY;
    delete process.env.BOSTA_API_KEY;
    try {
      await withClient(undefined, async (client) => {
        const result = await client.callTool({
          name: "list_pickup_locations",
          arguments: {},
        });
        expect((result as { isError?: unknown }).isError).toBe(true);
        expect(jsonOf(result).code).toBe("AUTH_MISSING");
      });
    } finally {
      if (saved !== undefined) process.env.BOSTA_API_KEY = saved;
    }
  });
});

const distEntry = fileURLToPath(new URL("../dist/index.js", import.meta.url));

describe.skipIf(!existsSync(distEntry))("stdio transport", () => {
  it("completes an initialize handshake and lists the tools over a real child process", async () => {
    const transport = new StdioClientTransport({
      command: process.execPath,
      args: [distEntry],
      stderr: "pipe",
      env: { ...process.env, BOSTA_API_KEY: "dummy-key-for-handshake" },
    });
    const client = new Client({ name: "bosta-stdio-test", version: "0.0.0" });
    await client.connect(transport);
    try {
      const { tools } = await client.listTools();
      expect(tools.map((tool) => tool.name).sort()).toEqual(TOOL_NAMES);
    } finally {
      await client.close();
    }
  }, 30_000);
});

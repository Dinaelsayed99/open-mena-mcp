export interface ServerTemplateOptions {
  /** Kebab-case slug, e.g. "arabic-tools". */
  name: string;
  description: string;
  author: string;
  /** snake_case MCP tool name, e.g. "arabic_tools_lookup". */
  toolName: string;
}

const SCOPE = "@open-mena-mcp";

export function scopedName(name: string): string {
  return SCOPE + "/" + name;
}

export function packageJson(o: ServerTemplateOptions): string {
  const manifest = {
    name: scopedName(o.name),
    version: "0.1.0",
    description: o.description,
    license: "MIT",
    author: o.author,
    type: "module",
    main: "./dist/index.js",
    types: "./dist/index.d.ts",
    files: ["dist"],
    engines: { node: ">=20" },
    scripts: {
      build: "tsc -p tsconfig.build.json",
      typecheck: "tsc --noEmit -p tsconfig.json",
      lint: "eslint src",
      test: "vitest run",
      start: "node dist/index.js",
    },
    dependencies: {
      "@modelcontextprotocol/sdk": "^1.12.0",
      zod: "^3.24.1",
    },
    devDependencies: {
      "@types/node": "^22.7.4",
      typescript: "^5.6.3",
      vitest: "^4.1.12",
    },
  };
  return JSON.stringify(manifest, null, 2) + "\n";
}

export function tsconfigJson(): string {
  return [
    "{",
    '  "extends": "../../tsconfig.base.json",',
    '  "compilerOptions": {',
    '    "outDir": "dist",',
    '    "rootDir": "src",',
    '    "noEmit": true',
    "  },",
    '  "include": ["src"]',
    "}",
    "",
  ].join("\n");
}

export function tsconfigBuildJson(): string {
  return [
    "{",
    '  "extends": "../../tsconfig.base.json",',
    '  "compilerOptions": {',
    '    "outDir": "dist",',
    '    "rootDir": "src",',
    '    "noEmit": false',
    "  },",
    '  "include": ["src"],',
    '  "exclude": ["src/**/*.test.ts"]',
    "}",
    "",
  ].join("\n");
}

export function vitestConfig(): string {
  return [
    'import { defineConfig } from "vitest/config";',
    "",
    "export default defineConfig({",
    "  test: {",
    '    environment: "node",',
    '    include: ["src/**/*.test.ts"],',
    "  },",
    "});",
    "",
  ].join("\n");
}

/** Example HTTP client. The test mocks global fetch, so CI needs no live API keys. */
export function clientSource(): string {
  return [
    "/**",
    " * Replace this example client with calls to your real API.",
    " * Keep every call behind this module so tests can mock global fetch.",
    " */",
    "export async function fetchJson(url: string, params: Record<string, string>): Promise<unknown> {",
    "  const query = new URLSearchParams(params).toString();",
    '  const response = await fetch(url + "?" + query, {',
    '    headers: { accept: "application/json" },',
    "  });",
    "  if (!response.ok) {",
    '    throw new Error("Request failed with HTTP status " + String(response.status));',
    "  }",
    "  return await response.json();",
    "}",
    "",
  ].join("\n");
}

export function serverSource(o: ServerTemplateOptions): string {
  return [
    'import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";',
    'import { z } from "zod";',
    "",
    'import { fetchJson } from "./client.js";',
    "",
    "/**",
    " * Zod schema for the example tool input.",
    " * Every field needs a .describe() so MCP clients can show humans what it means.",
    " */",
    "export const " + toolSchemaConst(o) + " = z.object({",
    '  query: z.string().min(1).describe("Search query to send to the example API."),',
    "  limit: z",
    "    .number()",
    "    .int()",
    "    .min(1)",
    "    .max(50)",
    "    .optional()",
    '    .describe("Maximum number of results to return (1-50, default 10)."),',
    "});",
    "",
    "export type " + toolInputType(o) + " = z.infer<typeof " + toolSchemaConst(o) + ">;",
    "",
    "export function createServer(): McpServer {",
    "  const server = new McpServer({",
    '    name: "' + scopedName(o.name) + '",',
    '    version: "0.1.0",',
    "  });",
    "",
    "  server.registerTool(",
    '    "' + o.toolName + '",',
    "    {",
    '      title: "' + toTitleCase(o.name) + '",',
    '      description: "' + o.description.replace(/"/g, "'") + '",',
    "      inputSchema: " + toolSchemaConst(o) + ".shape,",
    "    },",
    "    async (input) => {",
    "      const data = await fetchJson(" + '"https://api.example.com/search"' + ", {",
    "        q: input.query,",
    "        limit: String(input.limit ?? 10),",
    "      });",
    "      return {",
    "        content: [",
    "          {",
    '            type: "text" as const,',
    "            text: JSON.stringify(data, null, 2),",
    "          },",
    "        ],",
    "      };",
    "    },",
    "  );",
    "",
    "  return server;",
    "}",
    "",
  ].join("\n");
}

function toPascalCase(name: string): string {
  return name
    .split("-")
    .filter((part) => part.length > 0)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join("");
}

function padCell(text: string, width: number): string {
  return text + " ".repeat(Math.max(0, width - text.length));
}

/** Emits a two-column markdown table already aligned the way Prettier formats it. */
function prettierTable(o: ServerTemplateOptions): string[] {
  const toolCell = "\u0060" + o.toolName + "\u0060";
  const toolWidth = Math.max("Tool".length, toolCell.length);
  const descWidth = Math.max("Description".length, o.description.length);
  return [
    "| " + padCell("Tool", toolWidth) + " | " + padCell("Description", descWidth) + " |",
    "| " + "-".repeat(toolWidth) + " | " + "-".repeat(descWidth) + " |",
    "| " + padCell(toolCell, toolWidth) + " | " + padCell(o.description, descWidth) + " |",
  ];
}

function toTitleCase(name: string): string {
  return name
    .split("-")
    .filter((part) => part.length > 0)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function toolSchemaConst(o: ServerTemplateOptions): string {
  return toPascalCase(o.name) + "InputSchema";
}

function toolInputType(o: ServerTemplateOptions): string {
  return toPascalCase(o.name) + "Input";
}

export function indexSource(): string {
  return [
    "#!/usr/bin/env node",
    'import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";',
    "",
    'import { createServer } from "./server.js";',
    "",
    "async function main(): Promise<void> {",
    "  const server = createServer();",
    "  const transport = new StdioServerTransport();",
    "  await server.connect(transport);",
    '  console.error("' + 'MCP server running on stdio");',
    "}",
    "",
    "main().catch((error: unknown) => {",
    "  console.error(error);",
    "  process.exit(1);",
    "});",
    "",
  ].join("\n");
}

/** Vitest suite with mocked HTTP (vi.stubGlobal on fetch). No network, no API keys. */
export function testSource(o: ServerTemplateOptions): string {
  return [
    'import { afterEach, describe, expect, it, vi } from "vitest";',
    "",
    'import { fetchJson } from "./client.js";',
    "import { " + toolSchemaConst(o) + ", createServer } from " + '"./server.js";',
    "",
    "const okResponse = (body: unknown): Response =>",
    "  new Response(JSON.stringify(body), {",
    "    status: 200,",
    '    headers: { "content-type": "application/json" },',
    "  });",
    "",
    'describe("' + scopedName(o.name) + '", () => {',
    "  afterEach(() => {",
    "    vi.unstubAllGlobals();",
    "  });",
    "",
    '  it("validates tool input with the Zod schema", () => {',
    "    expect(" + toolSchemaConst(o) + '.parse({ query: "riyadh" })).toEqual({',
    '      query: "riyadh",',
    "    });",
    "    expect(() => " + toolSchemaConst(o) + '.parse({ query: "" })).toThrow();',
    "  });",
    "",
    '  it("fetchJson builds the query string and parses JSON", async () => {',
    "    const fetchMock = vi.fn((_input: unknown): Promise<Response> =>",
    '      Promise.resolve(okResponse({ results: ["a", "b"] })),',
    "    );",
    '    vi.stubGlobal("fetch", fetchMock);',
    "",
    '    const data = await fetchJson("https://api.example.com/search", {',
    '      q: "riyadh",',
    '      limit: "5",',
    "    });",
    "",
    "    expect(fetchMock).toHaveBeenCalledTimes(1);",
    "    const firstCall = fetchMock.mock.calls[0];",
    "    if (firstCall === undefined) {",
    '      throw new Error("expected fetch to have been called");',
    "    }",
    "    expect(String(firstCall[0])).toContain(" + '"q=riyadh");',
    "    expect(data).toEqual({ results: [" + '"a", "b"] });',
    "  });",
    "",
    '  it("fetchJson throws on a non-2xx response", async () => {',
    "    vi.stubGlobal(",
    '      "fetch",',
    '      vi.fn((): Promise<Response> => Promise.resolve(new Response("nope", { status: 500 }))),',
    "    );",
    '    await expect(fetchJson("https://api.example.com/x", {})).rejects.toThrow("500");',
    "  });",
    "",
    '  it("createServer returns a configured MCP server", () => {',
    "    const server = createServer();",
    "    expect(server).toBeDefined();",
    "  });",
    "});",
    "",
  ].join("\n");
}

export function readme(o: ServerTemplateOptions): string {
  const fence = "```";
  return [
    "# " + scopedName(o.name),
    "",
    o.description,
    "",
    "Part of the [open-mena-mcp](https://github.com/Dinaelsayed99/open-mena-mcp) monorepo: MCP servers for Arabic language utilities and MENA ecosystem services.",
    "",
    "## Tools",
    "",
    ...prettierTable(o),
    "",
    "## Develop",
    "",
    fence + "bash",
    "pnpm install",
    "pnpm --filter " + scopedName(o.name) + " build",
    "pnpm --filter " + scopedName(o.name) + " test",
    fence,
    "",
    'Tests mock HTTP with vitest (\u0060vi.stubGlobal("fetch", ...)\u0060), so they run without live API keys.',
    "",
    "## Run with an MCP client",
    "",
    "Point your client at the built entrypoint over stdio, for example in Claude Desktop config:",
    "",
    fence + "json",
    "{",
    '  "mcpServers": {',
    '    "' + o.name + '": {',
    '      "command": "node",',
    '      "args": ["/absolute/path/to/open-mena-mcp/packages/' + o.name + '/dist/index.js"]',
    "    }",
    "  }",
    "}",
    fence,
    "",
    "## Where to put your code",
    "",
    "- \u0060src/server.ts\u0060 registers tools. Keep the Zod schema descriptions accurate.",
    "- \u0060src/client.ts\u0060 owns every outbound HTTP call so tests can mock \u0060fetch\u0060.",
    "- Never commit API keys or \u0060.env\u0060 files. Read secrets from environment variables at runtime.",
    "",
    "## License",
    "",
    "MIT",
    "",
  ].join("\n");
}

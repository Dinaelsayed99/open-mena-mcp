import { mkdtemp, readFile, rm } from "node:fs/promises";
import { existsSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { parseArgs, ArgError } from "./args.js";
import { scaffoldServer, templateFiles } from "./scaffold.js";
import { defaultToolName, validateName } from "./validate.js";
import type { ServerTemplateOptions } from "./templates.js";

const OPTIONS: ServerTemplateOptions = {
  name: "demo-server",
  description: "Demo MCP server for tests.",
  author: "tester",
  toolName: "demo_server_lookup",
};

describe("validateName", () => {
  it("accepts kebab-case slugs", () => {
    expect(validateName("arabic-tools").ok).toBe(true);
    expect(validateName("aladhan").ok).toBe(true);
    expect(validateName("moyasar-2").ok).toBe(true);
  });

  it("rejects invalid slugs", () => {
    expect(validateName("").ok).toBe(false);
    expect(validateName("Arabic-Tools").ok).toBe(false);
    expect(validateName("-tools").ok).toBe(false);
    expect(validateName("tools-").ok).toBe(false);
    expect(validateName("arabic_tools").ok).toBe(false);
  });

  it("derives a default tool name", () => {
    expect(defaultToolName("arabic-tools")).toBe("arabic_tools_lookup");
  });
});

describe("parseArgs", () => {
  it("parses the bare name and flags", () => {
    const args = parseArgs(["arabic-tools", "--description", "Arabic tools", "-t", "lookup", "-y"]);
    expect(args.name).toBe("arabic-tools");
    expect(args.description).toBe("Arabic tools");
    expect(args.tool).toBe("lookup");
    expect(args.yes).toBe(true);
  });

  it("throws on unknown flags and missing values", () => {
    expect(() => parseArgs(["--nope"])).toThrow(ArgError);
    expect(() => parseArgs(["--description"])).toThrow(ArgError);
  });
});

describe("templateFiles", () => {
  it("generates a runnable MCP server package", () => {
    const files = templateFiles(OPTIONS);
    const names = Object.keys(files).sort();
    expect(names).toEqual([
      "README.md",
      "package.json",
      "src/client.ts",
      "src/index.ts",
      "src/server.test.ts",
      "src/server.ts",
      "tsconfig.build.json",
      "tsconfig.json",
      "vitest.config.ts",
    ]);
  });

  it("scopes the package name and pins the MCP SDK", () => {
    const files = templateFiles(OPTIONS);
    const manifest: unknown = JSON.parse(files["package.json"] ?? "");
    expect(manifest).toMatchObject({
      name: "@open-mena-mcp/demo-server",
      dependencies: { "@modelcontextprotocol/sdk": "^1.12.0", zod: "^3.24.1" },
    });
  });

  it("uses the official SDK over stdio and a Zod schema", () => {
    const files = templateFiles(OPTIONS);
    const server = files["src/server.ts"] ?? "";
    const index = files["src/index.ts"] ?? "";
    expect(server).toContain('from "@modelcontextprotocol/sdk/server/mcp.js"');
    expect(server).toContain("z.object");
    expect(server).toContain(".describe(");
    expect(index).toContain("StdioServerTransport");
  });

  it("generates a vitest suite with mocked HTTP", () => {
    const files = templateFiles(OPTIONS);
    const test = files["src/server.test.ts"] ?? "";
    expect(test).toContain("vi.stubGlobal");
    expect(test).toContain("fetchJson");
  });

  it("contains no secrets or env files", () => {
    const files = templateFiles(OPTIONS);
    for (const [name, content] of Object.entries(files)) {
      expect(name).not.toContain(".env");
      expect(content).not.toMatch(/api[_-]?key\s*[:=]/i);
    }
  });
});

describe("scaffoldServer", () => {
  let dir: string;

  beforeEach(async () => {
    dir = await mkdtemp(path.join(tmpdir(), "open-mena-cli-test-"));
  });

  afterEach(async () => {
    await rm(dir, { recursive: true, force: true });
  });

  it("writes every template file to disk", async () => {
    const target = path.join(dir, "packages", "demo-server");
    const result = await scaffoldServer(OPTIONS, target);
    expect(result.files).toHaveLength(9);
    const written = await readFile(path.join(target, "src", "server.ts"), "utf8");
    expect(written).toContain("DemoServerInputSchema");
    const manifest = await readFile(path.join(target, "package.json"), "utf8");
    expect(manifest).toContain('"@open-mena-mcp/demo-server"');
    expect(existsSync(path.join(target, "README.md"))).toBe(true);
  });

  it("refuses to overwrite an existing directory", async () => {
    const target = path.join(dir, "demo-server");
    await scaffoldServer(OPTIONS, target);
    await expect(scaffoldServer(OPTIONS, target)).rejects.toThrow("already exists");
  });
});

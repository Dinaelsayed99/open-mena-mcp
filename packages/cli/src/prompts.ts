import { createInterface, type Interface } from "node:readline/promises";

import type { CliArgs } from "./args.js";
import { defaultToolName, validateName } from "./validate.js";
import type { ServerTemplateOptions } from "./templates.js";

export class CancelledError extends Error {}

async function ask(rl: Interface, label: string, fallback?: string): Promise<string> {
  const suffix = fallback !== undefined && fallback.length > 0 ? " [" + fallback + "]" : "";
  const answer = (await rl.question(label + suffix + ": ")).trim();
  if (answer.length > 0) return answer;
  if (fallback !== undefined) return fallback;
  return "";
}

/**
 * Resolves the final template options, prompting interactively for anything
 * still missing. When --yes is passed or stdin is not a TTY, defaults are used
 * and a missing name is an error.
 */
export async function resolveOptions(
  args: CliArgs,
  interactive: boolean,
): Promise<ServerTemplateOptions> {
  if (!interactive || args.yes) {
    if (args.name === undefined || args.name.length === 0) {
      throw new CancelledError(
        "a server name is required in non-interactive mode: pnpm new-server <name>",
      );
    }
    return buildOptions(args, args.name);
  }

  const rl = createInterface({ input: process.stdin, output: process.stdout });
  try {
    let name = args.name ?? "";
    for (;;) {
      if (name.length === 0) {
        name = await ask(rl, "Server name (kebab-case, e.g. arabic-tools)");
      }
      const validation = validateName(name);
      if (validation.ok) break;
      console.log("Invalid name: " + validation.reason);
      name = "";
    }
    const description = await ask(
      rl,
      "Description",
      args.description ?? "MCP server for " + name + ".",
    );
    const toolName = await ask(
      rl,
      "Example tool name (snake_case)",
      args.tool ?? defaultToolName(name),
    );
    const author = await ask(rl, "Author", args.author ?? "open-mena-mcp contributors");
    return { name, description, toolName, author };
  } finally {
    rl.close();
  }
}

function buildOptions(args: CliArgs, name: string): ServerTemplateOptions {
  return {
    name,
    description: args.description ?? "MCP server for " + name + ".",
    toolName: args.tool ?? defaultToolName(name),
    author: args.author ?? "open-mena-mcp contributors",
  };
}

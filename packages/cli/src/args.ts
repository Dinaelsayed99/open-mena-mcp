export interface CliArgs {
  name?: string;
  description?: string;
  tool?: string;
  author?: string;
  dir?: string;
  yes: boolean;
  help: boolean;
}

const VALUE_FLAGS: Record<string, "name" | "description" | "tool" | "author" | "dir"> = {
  "--name": "name",
  "-n": "name",
  "--description": "description",
  "-d": "description",
  "--tool": "tool",
  "-t": "tool",
  "--author": "author",
  "-a": "author",
  "--dir": "dir",
};

export class ArgError extends Error {}

/** Parses argv (already sliced past node + script). The first bare token is the server name. */
export function parseArgs(argv: string[]): CliArgs {
  const result: CliArgs = { yes: false, help: false };
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === undefined) break;
    if (token === "--yes" || token === "-y") {
      result.yes = true;
      continue;
    }
    if (token === "--help" || token === "-h") {
      result.help = true;
      continue;
    }
    const key = VALUE_FLAGS[token];
    if (key !== undefined) {
      const value = argv[i + 1];
      if (value === undefined || value.startsWith("-")) {
        throw new ArgError("flag " + token + " expects a value");
      }
      result[key] = value;
      i += 1;
      continue;
    }
    if (token.startsWith("-")) {
      throw new ArgError("unknown flag: " + token);
    }
    if (result.name !== undefined) {
      throw new ArgError("unexpected extra argument: " + token);
    }
    result.name = token;
  }
  return result;
}

export function usage(): string {
  return [
    "Usage: pnpm new-server <name> [options]",
    "",
    "Creates a runnable TypeScript MCP server package under packages/<name>.",
    "",
    "Options:",
    "  -n, --name <slug>         Server name (kebab-case), e.g. arabic-tools",
    "  -d, --description <text>  One-line description of the server",
    "  -t, --tool <name>         Example tool name (snake_case)",
    "  -a, --author <name>       Author recorded in package.json",
    "      --dir <path>          Target directory (default: packages/<name>)",
    "  -y, --yes                 Accept defaults for anything not provided (no prompts)",
    "  -h, --help                Show this help",
    "",
  ].join("\n");
}

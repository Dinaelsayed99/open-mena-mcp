#!/usr/bin/env node
import { existsSync } from "node:fs";
import path from "node:path";

import { ArgError, parseArgs, usage } from "./args.js";
import { CancelledError, resolveOptions } from "./prompts.js";
import { scaffoldServer } from "./scaffold.js";
import { validateName } from "./validate.js";
import { scopedName } from "./templates.js";

function findWorkspaceRoot(startDir: string): string {
  let dir = path.resolve(startDir);
  for (;;) {
    if (existsSync(path.join(dir, "pnpm-workspace.yaml"))) {
      return dir;
    }
    const parent = path.dirname(dir);
    if (parent === dir) {
      return path.resolve(startDir);
    }
    dir = parent;
  }
}

async function main(): Promise<void> {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    console.log(usage());
    return;
  }

  if (args.name !== undefined) {
    const validation = validateName(args.name);
    if (!validation.ok) {
      console.error("Invalid server name: " + validation.reason);
      process.exitCode = 1;
      return;
    }
  }

  const interactive: boolean = process.stdin.isTTY;
  const options = await resolveOptions(args, interactive);

  // pnpm runs package scripts with cwd inside the package, so anchor the
  // default target at the workspace root (pnpm-workspace.yaml), falling back
  // to the directory the command was invoked from.
  const invokedFrom = process.env.INIT_CWD ?? process.cwd();
  const workspaceRoot = findWorkspaceRoot(invokedFrom);
  const targetDir =
    args.dir !== undefined
      ? path.resolve(invokedFrom, args.dir)
      : path.join(workspaceRoot, "packages", options.name);

  const result = await scaffoldServer(options, targetDir);

  console.log("");
  console.log("Created " + scopedName(options.name) + " in " + result.targetDir);
  for (const file of result.files) {
    console.log("  " + file);
  }
  console.log("");
  console.log("Next steps:");
  console.log("  pnpm install");
  console.log("  pnpm --filter " + scopedName(options.name) + " test");
  console.log("  pnpm --filter " + scopedName(options.name) + " build");
  console.log("");
  console.log("Then replace the example tool in src/server.ts with your real API calls.");
}

main().catch((error: unknown) => {
  if (error instanceof ArgError || error instanceof CancelledError) {
    console.error(error.message);
    console.error("");
    console.error(usage());
  } else {
    console.error(error instanceof Error ? error.message : String(error));
  }
  process.exitCode = 1;
});

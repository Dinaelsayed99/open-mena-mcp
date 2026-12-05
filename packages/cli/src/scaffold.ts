import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { existsSync } from "node:fs";

import {
  clientSource,
  indexSource,
  packageJson,
  readme,
  serverSource,
  testSource,
  tsconfigBuildJson,
  tsconfigJson,
  vitestConfig,
  type ServerTemplateOptions,
} from "./templates.js";

export interface ScaffoldResult {
  targetDir: string;
  files: string[];
}

export function templateFiles(o: ServerTemplateOptions): Record<string, string> {
  return {
    "package.json": packageJson(o),
    "tsconfig.json": tsconfigJson(),
    "tsconfig.build.json": tsconfigBuildJson(),
    "vitest.config.ts": vitestConfig(),
    "README.md": readme(o),
    "src/index.ts": indexSource(),
    "src/server.ts": serverSource(o),
    "src/client.ts": clientSource(),
    "src/server.test.ts": testSource(o),
  };
}

/** Writes the generated server package to disk. Refuses to overwrite an existing directory. */
export async function scaffoldServer(
  o: ServerTemplateOptions,
  targetDir: string,
): Promise<ScaffoldResult> {
  if (existsSync(targetDir)) {
    throw new Error("target directory already exists: " + targetDir);
  }
  const files = templateFiles(o);
  const written: string[] = [];
  for (const [relativePath, content] of Object.entries(files)) {
    const absolutePath = path.join(targetDir, relativePath);
    await mkdir(path.dirname(absolutePath), { recursive: true });
    await writeFile(absolutePath, content, "utf8");
    written.push(relativePath);
  }
  return { targetDir, files: written };
}

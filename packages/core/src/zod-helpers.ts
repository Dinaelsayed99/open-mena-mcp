import { z } from "zod";
import { McpToolError } from "./errors.js";

/** String field with a required description (shown to the LLM client). */
export function described<T extends z.ZodTypeAny>(schema: T, description: string): T {
  return schema.describe(description) as T;
}

/** ISO date string YYYY-MM-DD. */
export const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Expected a date in YYYY-MM-DD format");

/** Positive integer with optional max. */
export function positiveInt(max?: number) {
  const base = z.number().int().positive();
  return max === undefined ? base : base.max(max);
}

/** Parse input with a schema, throwing a readable INVALID_INPUT error. */
export function parseInput<S extends z.ZodTypeAny>(schema: S, input: unknown): z.infer<S> {
  const result = schema.safeParse(input);
  if (!result.success) {
    const message = result.error.issues
      .map((i) => `${i.path.join(".") || "input"}: ${i.message}`)
      .join("; ");
    throw new McpToolError("INVALID_INPUT", message, { details: result.error.issues });
  }
  return result.data;
}

/** Read a required environment variable, throwing AUTH_MISSING if absent. */
export function requireEnv(
  name: string,
  env: Record<string, string | undefined> = process.env,
): string {
  const v = env[name];
  if (!v) {
    throw new McpToolError("AUTH_MISSING", `Missing required environment variable ${name}`);
  }
  return v;
}

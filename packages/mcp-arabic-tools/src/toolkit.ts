/**
 * Glue between @open-mena-mcp/core and the MCP SDK: validate input with Zod, turn
 * thrown errors into MCP error results, and shape the reply the way the SDK expects.
 */

import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { parseInput, wrapTool, type ToolResult } from "@open-mena-mcp/core";
import type { z } from "zod";

/** Adapt a core ToolResult to the SDK's CallToolResult shape. */
export function toCallToolResult(result: ToolResult): CallToolResult {
  const content = result.content.map((entry) => ({ type: "text" as const, text: entry.text }));
  return result.isError === true ? { isError: true, content } : { content };
}

/**
 * Build an MCP tool handler from a Zod object schema and a pure function.
 * Input is parsed against the schema, so a handler always receives typed, validated data.
 */
export function defineTool<S extends z.ZodTypeAny>(
  schema: S,
  run: (input: z.infer<S>) => unknown,
): (raw: unknown) => Promise<CallToolResult> {
  const wrapped = wrapTool((raw: unknown) => run(parseInput(schema, raw)));
  return async (raw: unknown): Promise<CallToolResult> => toCallToolResult(await wrapped(raw));
}

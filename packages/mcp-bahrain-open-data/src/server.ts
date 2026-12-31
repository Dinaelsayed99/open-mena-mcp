import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { McpToolError, parseInput, wrapTool } from "@open-mena-mcp/core";

import { BahrainClient } from "./client.js";
import { ExportDataset, GetDataset, ListDatasets, QueryRecords } from "./schemas.js";

const READ_ONLY = { readOnlyHint: true, idempotentHint: true, openWorldHint: true } as const;

function page(input: {
  limit?: number | undefined;
  offset?: number | undefined;
  group_by?: string | undefined;
}) {
  const { limit = 10, offset = 0 } = input;
  const ceiling = input.group_by === undefined ? 10_000 : 20_000;
  if (limit + offset >= ceiling) {
    throw new McpToolError("INVALID_INPUT", "offset + limit must be below " + ceiling + ".");
  }
  return { ...input, limit, offset };
}

export function createHandlers(client: BahrainClient) {
  return {
    list_datasets: wrapTool((input: unknown) => {
      return client.get("", page(parseInput(ListDatasets, input)));
    }),
    get_dataset: wrapTool((input: unknown) => {
      const { dataset_id, ...query } = parseInput(GetDataset, input);
      return client.get("/" + encodeURIComponent(dataset_id), query);
    }),
    query_records: wrapTool((input: unknown) => {
      const { dataset_id, ...query } = parseInput(QueryRecords, input);
      return client.get("/" + encodeURIComponent(dataset_id) + "/records", page(query));
    }),
    export_dataset: wrapTool((input: unknown) => {
      const { dataset_id, format, limit = 10, ...query } = parseInput(ExportDataset, input);
      // Explore defaults to an unbounded export when the limit parameter is absent.
      const path = "/" + encodeURIComponent(dataset_id) + "/exports/" + format;
      return client.get(path, { ...query, limit }, format);
    }),
  };
}

export function createServer(client = new BahrainClient()): McpServer {
  const server = new McpServer({ name: "@open-mena-mcp/bahrain-open-data", version: "0.1.0" });
  const handlers = createHandlers(client);

  server.registerTool(
    "list_datasets",
    {
      title: "Find public datasets in Bahrain",
      description:
        "Read Bahrain’s public dataset catalogue to find a dataset_id. No key or write scope needed.",
      inputSchema: ListDatasets.shape,
      annotations: READ_ONLY,
    },
    handlers.list_datasets,
  );
  server.registerTool(
    "get_dataset",
    {
      title: "Read a Bahrain dataset schema",
      description:
        "Read one public dataset’s metadata and field names before querying. No key or write scope needed.",
      inputSchema: GetDataset.shape,
      annotations: READ_ONLY,
    },
    handlers.get_dataset,
  );
  server.registerTool(
    "query_records",
    {
      title: "Query Bahrain dataset records",
      description:
        "Read a page of public records with optional filters, selection and sorting. No key or write scope needed.",
      inputSchema: QueryRecords.shape,
      annotations: READ_ONLY,
    },
    handlers.query_records,
  );
  server.registerTool(
    "export_dataset",
    {
      title: "Export Bahrain dataset rows",
      description:
        "Read up to 100 rows as JSON, JSON Lines or CSV. Set order_by for repeatable samples. No key or write scope needed.",
      inputSchema: ExportDataset.shape,
      annotations: READ_ONLY,
    },
    handlers.export_dataset,
  );
  return server;
}

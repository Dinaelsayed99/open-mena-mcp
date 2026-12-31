import { positiveInt } from "@open-mena-mcp/core";
import { z } from "zod";

const datasetId = z
  .string()
  .trim()
  .min(1)
  .max(255)
  .regex(/^(?!\.{1,2}$)[^\s/%?#\\]+$/, "Use a dataset identifier, not a URL or path.")
  .describe("The dataset_id returned by list_datasets.");

const field = (description: string) => z.string().trim().min(1).optional().describe(description);
const common = {
  select: field("Comma-separated field names or Explore select expressions."),
  lang: z
    .enum(["en", "fr", "nl", "pt", "it", "ar", "de", "es", "ca", "eu", "sv"])
    .optional()
    .describe("Preferred metadata language, for example ar or en."),
  timezone: field("Time zone for date and time fields. The portal defaults to UTC."),
};
const filters = {
  ...common,
  where: field("An Explore filter or full-text search. Use field names from the dataset schema."),
  group_by: field("Fields or expressions to group by for an aggregate query."),
  order_by: field("Sort fields and directions, for example year asc,n asc,data_type asc."),
  refine: field("Keep a facet value, in field:value form."),
  exclude: field("Exclude a facet value, in field:value form."),
};
const metadata = {
  include_links: z.boolean().optional().describe("Include links to related API operations."),
  include_app_metas: z.boolean().optional().describe("Include application metadata."),
};
const limit = positiveInt(100)
  .optional()
  .describe("Number of items from 1 to 100. Defaults to 10.");
const page = {
  ...filters,
  ...metadata,
  limit,
  offset: z.number().int().min(0).optional().describe("Zero-based offset. Defaults to 0."),
};

export const ListDatasets = z.object(page);
export const GetDataset = z.object({ dataset_id: datasetId, ...common, ...metadata });
export const QueryRecords = z.object({ dataset_id: datasetId, ...page });
export const ExportDataset = z.object({
  dataset_id: datasetId,
  format: z.enum(["json", "jsonl", "csv"]).describe("JSON array, JSON Lines text or CSV text."),
  ...filters,
  order_by: z
    .string()
    .trim()
    .min(1)
    .describe("Explicit sort for this sample. Include a tie-breaker for reproducible rows."),
  limit,
  use_labels: z.boolean().optional().describe("Use field labels for exported column names."),
});

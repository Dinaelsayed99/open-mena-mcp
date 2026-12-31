# @open-mena-mcp/bahrain-open-data

Read public data from [Bahrain’s Open Data Portal](https://data.gov.bh/) over MCP stdio. All four tools use anonymous HTTPS GET requests. You need no API key, environment variables or write scope. Private datasets are outside this server’s scope.

## Run from source

Use Node.js 20+ and pnpm 9+. From the repository root, build the workspace first so the shared core and stdio entry point are available.

```sh
pnpm install --frozen-lockfile
pnpm build
pnpm --filter @open-mena-mcp/bahrain-open-data test
```

Configure your MCP client with the absolute path to the built file on your machine. Logs go to stderr.

```json
{
  "mcpServers": {
    "bahrain-open-data": {
      "command": "node",
      "args": ["/path/to/open-mena-mcp/packages/mcp-bahrain-open-data/dist/bin.js"]
    }
  }
}
```

## Tools

The base URL is `https://data.gov.bh/api/explore/v2.1`. See the portal’s [Explore API console](https://data.gov.bh/api-console/explore/v2.1/) and [OpenAPI specification](https://data.gov.bh/api/explore/v2.1/swagger.json). Each tool returns one MCP text item containing JSON or the requested text export.

| Tool             | HTTP path                                             | Official operation                                                                    | Result                                            |
| ---------------- | ----------------------------------------------------- | ------------------------------------------------------------------------------------- | ------------------------------------------------- |
| `list_datasets`  | `GET /catalog/datasets`                               | [getDatasets](https://data.gov.bh/api-console/explore/v2.1/#/Catalog/getDatasets)     | A page of public dataset descriptions             |
| `get_dataset`    | `GET /catalog/datasets/{dataset_id}`                  | [getDataset](https://data.gov.bh/api-console/explore/v2.1/#/Catalog/getDataset)       | Metadata and field schema                         |
| `query_records`  | `GET /catalog/datasets/{dataset_id}/records`          | [getRecords](https://data.gov.bh/api-console/explore/v2.1/#/Dataset/getRecords)       | A page of records under `results`                 |
| `export_dataset` | `GET /catalog/datasets/{dataset_id}/exports/{format}` | [exportRecords](https://data.gov.bh/api-console/explore/v2.1/#/Dataset/exportRecords) | A JSON array of rows, JSON Lines text or CSV text |

## Compare two rows with an export

**1. Find an identifier.** Call `list_datasets` and pick a `dataset_id` from `results`. The catalogue can change. The next steps use a specific airport dataset as an example.

```json
{ "limit": 2, "lang": "ar" }
```

**2. Check the schema.** Call `get_dataset` before writing a filter or sort. Use the field names under `fields`. Labels can differ by language.

```json
{ "dataset_id": "01-caa-monthly-passenger-movement-at-bahrain-international-airport" }
```

**3. Read a page.** Call `query_records` with a sort that breaks ties.

```json
{
  "dataset_id": "01-caa-monthly-passenger-movement-at-bahrain-international-airport",
  "order_by": "year asc,n asc,data_type asc",
  "limit": 2
}
```

**4. Compare rows.** Call `export_dataset` with the same sort, filters and limit. Compare the JSON array directly to the previous `results` array. Use the first page for this comparison because exports have no offset. The source can change between calls.

```json
{
  "dataset_id": "01-caa-monthly-passenger-movement-at-bahrain-international-airport",
  "order_by": "year asc,n asc,data_type asc",
  "limit": 2,
  "format": "json"
}
```

### كيف تقارن السجلات بالبيانات المصدّرة؟

استخدم `list_datasets` للعثور على معرّف مجموعة البيانات، ثم تحقّق من أسماء الحقول عبر `get_dataset`. لا تحتاج إلى مفتاح لقراءة البيانات العامة. في مثال حركة المسافرين أعلاه، اطلب أوّل سجلّين عبر `query_records`، ثم استخدم الترتيب نفسه والعدد نفسه مع `export_dataset`. قارن مصفوفة التصدير بمحتوى الحقل `results` في الاستجابة الأولى. إذا اخترت `jsonl`، فاقرأ كل سطر على حدة.

## Parameters and limits

- All tools accept `select`, `lang` and `timezone`. Use `lang: "ar"` to request Arabic metadata when available. All except export also accept `include_links` and `include_app_metas`.
- Listing, querying and exporting support `where`, `group_by`, `order_by`, `refine` and `exclude`. Pass one `field:value` per facet parameter. Supply Explore expressions as plain text. The client encodes them.
- Each list, query or export uses a positive `limit` from 1 to 100, default 10. List and query use a zero-based `offset`, default 0. Keep `offset + limit` below 10,000 or below 20,000 with `group_by`.
- Export requires `order_by` and a `format` of `json`, `jsonl` or `csv`. Set `use_labels` to request labels. The OpenAPI component `limit_export` uses the query name `limit`. The server always sends it to avoid the portal’s unbounded default. Compression and binary exports are unsupported.
- CSV and JSON Lines retain their original text, including line endings and any UTF-8 byte-order mark. Parse JSON Lines one line at a time even if the portal responds with `application/json`.
- The default client shares a five-request burst across all tools and refills one request per second. A local limit or portal HTTP 429 returns `RATE_LIMITED`. Wait before retrying. Each request times out after 10 seconds (`TIMEOUT`). Redirects are disabled. Responses over 1 MiB return `UPSTREAM_ERROR`. Reduce `limit` or select fewer fields.

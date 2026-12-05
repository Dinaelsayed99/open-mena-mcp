# @open-mena-mcp/moyasar

MCP server for the [Moyasar API](https://docs.moyasar.com/api/api-introduction): payments and invoices for Saudi/GCC merchants. Runs over stdio with the official `@modelcontextprotocol/sdk`, built on `@open-mena-mcp/core` (shared errors, rate limiter, logger) with Zod input schemas.

Requires a Moyasar **secret key** in `MOYASAR_SECRET_KEY`.

## Tools

| Tool             | Kind      | What it does                                                                    | Moyasar endpoint                                                                                                                                        | Doc source                                              |
| ---------------- | --------- | ------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------- |
| `fetch_payment`  | read      | One payment by UUID: status, amount, fee, refunded/captured, source, invoice id | `GET /payments/{id}` (`id` path param)                                                                                                                  | https://docs.moyasar.com/api/payments/02-fetch-payment  |
| `list_payments`  | read      | Payments newest first, with the documented filters and pagination meta          | `GET /payments` (`page`, `id`, `status`, `created[gt]`, `created[lt]`, `updated[gt]`, `updated[lt]`, `metadata[key]`, `card_last_digits`, `receipt_no`) | https://docs.moyasar.com/api/payments/03-list-payments  |
| `fetch_invoice`  | read      | One invoice by UUID: status, amount, hosted payment `url`, expiry, its payments | `GET /invoices/{id}` (`id` path param)                                                                                                                  | https://docs.moyasar.com/api/invoices/04-show-invoice   |
| `list_invoices`  | read      | Invoices newest first, with the documented filters and pagination meta          | `GET /invoices` (`page`, `id`, `status`, `created[gt]`, `created[lt]`, `metadata[key]`)                                                                 | https://docs.moyasar.com/api/invoices/03-list-invoice   |
| `create_invoice` | **WRITE** | **Creates a real invoice** and returns its hosted payment URL                   | `POST /invoices` (`amount`, `currency`, `description`, `callback_url`, `success_url`, `back_url`, `expired_at`, `phone`, `metadata`)                    | https://docs.moyasar.com/api/invoices/01-create-invoice |

Base URL: `https://api.moyasar.com/v1` (https://docs.moyasar.com/api/api-introduction).

## ⚠️ `create_invoice` is a write action

`create_invoice` is the only non-read tool in this server, and it is a real write:

- It creates an invoice on the authenticated Moyasar account. It is not a draft, a preview or a dry run, and this server cannot delete it afterwards (Moyasar exposes cancel/update on the dashboard and `POST /invoices/{id}/cancel`, neither of which is exposed here).
- The response contains a hosted payment page `url`. Anyone holding that link can pay the invoice, which moves real money.
- `amount` is in the smallest currency unit and must be `>= 100` (`1.00 SAR = 100`, `1.00 KWD = 1000`).
- If `phone` is set, Moyasar sends the payment link to that Saudi mobile number by SMS when the invoice is created. That only works if Moyasar enabled SMS invoicing for the account; when the SMS cannot be delivered the invoice is not created.
- **Live vs test is decided by the key, not by this server.** An `sk_test_` key hits the sandbox and does not touch banking networks; an `sk_live_` key is a live invoice.
- Agents should call it only on an explicit request to create an invoice, after confirming amount, currency and description. The tool description says this too, so the calling model sees it before it can call the tool.

Nothing in this package ever creates an invoice: the test suite uses an injected `fetch` mock, so no request leaves the process.

## Authentication

HTTP Basic, with the secret key as the username and an **empty password** (https://docs.moyasar.com/api/authentication). `MOYASAR_SECRET_KEY` is read at call time, so the server starts and lists tools without it; a tool call without the key fails with `AUTH_MISSING`. The key is never placed in a URL, a log line or an error message, and it is never committed.

```bash
export MOYASAR_SECRET_KEY=sk_test_...
```

Test keys are prefixed `sk_test_`, live keys `sk_live_`. All calls are HTTPS only.

Put the **full** secret key in `MOYASAR_SECRET_KEY`, not the key ID that stays visible in the dashboard. A request carrying only the ID is rejected with `401` and the message "You provided your secret key ID instead of the full secret key" (observed live on 2026-12-05). The full key is shown once, at creation time.

## Run

First run: the first `npx` run downloads about 93 dependencies and can take a little while; later runs start instantly.

```bash
pnpm install
pnpm build
MOYASAR_SECRET_KEY=sk_test_... node packages/mcp-moyasar/dist/bin.js
```

Claude Desktop config:

```json
{
  "mcpServers": {
    "moyasar": {
      "command": "node",
      "args": ["/absolute/path/to/open-mena-mcp/packages/mcp-moyasar/dist/bin.js"],
      "env": { "MOYASAR_SECRET_KEY": "sk_test_..." }
    }
  }
}
```

Once published to npm: `npx @open-mena-mcp/moyasar` works as the command instead.

## Develop

```bash
pnpm --filter @open-mena-mcp/moyasar build
pnpm --filter @open-mena-mcp/moyasar typecheck
pnpm --filter @open-mena-mcp/moyasar lint
pnpm --filter @open-mena-mcp/moyasar test
```

Tests are vitest with an injected fetch mock. **Zero live network calls**: URL construction, Basic auth headers, request bodies, error-type mapping, the rate limiter and all five handlers run against recorded response shapes. `src/stdio.test.ts` additionally spawns the built `dist/bin.js` and performs a real `initialize` + `tools/list` handshake over stdio (it skips when `dist/` has not been built, and it only lists tools, so it never calls the API).

## API behaviour relied on

All of it verified against the official docs on 2026-12-05:

- **Success**: a single JSON object for fetch/create, `{ payments, meta }` / `{ invoices, meta }` for list. `create_invoice` returns `201`.
- **Pagination** (https://docs.moyasar.com/api/pagination): `page` query param, 40 objects per page by default, newest first; `meta` carries `current_page`, `next_page`, `prev_page`, `total_pages`, `total_count`.
- **Errors** (https://docs.moyasar.com/api/errors): `{ "type", "message", "errors" }` with types `validation_error`, `invalid_request_error`, `authentication_error`, `record_not_found`, `rate_limit_error`, `account_inactive_error`, `api_error`, plus business types such as `used_given_id`. HTTP statuses 200/400/401/403/404/405/429/500/503. The client maps type first, then falls back to the HTTP status, onto `@open-mena-mcp/core` codes: `validation_error`/`invalid_request_error`/`used_given_id` → `INVALID_INPUT`, `authentication_error` → `AUTH_FAILED`, `record_not_found` → `NOT_FOUND`, `rate_limit_error` → `RATE_LIMITED`, `account_inactive_error`/`api_error` → `UPSTREAM_ERROR`.
- A declined card is **not** an API error: it returns 201 with the payment `status: failed`. Read the status, do not expect an exception.
- Payment statuses: `initiated`, `paid`, `authorized`, `failed`, `refunded`, `captured`, `voided`, `verified`, `expired`. Invoice statuses: `initiated`, `paid`, `failed`, `refunded`, `canceled`, `on_hold`, `expired`, `voided`. Both are used as the `status` filter enums.

## Doc verification notes and open ambiguities

Every endpoint, parameter and response field above was read from the rendered official docs before any code was written. Moyasar publishes **no OpenAPI/Swagger document** that could be downloaded (`/openapi.json`, `/openapi/openapi.json`, `/api/openapi.json` on `docs.moyasar.com` and `api.moyasar.com` all return 404, and the API-introduction page carries no spec link), so the API-reference pages themselves are the source of truth. Points where the docs are thinner than ideal, and how this package handles each:

1. **List response objects are not itemised.** The list pages show only `payments` / `invoices` arrays plus `meta`; the per-object schema lives on the fetch pages. List results are therefore returned exactly as the API sends them, untyped.
2. **`metadata` is documented as "object"** with no field spec. Typed here as a `string -> string` record, which matches the `metadata[key]` filter form and the examples.
3. **`expired_at` is labelled "timestamp"** but the text accepts an ISO date (`2017-01-12`) or datetime (`2018-01-01T09:55:14.000Z`). Accepted as a string, with the date-only caveat in the field description.
4. **No per-page-size parameter is documented** (only `page`), although the pagination page mentions 40 objects per page. Only `page` is exposed.
5. **Currency is not enumerated.** Validated as a 3-letter uppercase ISO-4217 code.
6. **Invoice idempotency is undocumented.** The idempotency page covers payment and payout creation via `given_id`; the create-invoice body has no `given_id`, so none is sent. Retrying a failed `create_invoice` can therefore create a second invoice. Confirm against Moyasar support before relying on invoice retries.
7. **Invoice page numbering collides in the sitemap**: both `03-bulk-invoice` and `03-list-invoice` exist; `03-list-invoice` is the "List Invoices" page used here.

## License

MIT

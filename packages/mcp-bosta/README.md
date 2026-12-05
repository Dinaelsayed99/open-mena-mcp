# @open-mena-mcp/bosta

MCP server for the [Bosta](https://bosta.co) v2 logistics API: track a delivery, search deliveries, list pickup locations and estimate a shipping fee.

Part of the [open-mena-mcp](https://github.com/Dinaelsayed99/open-mena-mcp) monorepo. All four tools are read-only and need a Bosta API key.

## Requirements

- Node 20 or later.
- A Bosta API key from the dashboard: **Settings → API Integration → Request OTP → Create API key**. A read-only key is enough for every tool here.

## Configuration

| Variable            | Required | Default                       | Purpose                                                                                                                                      |
| ------------------- | -------- | ----------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `BOSTA_API_KEY`     | yes      | none                          | Sent in the `Authorization` header exactly as Bosta's "Get Your API Key" page shows it. Never logged and never included in an error message. |
| `BOSTA_BASE_URL`    | no       | `https://app.bosta.co/api/v2` | API base URL. Use `https://stg-app.bosta.co/api/v2` for staging.                                                                             |
| `BOSTA_AUTH_PREFIX` | no       | empty                         | Text placed before the key in the header, for example `Bearer ` if your account expects that form.                                           |
| `BOSTA_TIMEOUT_MS`  | no       | `15000`                       | Per-request timeout.                                                                                                                         |
| `LOG_LEVEL`         | no       | `info`                        | `debug` adds debug logging on stderr.                                                                                                        |

Without a key the server still starts and lists its tools; each call then returns an `AUTH_MISSING` error result.

## Tools

| Tool                         | Method and path                             | What it does                                                                                                               |
| ---------------------------- | ------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `track_delivery`             | `GET /deliveries/business/{trackingNumber}` | One delivery by tracking number: state, masked state, addresses, receiver, COD, package specs, timestamps.                 |
| `list_deliveries`            | `POST /deliveries/search`                   | Search by `type`, `trackingNumbers`, `mobilePhones`, `businessReference` or `stateCodes`. At least one filter is required. |
| `list_pickup_locations`      | `GET /pickup-locations`                     | The business's pickup locations. Each `_id` is the `businessLocationId` used when creating deliveries.                     |
| `calculate_delivery_pricing` | `GET /pricing/shipment/calculator`          | Shipping fee estimate from `dropOffCity`, `pickupCity`, `cod`, `type` and `size`.                                          |

Responses are returned as Bosta sends them: the `{ success, message, data }` envelope is not reshaped, so nothing is hidden from the client.

## Run it

First run: the first `npx` run downloads about 93 dependencies and can take a little while; later runs start instantly.

### Claude Desktop

```json
{
  "mcpServers": {
    "bosta": {
      "command": "npx",
      "args": ["-y", "@open-mena-mcp/bosta"],
      "env": {
        "BOSTA_API_KEY": "your-api-key"
      }
    }
  }
}
```

### Claude Code

```bash
claude mcp add bosta -e BOSTA_API_KEY=your-api-key -- npx -y @open-mena-mcp/bosta
```

### From this monorepo

```bash
pnpm install
pnpm --filter @open-mena-mcp/bosta build
BOSTA_API_KEY=your-api-key node packages/mcp-bosta/dist/bin.js
```

## Endpoint verification

Every path, method and parameter in this package was taken from Bosta's own OpenAPI document, `https://docs.bosta.co/api/api.yaml` (OpenAPI 3.0.1, `info.version: 2.0.0`, `title: Bosta Server APIs`), which the reference at `https://docs.bosta.co/api/` is rendered from. Nothing here comes from memory, a third-party SDK or a blog post.

| Check                                                  | Result                                                                                                                                                                                              |
| ------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /deliveries/business/{trackingNumber}` documented | Yes, "Business view delivery", path parameter `trackingNumber`                                                                                                                                      |
| `POST /deliveries/search` documented                   | Yes, body schema `DeliverySearchParams`                                                                                                                                                             |
| `GET /pickup-locations` documented                     | Yes, "List business pickup-locations"                                                                                                                                                               |
| `GET /pricing/shipment/calculator` documented          | Yes, "Get Shipping fees estimate" with five query parameters                                                                                                                                        |
| HTTPS base URL                                         | `https://app.bosta.co/api/v2` answers; `http://` returns `308` to `https://`; `GET /api/v2/cities` returns `200`                                                                                    |
| Paths resolve on the live API                          | All four paths answer `401` `{"success":false,"message":"Invalid authorization token or API key.","errorCode":1028}` without a key, which shows the routes exist and only the credential is missing |

## Documented ambiguities

These are places where the official document is incomplete or inconsistent. Each one is handled as described, not guessed away:

1. **Base URL scheme.** The OpenAPI `servers` entry says `http://app.bosta.co/api/v2/`, but `http` redirects to `https` with `308`. This package defaults to `https`.
2. **Auth scheme.** `components.securitySchemes` declares both `Bearer` (`type: http, scheme: bearer`) and `ApiKey` (`type: apiKey, name: Authorization, in: header`), while the official "Get Your API Key" page shows `Authorization: <API_KEY>` with no `Bearer` prefix. The default is the header-only form; set `BOSTA_AUTH_PREFIX="Bearer "` if your account wants the prefix.
3. **`mobilePhones` type.** `DeliverySearchParams` declares `type: string` but the description talks about phone numbers in the plural and adds `items: string`. The tool takes a single string per call.
4. **`trackingNumbers` type.** Declared `type: array` of strings, with the example shown as a comma-joined string (`"5108002, 5108003"`). The tool sends an array, matching the declared type.
5. **No pagination on `/deliveries/search`.** `DeliverySearchParams` has no `page`, `limit` or `skip` field, and the response schema is a single-object example. The tool sends no pagination parameters and returns whatever the API answers.
6. **Pickup location pagination.** `GET /pickup-locations` declares `parameters: []`, yet its example response carries `page`, `limit` and `pages`. The tool sends no query parameters; the API's own defaults apply.
7. **Pricing parameters.** All five parameters of `/pricing/shipment/calculator` are `required: false` and the `200` response has no documented schema. The tool requires at least one parameter and returns the body unchanged.
8. **Two pricing endpoints.** `GET /pricing/calculator` is a _plan_ pricing endpoint (`tierIdSelector`, `pickupSectorId`, `vatIncluded`), not a shipment fee estimate, so it is not exposed here.
9. **Delivery type sets differ.** `search` accepts `SEND, CASH_COLLECTION, RETURN, RTO, EXCHANGE, CUSTOMER_RETURN_PICKUP`; the pricing calculator accepts `SEND, CASH_COLLECTION, CUSTOMER_RETURN_PICKUP, EXCHANGE, SIGN_AND_RETURN`. The two tools use their own enum, so a type valid in one is not silently accepted in the other.
10. **No published rate limits.** The document states none, so this package adds no local limiter.

## Errors

Failures come back as MCP error results carrying a code, so a client can show the message and decide what to do:

| Code             | When                                                                            |
| ---------------- | ------------------------------------------------------------------------------- |
| `AUTH_MISSING`   | `BOSTA_API_KEY` is not set                                                      |
| `AUTH_FAILED`    | HTTP 401 or 403, for example Bosta `errorCode` 1028                             |
| `NOT_FOUND`      | HTTP 404                                                                        |
| `INVALID_INPUT`  | The input fails the Zod schema, or a search or estimate was sent with no filter |
| `RATE_LIMITED`   | HTTP 429                                                                        |
| `TIMEOUT`        | No answer within `BOSTA_TIMEOUT_MS`                                             |
| `UPSTREAM_ERROR` | Any other HTTP error, a non-JSON body, or a network failure                     |

## Security notes

- The key is read from the environment only and sent only in the `Authorization` header. It is never written to a log line, a tool result or an error message, and a test asserts that.
- Every tool is annotated read-only. Nothing in this package creates, updates, terminates or deletes anything on Bosta.
- The test suite stubs `fetch`; no test makes a live request and no test needs a real key.

## Develop

```bash
pnpm --filter @open-mena-mcp/bosta build
pnpm --filter @open-mena-mcp/bosta typecheck
pnpm --filter @open-mena-mcp/bosta lint
pnpm --filter @open-mena-mcp/bosta test
```

32 tests: 6 for configuration, 11 for the HTTP client (auth header, query building, error mapping, timeout, key redaction), 9 for the tool-to-request mapping, and 6 for the MCP layer including a real stdio handshake against the built entrypoint.

## License

MIT

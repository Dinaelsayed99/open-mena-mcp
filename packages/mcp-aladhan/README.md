# @open-mena-mcp/aladhan

MCP server for the [AlAdhan API](https://aladhan.com/prayer-times-api): daily prayer times, Hijri/Gregorian date conversion and Qibla direction. Runs over stdio with the official `@modelcontextprotocol/sdk`, built on `@open-mena-mcp/core` (shared errors, rate limiter, logger) with Zod input schemas. No API key required.

## Tools

| Tool                           | Description                                                                                      | AlAdhan endpoint                                                                                                   | Doc source                               |
| ------------------------------ | ------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------ | ---------------------------------------- |
| `get_prayer_times_by_city`     | All daily prayer times for a city + country, with Hijri/Gregorian dates and calculation metadata | `GET /timingsByCity/{date}` (query: `city`_, `country`_, `state`, `method`, `school`, `timezonestring`, `iso8601`) | https://aladhan.com/prayer-times-api     |
| `get_prayer_times_by_coords`   | All daily prayer times for a latitude/longitude pair                                             | `GET /timings/{date}` (query: `latitude`_, `longitude`_, `method`, `school`, `timezonestring`, `iso8601`)          | https://aladhan.com/prayer-times-api     |
| `convert_date_hijri_gregorian` | Convert a date between Gregorian and Hijri calendars                                             | `GET /gToH/{date}` and `GET /hToG/{date}` (query: `calendarMethod`, `adjustment`)                                  | https://aladhan.com/islamic-calendar-api |
| `get_qibla_direction`          | Qibla direction in degrees clockwise from true north                                             | `GET /qibla/{latitude}/{longitude}`                                                                                | https://aladhan.com/qibla-api            |

`*` = required by the API. Base URL: `https://api.aladhan.com/v1`.

Every endpoint, query parameter, response shape and error shape above was verified against the official OpenAPI 3.1 specs served by AlAdhan before writing code:

- Prayer Times: https://api.aladhan.com/v1/documentation/openapi/prayer-times/yaml (behind https://aladhan.com/prayer-times-api)
- Qibla: https://api.aladhan.com/v1/documentation/openapi/qibla/yaml (behind https://aladhan.com/qibla-api)
- Islamic Calendar: https://api.aladhan.com/v1/documentation/openapi/islamic-calendar/yaml (behind https://aladhan.com/islamic-calendar-api)
- Calculation method ids (0-23 and 99) are enumerated in the prayer-times spec; details per method: https://aladhan.com/calculation-methods

Shapes relied on (all confirmed live against the API on 2026-12-05):

- Success envelope: `{ "code": 200, "status": "OK", "data": ... }`. Timings `data` carries `timings` (Fajr, Sunrise, Dhuhr, Asr, Sunset, Maghrib, Isha, Imsak, Midnight, Firstthird, Lastthird), `date` (hijri + gregorian) and `meta`. Qibla `data` is `{ latitude, longitude, direction }`. Conversion `data` is `{ hijri, gregorian }`.
- Error envelope: `{ "code": 400, "status": "BAD_REQUEST", "data": "<message>" }` and `{ "code": 404, "status": "NOT FOUND", "data": "<message>" }`. The client maps these onto `@open-mena-mcp/core` error codes (400 -> INVALID_INPUT, 404 -> NOT_FOUND, etc.).

## Run

First run: the first `npx` run downloads about 93 dependencies and can take a little while; later runs start instantly.

```bash
pnpm install
pnpm build
node packages/mcp-aladhan/dist/bin.js
```

Claude Desktop config:

```json
{
  "mcpServers": {
    "aladhan": {
      "command": "node",
      "args": ["/absolute/path/to/open-mena-mcp/packages/mcp-aladhan/dist/bin.js"]
    }
  }
}
```

Once published to npm: `npx @open-mena-mcp/aladhan` works as the command instead.

## Develop

```bash
pnpm --filter @open-mena-mcp/aladhan build
pnpm --filter @open-mena-mcp/aladhan typecheck
pnpm --filter @open-mena-mcp/aladhan lint
pnpm --filter @open-mena-mcp/aladhan test
```

Tests are vitest with an injected fetch mock. **Zero live network calls** - the suite never touches api.aladhan.com; URL construction, envelope unwrapping, error mapping, the rate limiter and all four tool handlers are tested against recorded envelopes.

## Notes

- Dates use the API's `DD-MM-YYYY` format; the `date` parameter defaults to today (UTC).
- `method` accepts 0-23 or 99 (custom). Common: 2 ISNA, 3 Muslim World League, 4 Umm Al-Qura, 5 Egyptian General Authority of Survey. Omit it to let the API pick the closest authority for the location.
- A polite local token-bucket rate limiter (from `@open-mena-mcp/core`) guards outbound calls.

## License

MIT

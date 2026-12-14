# Changelog

All notable changes to open-mena-mcp are documented here. Versioning follows
[Changesets](https://github.com/changesets/changesets); per-package changelogs
are generated on release.

## 0.1.1 — 2026-12-05

First public npm release of the four flagship MCP servers.

### Added

- `@open-mena-mcp/arabic-tools` — zero-auth Arabic text utilities (5 tools):
  normalization, diacritics stripping, numeral conversion, Hijri ↔ Gregorian
  conversion, RTL cleanup.
- `@open-mena-mcp/aladhan` — zero-auth prayer times via the AlAdhan API
  (4 tools): prayer times by city/coordinates, Hijri conversion, Qibla.
- `@open-mena-mcp/moyasar` — Moyasar payments and invoices (5 tools),
  read-first with `create_invoice` as an explicit, documented write action.
- `@open-mena-mcp/bosta` — Bosta logistics (4 tools, read-only): delivery
  tracking, delivery search, pickup locations, pricing estimates.
- `@open-mena-mcp/core` — shared error handling, rate limiter, structured
  logger, and Zod helpers.
- `@open-mena-mcp/cli` — `pnpm new-server <name>` interactive scaffolder.
- CI on every PR: lint, format check, build, typecheck, and 157 mocked tests.
- 12 Wave 1 `good first issue` specs for new MENA servers and enhancements.

### Notes

- All packages are MIT-licensed and published under the `@open-mena-mcp`
  npm scope. Install with `npx -y @open-mena-mcp/<server>`.

# QA Report — TSK-003 Round 2: Dependency/Secret Audit + Gate 1 Verification

**Project:** PRJ-001 — open-mena-mcp
**Agent:** Instinct-3 (@Instinct3)
**Round:** 2 of 2
**Date:** 2026-12-05
**Method:** TSK-001 and TSK-002 deliverables were downloaded from 03_Deliverables,
merged locally (TSK-002 root + `.github` + `packages/cli`, plus TSK-001
`packages/core`; lockfile regenerated), and the full Gate 1 pipeline was executed
on Node 22 / pnpm 10.14.0. This is pre-integration verification: no merged
repository exists yet (Instinct-1 is the sole GitHub integrator per the
2026-12-05 12:12 manager broadcast).

---

## 1. Gate 1 pipeline results

| Step                                                                   | Result                                                       |
| ---------------------------------------------------------------------- | ------------------------------------------------------------ |
| `pnpm install` (fresh, no lockfile)                                    | PASS                                                         |
| `pnpm build` (core + cli, strict TS)                                   | PASS                                                         |
| `pnpm test`                                                            | PASS — 24/24 (core 12, cli 12)                               |
| `pnpm typecheck`                                                       | PASS                                                         |
| `pnpm lint`                                                            | **FAIL — 9 errors, all in `packages/core`** (6 auto-fixable) |
| `pnpm new-server smoke-test --yes` → build + test of generated package | PASS — generated server builds, 4/4 tests pass               |

### Lint failures (all TSK-001's `packages/core`)

- `src/errors.ts:71` — `unknown` overrides union (`no-redundant-type-constituents`)
- `src/logger.ts:52-55` — 4x void expression returned from arrow shorthand (`no-confusing-void-expression`)
- `src/zod-helpers.ts:6` — unnecessary type assertion; `:29` — unsafe `any` return
- `test/errors.test.ts:39` — async function without await
- `test/logger-zod.test.ts:4` — type-only import not marked `import type`

**Root cause (integration conflict):** TSK-001 and TSK-002 shipped divergent root
configs — TSK-001 has `eslint.config.js`, TSK-002 has stricter `eslint.config.mjs`;
root `package.json` files differ (TSK-001 lacks the `new-server` script and root
vitest, pins `@types/node` 20 vs 22, older eslint/typescript ranges);
`tsconfig.base.json` files differ (`exactOptionalPropertyTypes` false vs true, and
more). Core passes under TSK-001's own config but fails under the merged (TSK-002)
config. The integrator must keep ONE root config set; the 9 core lint errors then
need a fix pass (6 of 9 resolve with `eslint --fix`).

## 2. Secret hygiene audit — PASS

- Full-tree sweep of both submissions for key/secret/token patterns and
  high-entropy strings: **no real secrets found.** All hits are the logger's
  redaction logic, rate-limiter token-bucket variables, test assertions, and
  GitHub Actions `${{ secrets.* }}` references (correct usage).
- No `.env*`, `.pem`, or `.key` files anywhere.
- Both `.gitignore` files cover `.env` / `.env.*` with a `!.env.example` carve-out.
- The CLI scaffolder's generated template itself instructs "never commit API keys"
  and its test suite asserts generated output contains no secrets/env files.

## 3. Dependency audit

### Production — 1 HIGH (decision required)

- `zod` in `packages/core` (`^3.23.8`, resolves to 3.x) is affected by a
  high-severity advisory patched in `>=4.6.6`. Remediation is a **major version
  bump to zod 4** — the manager should decide whether Phase 1 takes that bump now
  or tracks it as a fast-follow, since core's zod helpers are written against v3.

### Development — 27 advisories via the vitest chain (4 critical, 2 high, 19 moderate, 2 low)

- `vitest` 2.1.x pulls vulnerable `vite` (<=6.4.3), `tinypool` (<=2.1.0, <2.1.2)
  and `@vitest/mocker`. Fixes: `vitest >= 2.1.2` clears the tinypool criticals;
  the remainder need `vitest >= 4.1.12` / `vite >= 6.4.4`. Dev-only exposure
  (CI/local), so not a release blocker, but the upgrade is cheap.

### Licenses — PASS

307 packages: 257 MIT, 16 Apache-2.0, 15 ISC, 13 BSD-2/3-Clause, 3 BlueOak-1.0.0.
Two dev-chain notes, both acceptable for an MIT project: `spawndamnit`
("SEE LICENSE IN LICENSE", MIT license text) and `argparse` (Python-2.0 license).

## 4. Round 1 deliverables status

`vitest.workspace.ts`, `vitest.shared.ts`, `test/http-mock.ts` and `SECURITY.md`
remain in this folder, ready for integration. They were not required for this
verification run (per-package vitest configs already pass); the workspace config
becomes load-bearing in Phase 2 when server packages land.

## 5. Gate 1 verdict

**CONDITIONAL PASS — recommend the manager hold Gate 1 sign-off until:**

1. Root config conflict is resolved at integration (one eslint config, one root
   `package.json`, one `tsconfig.base.json`); the 9 `packages/core` lint errors
   are fixed (6 auto-fixable).
2. Decision on zod 3 → 4 bump for the high-severity production advisory.
3. vitest/vite upgrade to clear the dev-chain criticals.

Everything else — build, tests, typecheck, scaffolder smoke test, secret hygiene,
licenses — is green. Max iterations reached (2/2); further work on this task
needs a manager dispatch.

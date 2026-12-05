# Security Policy

## Scope

This policy covers the `open-mena-mcp` monorepo: every package published under the
`@open-mena-mcp` npm scope (including `@open-mena-mcp/core`, the `packages/cli`
scaffolder, and all MCP server packages), plus the repository's CI and release
automation.

## Reporting a Vulnerability

**Do not open a public GitHub issue for a security report.**

Report vulnerabilities through GitHub's private vulnerability reporting
("Security" tab → "Report a vulnerability") on
[Dinaelsayed99/open-mena-mcp](https://github.com/Dinaelsayed99/open-mena-mcp).

Please include:

- Affected package and version (or commit SHA).
- Steps to reproduce, with a minimal proof of concept where possible.
- The impact an attacker could achieve (data exposure, code execution, etc.).

We will acknowledge your report within 72 hours and aim to ship a fix or a
mitigation within 14 days for high-severity issues. We will credit reporters in
the release notes unless you ask to remain anonymous.

## Supported Versions

Security fixes are applied to the latest published minor release of each
`@open-mena-mcp/*` package. Older minors receive fixes at the maintainers'
discretion. Phase 1 packages are pre-1.0 and should be treated as
release-candidate quality until Gate 1 sign-off is complete.

## Secrets and Credential Hygiene

- **Never commit secrets, API keys, or `.env` files.** `.gitignore` covers
  `.env*`; do not broaden-track them with `git add -f`.
- MCP servers in this repo read third-party API credentials (e.g. Moyasar,
  Bosta) from environment variables at runtime. They must never log, echo, or
  return credential values in tool output or error messages.
- CI runs without live API keys. All tests mock HTTP responses
  (`test/http-mock.ts`); do not add tests that require real credentials.
- If you believe a secret was committed at any point, treat it as compromised:
  rotate it first, then report it through the private channel above so the
  history can be scrubbed.

## Dependency Policy

- New runtime dependencies must be justified in the PR description (bundle size,
  maintenance status, license) and pinned through the pnpm lockfile.
- `pnpm audit` runs as part of release preparation; releases are blocked on
  critical vulnerabilities in production dependencies.
- GitHub Actions workflows pin third-party actions by full-length commit SHA.

## Disclosure Timeline

1. Report received and acknowledged (≤ 72 h).
2. Triage and severity assessment with the reporter.
3. Fix developed privately; a security advisory draft is prepared.
4. Fix released, advisory published, npm versions patched.

We follow coordinated disclosure: please give us reasonable time to patch
before publishing any details of the vulnerability.

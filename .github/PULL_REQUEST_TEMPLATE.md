## Description

<!-- What does this PR change, and why? One or two short paragraphs. -->

## Type of change

- [ ] New MCP server
- [ ] New feature (non-breaking)
- [ ] Bug fix
- [ ] Documentation
- [ ] Refactor / chore
- [ ] Breaking change (describe the impact below)

## Related issue

<!-- Link the issue this PR closes, e.g. Closes #123. If there is no issue, say so. -->

## Testing

<!-- List the commands you ran and their result. All four must pass. -->

- [ ] `pnpm lint`
- [ ] `pnpm typecheck`
- [ ] `pnpm test`
- [ ] `pnpm build`

<!-- Paste relevant test output or a short summary of what was tested. -->

## Checklist

- [ ] Lint, typecheck, test, and build all pass
- [ ] Zod schemas on every new/changed tool input (no unvalidated inputs)
- [ ] Tests use mocked HTTP — no live keys, no network access in CI
- [ ] No secrets, API keys, or `.env` files committed
- [ ] Changeset added (`pnpm changeset`) if a published package changed
- [ ] Docs updated (README / server README) if behavior or setup changed
- [ ] New server endpoints verified against official docs (link them in the description)

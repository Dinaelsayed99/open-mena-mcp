# @open-mena-mcp/cli

Interactive scaffolder for the open-mena-mcp monorepo. Generates a runnable TypeScript MCP server package (official `@modelcontextprotocol/sdk` over stdio, Zod input schema, vitest suite with mocked HTTP, README) under `packages/<name>`.

## Usage

From the repo root:

```bash
pnpm install
pnpm build
pnpm new-server my-server
```

`pnpm new-server` walks you through the name, description, example tool name and author. Non-interactive use (CI, scripts):

```bash
pnpm new-server my-server --description "My server" --tool my_server_lookup --author "you" --yes
```

Flags: `--name/-n`, `--description/-d`, `--tool/-t`, `--author/-a`, `--dir`, `--yes/-y`, `--help/-h`.

## What it generates

```
packages/<name>/
├── package.json          # @open-mena-mcp/<name>, deps: @modelcontextprotocol/sdk + zod
├── tsconfig.json         # extends ../../tsconfig.base.json (strict)
├── tsconfig.build.json
├── vitest.config.ts
├── README.md
└── src/
    ├── index.ts          # stdio entrypoint
    ├── server.ts         # McpServer + Zod schema + example tool
    ├── client.ts         # HTTP client (mockable fetch)
    └── server.test.ts    # vitest, mocked HTTP, no API keys needed
```

## Develop

```bash
pnpm --filter @open-mena-mcp/cli build
pnpm --filter @open-mena-mcp/cli test
pnpm --filter @open-mena-mcp/cli lint
```

## License

MIT

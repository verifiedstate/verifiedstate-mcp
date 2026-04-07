# Contributing to verifiedstate-mcp

Thanks for helping improve the VerifiedState MCP client.

## Scope of this repository

This repo contains the **stdio MCP bridge** (`@verifiedstate/mcp`) and documentation for connecting editors and agents to the **hosted** VerifiedState MCP server. It does **not** include backend Workers, database schema, or `shared/` server utilities — those stay in the private infrastructure repo.

## How to contribute

1. Fork [verifiedstate/verifiedstate-mcp](https://github.com/verifiedstate/verifiedstate-mcp)
2. Create a branch (`git checkout -b fix/your-fix`)
3. Run `npm run build` after TypeScript changes
4. Commit with a clear message
5. Open a Pull Request

## Reporting issues

Open a GitHub issue with:

- MCP client (Cursor, Claude Code, Windsurf, other) and version if known
- Whether you use **stdio** (`npx`) or **remote URL** config
- What you expected vs what happened (redact API keys)

## Questions

- [Documentation](https://verifiedstate.ai/docs)
- [support@verifiedstate.ai](mailto:support@verifiedstate.ai)

#!/usr/bin/env node
/**
 * @verifiedstate/mcp — stdio MCP server that proxies to https://mcp.verifiedstate.ai/mcp
 *
 * Usage: VERIFIEDSTATE_API_KEY=vs_live_... npx @verifiedstate/mcp
 */
/**
 * MCP JSON config for Claude Code, Cursor, Windsurf, or any MCP client that runs a local command.
 */
export declare function getConfig(apiKey: string, namespaceId?: string): Record<string, unknown>;

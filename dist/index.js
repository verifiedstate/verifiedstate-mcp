#!/usr/bin/env node
"use strict";
/**
 * @verifiedstate/mcp — stdio MCP server that proxies to https://mcp.verifiedstate.ai/mcp
 *
 * Usage: VERIFIEDSTATE_API_KEY=vs_live_... npx @verifiedstate/mcp
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.getConfig = getConfig;
const MCP_URL = 'https://mcp.verifiedstate.ai/mcp';
/**
 * MCP JSON config for Claude Code, Cursor, Windsurf, or any MCP client that runs a local command.
 */
function getConfig(apiKey, namespaceId) {
    return {
        mcpServers: {
            verifiedstate: {
                command: 'npx',
                args: ['-y', '@verifiedstate/mcp'],
                env: {
                    VERIFIEDSTATE_API_KEY: apiKey,
                    ...(namespaceId ? { VERIFIEDSTATE_NAMESPACE_ID: namespaceId } : {}),
                },
            },
        },
    };
}
const API_KEY = process.env.VERIFIEDSTATE_API_KEY ?? '';
const NAMESPACE_ID = process.env.VERIFIEDSTATE_NAMESPACE_ID ?? '';
if (!API_KEY) {
    process.stderr.write('Warning: VERIFIEDSTATE_API_KEY not set. tools/call will require it.\n');
    process.stderr.write('Get one at https://verifiedstate.ai/keys\n');
}
// ── Tool list (mirrors hosted server; used for tools/list without round-trip) ──
const TOOLS = [
    {
        name: 'memory_ingest',
        description: 'Ingest raw content (conversation, document, user input) into verified memory. Creates an artifact and evidence spans. Returns artifact_id.',
        inputSchema: {
            type: 'object',
            properties: {
                namespace_id: { type: 'string' },
                content: { type: 'string' },
                source_type: { type: 'string' },
                source_id: { type: 'string' },
            },
            required: ['namespace_id', 'content', 'source_type'],
        },
    },
    {
        name: 'memory_query',
        description: 'Semantic search over verified memory. Returns ranked assertions with their active receipts.',
        inputSchema: {
            type: 'object',
            properties: {
                namespace_id: { type: 'string' },
                query_text: { type: 'string' },
                limit: { type: 'integer' },
                filters: { type: 'object' },
            },
            required: ['namespace_id', 'query_text'],
        },
    },
    {
        name: 'memory_verify',
        description: 'Run the verification ladder on an assertion. Produces a signed receipt and updates assertion status.',
        inputSchema: {
            type: 'object',
            properties: {
                assertion_id: { type: 'string' },
                namespace_id: { type: 'string' },
            },
            required: ['assertion_id', 'namespace_id'],
        },
    },
    {
        name: 'memory_health',
        description: 'Get memory health stats for a namespace: assertion counts, verification ratio, stale/expired, open conflicts.',
        inputSchema: {
            type: 'object',
            properties: { namespace_id: { type: 'string' } },
            required: ['namespace_id'],
        },
    },
    {
        name: 'meter_authorize',
        description: 'Create a Proof Meter capability that grants an agent a spend budget. Returns a signed capability token.',
        inputSchema: {
            type: 'object',
            properties: {
                namespace_id: { type: 'string' },
                authorized_agent_id: { type: 'string' },
                max_budget_cents: { type: 'integer' },
                currency: { type: 'string' },
                scope: { type: 'object' },
                expires_at: { type: 'string' },
                parent_capability_id: { type: 'string' },
                metadata: { type: 'object' },
            },
            required: ['namespace_id', 'authorized_agent_id', 'max_budget_cents'],
        },
    },
    {
        name: 'meter_spend',
        description: 'Record a spend event against a Proof Meter capability. Returns a signed, hash-chained receipt.',
        inputSchema: {
            type: 'object',
            properties: {
                namespace_id: { type: 'string' },
                actor_id: { type: 'string' },
                provider_id: { type: 'string' },
                usage_unit: { type: 'string' },
                usage_quantity: { type: 'number' },
                cost_cents: { type: 'integer' },
                occurred_at: { type: 'string' },
                capability_id: { type: 'string' },
                task_id: { type: 'string' },
                endpoint_class: { type: 'string' },
                pricing_version: { type: 'string' },
                metadata: { type: 'object' },
            },
            required: ['namespace_id', 'actor_id', 'provider_id', 'usage_unit', 'usage_quantity', 'cost_cents', 'occurred_at'],
        },
    },
    {
        name: 'meter_budget',
        description: 'Check remaining budget and spend summary for a Proof Meter capability.',
        inputSchema: {
            type: 'object',
            properties: { capability_id: { type: 'string' } },
            required: ['capability_id'],
        },
    },
    {
        name: 'meter_settle',
        description: 'Settle outstanding spend receipts into a Merkle-rooted settlement batch.',
        inputSchema: {
            type: 'object',
            properties: {
                namespace_id: { type: 'string' },
                capability_id: { type: 'string' },
                task_id: { type: 'string' },
            },
            required: ['namespace_id'],
        },
    },
    {
        name: 'meter_verify',
        description: 'Cryptographically verify a Proof Meter spend receipt (hash, signature, chain, Merkle inclusion).',
        inputSchema: {
            type: 'object',
            properties: { receipt_id: { type: 'string' } },
            required: ['receipt_id'],
        },
    },
    {
        name: 'meter_receipts',
        description: 'List and filter Proof Meter spend receipts for a namespace.',
        inputSchema: {
            type: 'object',
            properties: {
                namespace_id: { type: 'string' },
                capability_id: { type: 'string' },
                task_id: { type: 'string' },
                actor_id: { type: 'string' },
                provider_id: { type: 'string' },
                status: { type: 'string' },
                since: { type: 'string' },
                until: { type: 'string' },
                limit: { type: 'integer' },
                offset: { type: 'integer' },
            },
            required: ['namespace_id'],
        },
    },
    {
        name: 'session_save',
        description: 'Save current session state to VerifiedState. Call before ending a session — summary, files changed, decisions, next steps, blockers.',
        inputSchema: {
            type: 'object',
            properties: {
                project: { type: 'string' },
                summary: { type: 'string' },
                files_changed: { type: 'array', items: { type: 'string' } },
                decisions: { type: 'array', items: { type: 'string' } },
                next_steps: { type: 'array', items: { type: 'string' } },
                blockers: { type: 'array', items: { type: 'string' } },
            },
            required: ['project', 'summary'],
        },
    },
    {
        name: 'session_load',
        description: 'Load the last saved session state for a project. Call at the start of a session to resume context.',
        inputSchema: {
            type: 'object',
            properties: { project: { type: 'string' } },
            required: ['project'],
        },
    },
    {
        name: 'session_end',
        description: 'End the current session with an auto-generated summary. Optional — sessions auto-persist without this.',
        inputSchema: {
            type: 'object',
            properties: {
                project: { type: 'string' },
                namespace_id: { type: 'string' },
                summary: { type: 'string' },
            },
            required: ['project'],
        },
    },
];
function respond(id, result) {
    const msg = { jsonrpc: '2.0', id, result };
    const json = JSON.stringify(msg);
    process.stdout.write(`Content-Length: ${Buffer.byteLength(json)}\r\n\r\n${json}`);
}
function respondError(id, code, message) {
    const msg = { jsonrpc: '2.0', id, error: { code, message } };
    const json = JSON.stringify(msg);
    process.stdout.write(`Content-Length: ${Buffer.byteLength(json)}\r\n\r\n${json}`);
}
async function proxyToRemote(rpc) {
    const res = await fetch(MCP_URL, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${API_KEY}`,
        },
        body: JSON.stringify(rpc),
    });
    if (!res.ok) {
        return {
            jsonrpc: '2.0',
            id: rpc.id,
            error: { code: -32603, message: `Remote MCP server returned ${res.status}` },
        };
    }
    return (await res.json());
}
async function handleMessage(rpc) {
    const { method, id } = rpc;
    if (method === 'initialize') {
        respond(id, {
            protocolVersion: '2024-11-05',
            capabilities: { tools: {} },
            serverInfo: { name: 'verifiedstate-mcp', version: '1.1.0' },
        });
        return;
    }
    if (method === 'notifications/initialized') {
        return;
    }
    if (method === 'ping') {
        respond(id, {});
        return;
    }
    if (method === 'tools/list') {
        respond(id, { tools: TOOLS });
        return;
    }
    if (!API_KEY) {
        respondError(id, -32600, 'VERIFIEDSTATE_API_KEY environment variable is required. Get one at https://verifiedstate.ai/keys');
        return;
    }
    if (method === 'tools/call') {
        const params = rpc.params;
        if (params?.arguments && NAMESPACE_ID && !params.arguments.namespace_id) {
            params.arguments.namespace_id = NAMESPACE_ID;
        }
    }
    const response = await proxyToRemote(rpc);
    if (response.error) {
        respondError(id, response.error.code, response.error.message);
    }
    else {
        respond(id, response.result);
    }
}
let buffer = '';
function processBuffer() {
    while (true) {
        const headerEnd = buffer.indexOf('\r\n\r\n');
        if (headerEnd === -1)
            break;
        const header = buffer.slice(0, headerEnd);
        const match = header.match(/Content-Length:\s*(\d+)/i);
        if (!match) {
            const nlIndex = buffer.indexOf('\n');
            if (nlIndex === -1)
                break;
            const line = buffer.slice(0, nlIndex).trim();
            buffer = buffer.slice(nlIndex + 1);
            if (line) {
                try {
                    const rpc = JSON.parse(line);
                    handleMessage(rpc).catch((e) => {
                        process.stderr.write(`Error: ${e.message}\n`);
                    });
                }
                catch {
                    // skip invalid lines
                }
            }
            continue;
        }
        const contentLength = parseInt(match[1], 10);
        const bodyStart = headerEnd + 4;
        if (buffer.length < bodyStart + contentLength)
            break;
        const body = buffer.slice(bodyStart, bodyStart + contentLength);
        buffer = buffer.slice(bodyStart + contentLength);
        try {
            const rpc = JSON.parse(body);
            handleMessage(rpc).catch((e) => {
                process.stderr.write(`Error: ${e.message}\n`);
            });
        }
        catch {
            process.stderr.write('Failed to parse JSON-RPC message\n');
        }
    }
}
process.stdin.setEncoding('utf-8');
process.stdin.on('data', (chunk) => {
    buffer += chunk;
    processBuffer();
});
process.stdin.on('end', () => {
    process.exit(0);
});
process.stderr.write('VerifiedState MCP bridge started (stdio → ' + MCP_URL + ')\n');

// AGPL-3.0-or-later
// Runs a conversation through the Claude Code command line, so it can use a Claude subscription instead of an API key.
// Claude Code calls the tools itself, so a local MCP server passes each call to the runner and waits for its result.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { createInterface } from 'node:readline';
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { CallToolRequestSchema, ListToolsRequestSchema, type CallToolResult, type Tool } from '@modelcontextprotocol/sdk/types.js';
import type { Reply, StartChat, Tokens, ToolSpec } from './models.js';

const SERVER_NAME = 'zakatflow';

type Event = { call: Reply['calls'][number] } | { finished: Tokens } | { failed: string };
type CallTool = (name: string, args: unknown) => Promise<CallToolResult>;
interface Line {
    type?: string;
    message?: { content?: { type: string; text?: string }[] };
    is_error?: boolean;
    result?: string;
    usage?: { input_tokens?: number; cache_creation_input_tokens?: number; cache_read_input_tokens?: number; output_tokens?: number };
}

async function serveTools(tools: ToolSpec[], callTool: CallTool) {
    const listener = http.createServer((request, response) => {
        const server = new Server({ name: SERVER_NAME, version: '1.0.0' }, { capabilities: { tools: {} } });
        server.setRequestHandler(ListToolsRequestSchema, () => ({
            tools: tools.map(({ name, description, parameters }): Tool => ({ name, description, inputSchema: parameters as Tool['inputSchema'] })),
        }));
        server.setRequestHandler(CallToolRequestSchema, ({ params }) => callTool(params.name, params.arguments ?? {}));
        const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined });
        response.on('close', () => void server.close());
        server.connect(transport).then(() => transport.handleRequest(request, response)).catch(() => response.destroy());
    });
    await new Promise<void>((resolve) => { listener.listen(0, '127.0.0.1', resolve); });
    return listener;
}

export const cliArguments = (model: string, instructions: string, url: string) => [
    '--print', '--verbose', '--input-format', 'stream-json', '--output-format', 'stream-json',
    '--model', model, '--system-prompt', instructions,
    '--mcp-config', JSON.stringify({ mcpServers: { [SERVER_NAME]: { type: 'http', url } } }), '--strict-mcp-config',
    '--allowedTools', `mcp__${SERVER_NAME}`,
    // Nothing from this computer may reach the conversation: no built-in tools, settings, skills or saved sessions.
    '--tools', '', '--setting-sources', '', '--disable-slash-commands', '--no-session-persistence',
];

export function claudeCli(model: string, command = 'claude'): StartChat {
    return ({ instructions, tools }) => {
        const events: Event[] = [];
        let wake: (() => void) | undefined;
        const emit = (event: Event) => {
            events.push(event);
            wake?.();
        };
        const pending = new Map<string, (result: CallToolResult) => void>();
        let calls = 0;
        let text = '';

        const readLine = (raw: string) => {
            let line: Line;
            try {
                line = JSON.parse(raw) as Line;
            } catch {
                return; // Claude Code can print notices between the JSON lines.
            }
            if (line.type === 'assistant') {
                text += (line.message?.content ?? []).filter((part) => part.type === 'text').map((part) => `${part.text}\n`).join('');
            } else if (line.type === 'result') {
                const { input_tokens = 0, cache_creation_input_tokens = 0, cache_read_input_tokens: cached = 0, output_tokens = 0 } = line.usage ?? {};
                emit(line.is_error ? { failed: line.result ?? 'no reason given' }
                    : { finished: { input: input_tokens + cache_creation_input_tokens + cached, cached, output: output_tokens } });
            }
        };

        const open = async () => {
            const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'conversation-evals-'));
            const listener = await serveTools(tools, (name, args) => new Promise((resolve) => {
                const id = `call-${++calls}`;
                pending.set(id, resolve);
                emit({ call: { id, name, args: JSON.stringify(args) } });
            }));
            const env: NodeJS.ProcessEnv = { ...process.env, ENABLE_TOOL_SEARCH: 'false', CLAUDE_CODE_DISABLE_AUTO_MEMORY: '1' };
            // With a key present, Claude Code would bill the key instead of using the subscription.
            delete env.ANTHROPIC_API_KEY;
            const { port } = listener.address() as AddressInfo;
            const child = spawn(command, cliArguments(model, instructions, `http://127.0.0.1:${port}/mcp`), {
                cwd: folder, env, stdio: ['pipe', 'pipe', 'ignore'],
            });
            const lines = createInterface({ input: child.stdout }).on('line', readLine);
            child.stdin.on('error', () => {}); // The close event reports why it stopped.
            child.on('error', (error) => emit({ failed: error.message }));
            lines.on('close', () => emit({ failed: 'it stopped early' }));
            return { child, listener, folder };
        };
        const opened = open();

        const next = async (): Promise<Reply> => {
            while (!events.length) await new Promise<void>((resolve) => { wake = resolve; });
            const event = events.shift()!;
            if ('failed' in event) throw new Error(`Claude CLI: ${event.failed}`);
            const reply: Reply = 'call' in event ? { text, calls: [event.call] } : { text, calls: [], tokens: event.finished };
            text = '';
            return reply;
        };
        return {
            async say(words) {
                const { child } = await opened;
                child.stdin.write(`${JSON.stringify({ type: 'user', message: { role: 'user', content: words } })}\n`);
                return next();
            },
            giveResults(results) {
                for (const { id, output } of results) {
                    pending.get(id)?.(JSON.parse(output) as CallToolResult);
                    pending.delete(id);
                }
                return next();
            },
            async close() {
                const { child, listener, folder } = await opened;
                child.kill();
                listener.closeAllConnections();
                listener.close();
                fs.rmSync(folder, { recursive: true, force: true });
            },
        };
    };
}

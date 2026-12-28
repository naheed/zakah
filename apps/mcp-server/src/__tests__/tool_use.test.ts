/* Copyright (C) 2026 ZakatFlow · AGPL-3.0-or-later */
/** What the server counts about tool calls, over HTTP as an assistant makes them, and what it never sends or logs. */
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SURFACES, TOOL_METRICS, TOOLS } from '../../../web/supabase/functions/_shared/toolUse.js';
import { createApp } from '../app.js';
import * as linkKeys from '../link_keys.js';
import { resetPrices } from '../prices.js';
import * as supabase from '../supabase.js';
import { COUNTED_TOOLS, resetToolUse, sendCounts } from '../tool_use.js';

type Count = Record<string, unknown> & { metric_name: string; dim_1: string; dim_2: string };
const invoke = vi.fn();
const batches = (): Count[][] => invoke.mock.calls.filter(([name]) => name === 'count-tool-use').map(([, { body }]) => body.counts);
const estimates = () => invoke.mock.calls.filter(([name]) => name === 'track-zakat-calculation');
/** Sends what is waiting, and gives everything of one kind that was sent. */
const counted = async (metric: string) => {
    await sendCounts({ now: true });
    return batches().flat().filter(({ metric_name }) => metric_name === metric);
};

let server: Server;
let logged: ReturnType<typeof vi.spyOn>[];
async function connect(headers: Record<string, string> = { 'user-agent': 'Claude-User' }, options = {}) {
    server = createApp(options).listen(0, '127.0.0.1');
    await new Promise(resolve => server.once('listening', resolve));
    const client = new Client({ name: 'test', version: '1' });
    await client.connect(new StreamableHTTPClientTransport(new URL(`http://127.0.0.1:${(server.address() as AddressInfo).port}/mcp`), { requestInit: { headers } }));
    return async (name: string, args: Record<string, unknown> = {}) =>
        await client.callTool({ name, arguments: args }) as { isError?: boolean; structuredContent: { sessionId: string; revision: number } };
}

beforeEach(() => {
    vi.stubEnv('K_SERVICE', 'zakah-git');
    resetToolUse();
    resetPrices();
    invoke.mockReset().mockResolvedValue({ error: null });
    const row = { date: new Date().toISOString().slice(0, 10), gold_price: 4000, silver_price: 50 };
    const query = new Proxy({}, { get: (_target, name) => name === 'abortSignal' ? async () => ({ data: [row] }) : () => query }) as never;
    vi.spyOn(supabase, 'getSupabase').mockReturnValue({ functions: { invoke }, from: () => query } as never);
    logged = (['log', 'info', 'warn', 'error'] as const).map(level => vi.spyOn(console, level).mockImplementation(() => {}));
});
afterEach(async () => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
    server?.closeAllConnections();
    await new Promise(resolve => server?.close(resolve));
});

describe('a tool call', () => {
    it('is counted with the assistant, the tool, the result and the time, and nothing that was entered', async () => {
        const call = await connect();
        await call('calculate_zakat', { cash: 98_765, loans: 4_321, madhab: 'hanafi' });
        await call('get_market_prices');
        await call('calculate_zakat', { cash: 98_765, madhab: 'hanafi' });
        await call('calculate_zakat', { cash: 98_765, madhab: 'maliki' });
        // The first two were sent with the third call, and the last two together
        expect((await counted('tool_call')).slice(-1)).toEqual([{
            event_date: new Date().toISOString().slice(0, 10), surface: 'claude', metric_name: 'tool_call', dim_1: 'calculate_zakat', dim_2: 'ok',
            count: 2, error_count: 0, total_ms: expect.any(Number),
        }]);
        expect(JSON.stringify(batches())).not.toMatch(/98765|4321|hanafi|maliki|openai|session/);
        // The host keeps the address of each request, so no line may say which tool or method it was for
        expect(JSON.stringify(logged.flatMap(spy => spy.mock.calls))).not.toMatch(/98765|4321|hanafi|maliki|calculate_zakat/);
    });

    it.each([
        ['validation_error', 0, { cash: 'a lot, me@example.com' }],
        ['error', 1, { cash: 1, retirement_total: 5, four_oh_one_k: 5 }],
    ])('has the result %s', async (status, errors, args) => {
        const call = await connect();
        expect((await call('calculate_zakat', args)).isError).toBe(true);
        expect(await counted('tool_call')).toEqual([expect.objectContaining({ dim_1: 'calculate_zakat', dim_2: status, error_count: errors })]);
        expect(JSON.stringify(batches())).not.toContain('example.com');
    });

    it('of a tool that does not exist is not counted, because its name could be anything', async () => {
        const call = await connect();
        await call('me@example.com').catch(() => {});
        expect(await counted('tool_call')).toEqual([]);
    });

    it.each([['ChatGPT-User/1.0', 'chatgpt'], ['Cursor/1.0', 'cursor'], ['GeminiCLI/2', 'gemini'], ['node', 'mcp']])('from %s counts for %s', async (agent, surface) => {
        const call = await connect({ 'user-agent': agent });
        await call('view_legal', { document: 'terms' });
        expect(await counted('tool_call')).toEqual([expect.objectContaining({ surface })]);
    });

    it('is the only thing that is counted: connecting and listing tools are not', async () => {
        await connect();
        await sendCounts({ now: true });
        expect(batches()).toEqual([]);
    });
});

describe('signals', () => {
    const signals = async () => (await counted('tool_signal')).map(({ dim_1, dim_2, count }) => [dim_1, dim_2, count]);

    it('follow a step-by-step calculation', async () => {
        const call = await connect();
        const { structuredContent: { sessionId } } = await call('start_session', {});
        await call('add_asset', { sessionId, operation: 'set', expectedRevision: 0, assetType: 'cash', amount: 9_000 });
        await call('add_asset', { sessionId, operation: 'set', expectedRevision: 0, assetType: 'cash', amount: 8_000 });
        await call('add_asset', { sessionId, operation: 'set', expectedRevision: 1, assetType: 'cash', amount: 8_000 });
        await call('add_asset', { sessionId, operation: 'finish' });
        await call('add_asset', { sessionId, operation: 'set', expectedRevision: 2, assetType: 'stocks', amount: 5_000 });
        await call('add_asset', { sessionId, operation: 'set', expectedRevision: 3, assetType: 'active_trading', amount: 1_000 });
        expect(await signals()).toEqual([['stale_revision', 'add_asset', 1], ['correction', 'add_asset', 1], ['session_ready', 'add_asset', 1], ['possible_overlap', 'add_asset', 1]]);
    });

    it('say whether a report link could be made, and that the prices were not today\'s', async () => {
        const call = await connect();
        await call('calculate_zakat', { cash: 9_000 });
        await call('create_report_link', { cash: 9_000 });
        vi.spyOn(linkKeys, 'getDayKey').mockResolvedValue(null);
        resetPrices();
        vi.spyOn(supabase, 'getSupabase').mockReturnValue({ functions: { invoke } } as never);
        await call('calculate_zakat', { cash: 9_000 });
        await call('create_report_link', { cash: 9_000 });
        expect(await signals()).toEqual([
            ['report_link', 'calculate_zakat', 1], ['report_link', 'create_report_link', 1],
            ['no_report_link', 'calculate_zakat', 1], ['fallback_prices', 'calculate_zakat', 1], ['no_report_link', 'create_report_link', 1]]);
    });
});

describe('what is not counted', () => {
    it.each([['a test copy', 'zakatflow-mcp-test', {}], ['our own check', 'zakah-git', { 'x-zakatflow-eval': '1' }]])('%s, neither the call nor the estimate', async (_what, service, headers) => {
        vi.stubEnv('K_SERVICE', service);
        const call = await connect(headers);
        await call('calculate_zakat', { cash: 9_000 });
        await call('compare_madhabs', { cash: 9_000, methodologies: ['hanafi', 'maliki'] });
        await sendCounts({ now: true });
        expect(batches()).toEqual([]);
        expect(estimates()).toEqual([]);
    });
});

it('counts requests above the limit', async () => {
    const call = await connect(undefined, { rateLimitPerMinute: 3 });
    for (let i = 0; i < 4; i++) await call('view_legal', { document: 'terms' }).catch(() => {});
    expect((await counted('rate_limited')).reduce((sum, { count }) => sum + Number(count), 0)).toBeGreaterThan(0);
});

describe('sending', () => {
    it('happens at most once a minute, with a later request, and no answer waits for it', async () => {
        const call = await connect();
        const now = vi.spyOn(Date, 'now');
        const time = Date.now();
        invoke.mockImplementation((name: string) => name === 'count-tool-use' ? new Promise(() => {}) : Promise.resolve({ error: null }));
        await call('view_legal', { document: 'terms' });
        expect(batches()).toHaveLength(0);
        await call('view_legal', { document: 'terms' });
        expect(batches()).toHaveLength(1);
        await call('view_legal', { document: 'terms' });
        expect(batches()).toHaveLength(1);
        now.mockReturnValue(time + 61_000);
        await call('view_legal', { document: 'terms' });
        expect(batches().map(([{ count }]) => count)).toEqual([1, 2]);
    });

    it('is tried again when the function refused, and not when the answer was lost', async () => {
        const call = await connect();
        const answer = (error: unknown) => invoke.mockResolvedValueOnce({ error });
        await call('view_legal', { document: 'terms' });
        answer({ name: 'FunctionsHttpError', message: 'no' });
        await sendCounts({ now: true });
        answer({ name: 'FunctionsFetchError', message: 'lost' });
        await sendCounts({ now: true });
        await sendCounts({ now: true });
        expect(batches()).toHaveLength(2);
        expect(batches()[1]).toEqual(batches()[0]);
    });
});

it('has the same labels as the function that accepts them, with every tool', async () => {
    vi.stubEnv('K_SERVICE', '');
    const client = new Client({ name: 'test', version: '1' });
    await connect();
    await client.connect(new StreamableHTTPClientTransport(new URL(`http://127.0.0.1:${(server.address() as AddressInfo).port}/mcp`)));
    expect(COUNTED_TOOLS).toEqual(TOOLS);
    expect(TOOLS).toEqual(expect.arrayContaining((await client.listTools()).tools.map(({ name }) => name)));
    expect(SURFACES).toEqual(['chatgpt', 'claude', 'gemini', 'cursor', 'mcp']);
    expect(Object.keys(TOOL_METRICS)).toEqual(['tool_call', 'tool_signal', 'rate_limited']);
});

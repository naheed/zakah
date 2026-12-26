import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { calculateZakat, defaultFormData } from '@zakatflow/core';
import { createApp } from '../app.js';
import { resetWidgetHtmlCache } from '../widget/template.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const packageVersion = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../../package.json'), 'utf-8')).version;
const WIDGET_DIR = path.resolve(__dirname, '../../../chatgpt-widget');
const WIDGET_DIST_HTML = path.join(WIDGET_DIR, 'dist/index.html');

let server: Server;
let baseUrl: string;

async function connect() {
    const client = new Client({ name: 'test', version: '1.0.0' });
    await client.connect(new StreamableHTTPClientTransport(new URL(`${baseUrl}/mcp`)));
    return client;
}

const text = (result: unknown) =>
    (result as { content: { text: string }[] }).content[0].text;

beforeAll(async () => {
    if (!fs.existsSync(WIDGET_DIST_HTML)) {
        execFileSync('npm', ['run', 'build'], { cwd: WIDGET_DIR, stdio: 'pipe' });
        resetWidgetHtmlCache();
    }
    server = createApp().listen(0);
    await new Promise((resolve) => server.once('listening', resolve));
    baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
}, 30_000);

afterAll(() => {
    server.close();
});

describe('Streamable HTTP server', () => {
    it('reports health and the released version', async () => {
        const res = await fetch(`${baseUrl}/health`);
        expect(res.status).toBe(200);
        expect(await res.json()).toEqual({ status: 'ok', version: packageVersion });
    });

    it('rejects GET /mcp', async () => {
        const res = await fetch(`${baseUrl}/mcp`);
        expect(res.status).toBe(405);
        expect(res.headers.get('allow')).toBe('POST');
    });

    it('lists tools and calculates zakat', async () => {
        const client = await connect();
        expect(client.getServerVersion()).toMatchObject({ name: 'ZakatFlow', version: packageVersion });
        const names = (await client.listTools()).tools.map((t) => t.name);
        expect(names).toEqual(expect.arrayContaining(['calculate_zakat', 'compare_madhabs', 'start_session']));

        const result = await client.callTool({ name: 'calculate_zakat', arguments: { cash: 100000 } });
        expect(result.isError).toBeFalsy();
        expect((result.structuredContent as { zakatDue: number }).zakatDue).toBeCloseTo(2500, 0);
        await client.close();
    });

    it('applies the one-time retirement assessment only when asked to', async () => {
        const client = await connect();
        const due = async (args: Record<string, unknown>) => {
            const result = await client.callTool({
                name: 'calculate_zakat',
                arguments: { cash: 0, four_oh_one_k: 100000, madhab: 'bradford', ...args },
            });
            return (result.structuredContent as { zakatDue: number }).zakatDue;
        };
        expect(await due({ over_59_half: true })).toBeCloseTo(750);
        expect(await due({ over_59_half: true, first_retirement_access_year: true })).toBeCloseTo(1875);
        expect(await due({ first_retirement_access_year: true })).toBeCloseTo(1875);
        await client.close();
    });

    it('does not log financial figures', async () => {
        const spies = (['log', 'info', 'warn', 'error'] as const).map((m) => vi.spyOn(console, m));
        const client = await connect();
        await client.callTool({
            name: 'calculate_zakat',
            arguments: { cash: 98765, loans: 4321, monthly_mortgage: 1234, madhab: 'hanafi' },
        });
        await client.close();
        const output = JSON.stringify(spies.flatMap((s) => s.mock.calls));
        spies.forEach((s) => s.mockRestore());
        expect(output).toContain('/mcp');
        expect(output).not.toMatch(/98765|4321|1234|ZMCS/);
    });

    it("applies each methodology's own nisab standard", async () => {
        type Result = { zakatDue: number; isAboveNisab: boolean; nisab: number; reportLink: string };
        const client = await connect();
        // Between the silver and gold thresholds
        const calculate = async (args: Record<string, unknown>) =>
            (await client.callTool({ name: 'calculate_zakat', arguments: { cash: 5000, ...args } }))
                .structuredContent as Result;
        const linkData = (link: string) => JSON.parse(atob(new URL(link).searchParams.get('data')!));

        const hanafi = await calculate({ madhab: 'hanafi' });
        expect(hanafi.isAboveNisab).toBe(true);

        for (const madhab of ['shafii', 'maliki', 'qaradawi']) {
            const result = await calculate({ madhab });
            expect(result.isAboveNisab).toBe(false);
            expect(result.zakatDue).toBe(0);
            expect(linkData(result.reportLink).nisabStandard).toBe('gold');
        }

        // An explicit choice still wins
        expect((await calculate({ madhab: 'shafii', nisab_standard: 'silver' })).isAboveNisab).toBe(true);

        const comparison = (await client.callTool({
            name: 'compare_madhabs',
            arguments: { cash: 5000, methodologies: ['hanafi', 'shafii'] },
        })).structuredContent as { comparisons: Result[] };
        expect(comparison.comparisons.map((c) => c.isAboveNisab)).toEqual([true, false]);

        const report = text(await client.callTool({
            name: 'create_report_link',
            arguments: { cash: 5000, madhab: 'maliki' },
        }));
        expect(linkData(report.match(/\((http[^)]+)\)/)![1]).nisabStandard).toBe('gold');
        await client.close();
    });

    it('keeps a calculation session across separate connections', async () => {
        const first = await connect();
        const id = text(await first.callTool({ name: 'start_session', arguments: {} })).split('ID: ')[1];
        await first.close();

        const second = await connect();
        const result = await second.callTool({
            name: 'add_asset',
            arguments: { sessionId: id, assetType: 'cash', amount: 100000 },
        });
        expect(text(result)).toContain('Provisional subtotal, not a final estimate: $2500.00');
        expect((result.structuredContent as { type: string; assets: unknown[] }).type).toBe('session_progress');
        expect((result.structuredContent as { assets: unknown[] }).assets).toHaveLength(1);
        await second.close();
    });

    it('satisfies OpenAI MCP tool metadata, annotations, instructions, and outputSchema contracts', async () => {
        const client = await connect();
        const instructions = client.getInstructions();
        expect(instructions).toBeTruthy();
        expect(instructions!.length).toBeLessThanOrEqual(512);

        const { tools } = await client.listTools();
        const names = tools.map((t) => t.name);
        expect(names).not.toContain('delete_my_data');

        for (const tool of tools) {
            expect(tool.title, `${tool.name} should have top-level title`).toBeTruthy();
            expect(tool.description, `${tool.name} should have description`).toBeTruthy();
            // Guided sessions keep balances in memory, and each estimate saves an anonymized usage record.
            // No public tool deletes or reaches outside.
            const session = ['start_session', 'add_asset'].includes(tool.name);
            const saves = session || ['calculate_zakat', 'compare_madhabs'].includes(tool.name);
            expect(tool.annotations, tool.name).toEqual({
                readOnlyHint: !saves, destructiveHint: false, openWorldHint: false, idempotentHint: !session,
            });
        }

        const expectedOutputSchema = [
            'calculate_zakat',
            'compare_madhabs',
            'list_methodologies',
            'get_nisab_info',
            'get_market_prices',
            'create_report_link',
            'view_legal',
            'parse_blob_input',
            'start_session',
            'add_asset',
        ];
        for (const name of expectedOutputSchema) {
            const tool = tools.find((t) => t.name === name);
            expect(tool?.outputSchema, `${name} should declare outputSchema`).toBeDefined();
        }

        // Exercise every read-only tool to verify runtime structuredContent matches outputSchema
        const protoErr = await client.callTool({ name: 'get_agent_protocol', arguments: { methodology_id: 'nonexistent' } });
        expect(protoErr.isError).toBe(true);
        expect(text(protoErr)).toContain('hanafi');
        expect(text(protoErr)).toContain('shafii');

        const protoOk = await client.callTool({ name: 'get_agent_protocol', arguments: { methodology_id: 'hanafi' } });
        expect(protoOk.isError).toBeFalsy();

        const listRes = await client.callTool({ name: 'list_methodologies', arguments: {} });
        expect(listRes.isError).toBeFalsy();

        const nisabOk = await client.callTool({ name: 'get_nisab_info', arguments: { methodology_id: 'hanafi' } });
        expect(nisabOk.isError).toBeFalsy();

        const nisabErr = await client.callTool({ name: 'get_nisab_info', arguments: { methodology_id: 'invalid_id' } });
        expect(nisabErr.isError).toBe(true);

        const marketRes = await client.callTool({ name: 'get_market_prices', arguments: { currency: 'USD' } });
        expect(marketRes.isError).toBeFalsy();

        const legalRes = await client.callTool({ name: 'view_legal', arguments: { document: 'privacy' } });
        expect(legalRes.isError).toBeFalsy();
        expect(text(legalRes)).not.toContain('delete_my_data');

        const parsedRes = await client.callTool({
            name: 'parse_blob_input',
            arguments: { blob: 'I have $50,000 in cash, $10k in gold, and $1.5m in retirement' },
        });
        expect(parsedRes.isError).toBeFalsy();
        expect((parsedRes.structuredContent as { assets: Record<string, number> }).assets).toMatchObject({
            cash: 50000,
            gold: 10000,
            retirement: 1500000,
        });

        // Words starting with m/k (e.g., monthly, kept) must not act as multipliers
        const boundaryRes = await client.callTool({
            name: 'parse_blob_input',
            arguments: { blob: 'cash: $5,000 monthly savings and gold: $2,000 kept in vault' },
        });
        expect(boundaryRes.isError).toBeFalsy();
        expect((boundaryRes.structuredContent as { assets: Record<string, number> }).assets).toMatchObject({
            cash: 5000,
            gold: 2000,
        });

        await client.close();
    });

    it('rejects unknown fields instead of ignoring them', async () => {
        const client = await connect();
        const calls = [
            { name: 'calculate_zakat', arguments: { cash: 25000, stocks: 40000, credit_card_balance: 3000 } },
            { name: 'compare_madhabs', arguments: { methodologies: ['hanafi', 'shafii'], cash: 15000, credit_card_balance: 3000 } },
            { name: 'create_report_link', arguments: { cash: 15000, crypto: 5000 } },
        ];
        for (const call of calls) {
            const result = await client.callTool(call);
            expect(result.isError, call.name).toBe(true);
            expect(JSON.stringify(result.content)).toContain(Object.keys(call.arguments).at(-1));
        }
        const { tools } = await client.listTools();
        for (const tool of tools.filter((t) => Object.keys(t.inputSchema.properties ?? {}).length > 0)) {
            expect(tool.inputSchema.additionalProperties, tool.name).toBe(false);
        }
        await client.close();
    });

    it('rejects overlapping amounts, but accepts a zero alongside a real one', async () => {
        const client = await connect();
        const calculate = (args: Record<string, unknown>) =>
            client.callTool({ name: 'calculate_zakat', arguments: { cash: 0, over_59_half: true, ...args } });

        for (const args of [
            { gold_value: 10000, gold_grams: 1000 },
            { silver_value: 10000, silver_grams: 1000 },
            { retirement_total: 100000, traditional_ira: 50000 },
        ]) {
            const result = await calculate(args);
            expect(result.isError).toBe(true);
            expect(JSON.stringify(result.content)).toContain('not both');
        }

        const total = async (args: Record<string, unknown>) =>
            ((await calculate(args)).structuredContent as { totalAssets: number }).totalAssets;
        expect(await total({ retirement_total: 100000, four_oh_one_k: 0 })).toBe(await total({ retirement_total: 100000 }));
        expect(await total({ gold_value: 0, gold_grams: 100 })).toBeGreaterThan(0);
        await client.close();
    });

    it('requires different methodologies to compare', async () => {
        const client = await connect();
        const result = await client.callTool({
            name: 'compare_madhabs',
            arguments: { methodologies: ['hanafi', 'hanafi'], cash: 15000 },
        });
        expect(result.isError).toBe(true);
        expect(JSON.stringify(result.content)).toContain('different methodologies');
        await client.close();
    });

    it('says that report links reveal the amounts', async () => {
        const client = await connect();
        for (const name of ['calculate_zakat', 'create_report_link']) {
            const result = await client.callTool({ name, arguments: { cash: 15000 } });
            expect(JSON.stringify(result.content), name).toContain('anyone who has it can see them');
        }
        await client.close();
    });

    it('does not double-count detailed retirement fields and routes REITs via reits_rate', async () => {
        const client = await connect();

        const simple = (await client.callTool({
            name: 'calculate_zakat',
            arguments: { cash: 10000, retirement_total: 100000, over_59_half: true, madhab: 'maliki' },
        })).structuredContent as { totalAssets: number; zakatDue: number };

        // The same 100k split across pre-tax accounts must match the simple total
        const detailedPreTax = (await client.callTool({
            name: 'calculate_zakat',
            arguments: {
                cash: 10000,
                traditional_ira: 50000,
                four_oh_one_k: 50000,
                over_59_half: true,
                madhab: 'maliki',
            },
        })).structuredContent as { totalAssets: number; zakatDue: number };

        expect(detailedPreTax.totalAssets).toBeCloseTo(simple.totalAssets, 2);
        expect(detailedPreTax.zakatDue).toBeCloseTo(simple.zakatDue, 2);

        // No tax is deducted from the 30k in Roth accounts after 59½
        const detailedWithRoth = (await client.callTool({
            name: 'calculate_zakat',
            arguments: {
                cash: 10000,
                roth_ira_contributions: 20000,
                roth_ira_earnings: 10000,
                traditional_ira: 30000,
                four_oh_one_k: 40000,
                over_59_half: true,
                madhab: 'maliki',
            },
        })).structuredContent as { totalAssets: number; zakatDue: number };

        expect(detailedWithRoth.totalAssets).toBeCloseTo(simple.totalAssets + 30000 * 0.25, 2);

        // AMJA sets reits_rate: 0.0 while Bradford sets reits_rate: 0.30
        const amjaReits = (await client.callTool({
            name: 'calculate_zakat',
            arguments: { cash: 10000, reits: 100000, madhab: 'amja' },
        })).structuredContent as { totalAssets: number };
        const bradfordReits = (await client.callTool({
            name: 'calculate_zakat',
            arguments: { cash: 10000, reits: 100000, madhab: 'bradford' },
        })).structuredContent as { totalAssets: number };

        expect(amjaReits.totalAssets).toBeCloseTo(10000, 2);
        expect(bradfordReits.totalAssets).toBeCloseTo(40000, 2);

        // create_report_link supports tahir_anwar and returns compact link
        const tahirReport = await client.callTool({
            name: 'create_report_link',
            arguments: { cash: 10000, madhab: 'tahir_anwar' },
        });
        expect(tahirReport.isError).toBeFalsy();
        const tahirLink = (tahirReport.structuredContent as { reportLink: string }).reportLink;
        expect(tahirLink.length).toBeLessThan(300);
        expect(JSON.parse(atob(new URL(tahirLink).searchParams.get('data')!)).madhab).toBe('tahir_anwar');

        await client.close();
    });

    it('serves OpenAI domain verification challenge and hides X-Powered-By', async () => {
        const healthRes = await fetch(`${baseUrl}/health`);
        expect(healthRes.headers.get('x-powered-by')).toBeNull();

        const prev = process.env.OPENAI_APPS_CHALLENGE_TOKEN;
        try {
            delete process.env.OPENAI_APPS_CHALLENGE_TOKEN;
            const missing = await fetch(`${baseUrl}/.well-known/openai-apps-challenge`);
            expect(missing.status).toBe(404);

            process.env.OPENAI_APPS_CHALLENGE_TOKEN = 'test-challenge-token-123';
            const present = await fetch(`${baseUrl}/.well-known/openai-apps-challenge`);
            expect(present.status).toBe(200);
            expect(present.headers.get('content-type')).toContain('text/plain');
            expect(await present.text()).toBe('test-challenge-token-123');
        } finally {
            if (prev === undefined) delete process.env.OPENAI_APPS_CHALLENGE_TOKEN;
            else process.env.OPENAI_APPS_CHALLENGE_TOKEN = prev;
        }
    });

    it('rate-limits excessive requests to /mcp', async () => {
        const limitedServer = createApp({ rateLimitPerMinute: 2 }).listen(0);
        await new Promise((resolve) => limitedServer.once('listening', resolve));
        const limitedUrl = `http://127.0.0.1:${(limitedServer.address() as AddressInfo).port}/mcp`;
        const payload = JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list', params: {} });
        const headers = { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' };

        try {
            expect((await fetch(limitedUrl, { method: 'POST', headers, body: payload })).status).toBe(200);
            expect((await fetch(limitedUrl, { method: 'POST', headers, body: payload })).status).toBe(200);
            const blocked = await fetch(limitedUrl, { method: 'POST', headers, body: payload });
            expect(blocked.status).toBe(429);
            expect(blocked.headers.get('retry-after')).toBeTruthy();
        } finally {
            limitedServer.close();
        }
    });

    it('bounds SessionStore by MAX_SESSIONS and TTL', async () => {
        const { SessionStore, MAX_SESSIONS, SESSION_TTL_MS } = await import('../session/store.js');
        SessionStore.clear();

        const first = SessionStore.create();
        for (let i = 0; i < MAX_SESSIONS; i++) {
            SessionStore.create();
        }
        expect(SessionStore.size()).toBe(MAX_SESSIONS);
        expect(SessionStore.get(first.id)).toBeUndefined();

        vi.useFakeTimers();
        try {
            SessionStore.clear();
            const expiring = SessionStore.create();
            vi.advanceTimersByTime(SESSION_TTL_MS + 1);
            expect(SessionStore.get(expiring.id)).toBeUndefined();
            expect(SessionStore.size()).toBe(0);
        } finally {
            vi.useRealTimers();
            SessionStore.clear();
        }
    });

    it('serves self-contained bundled widget HTML with least-privilege CSP', async () => {
        const client = await connect();
        const resource = await client.readResource({ uri: 'ui://zakatflow/calculator-widget.html' });
        expect(resource.contents).toHaveLength(1);

        const content = resource.contents[0] as {
            uri: string;
            mimeType: string;
            text: string;
            _meta?: {
                ui?: { domain?: string; csp?: { connectDomains?: string[]; resourceDomains?: string[] } };
                'openai/widgetDomain'?: string;
                'openai/widgetCSP'?: {
                    connect_domains?: string[];
                    resource_domains?: string[];
                    redirect_domains?: string[];
                };
            };
        };

        expect(content.mimeType).toBe('text/html;profile=mcp-app');
        expect(content.text).toContain('<div id="root"></div>');
        expect(content.text).toContain('<script type="module">');
        expect(content.text).toContain('<style>');
        expect(content.text).not.toMatch(/<script\b[^>]*src=/i);
        expect(content.text).not.toMatch(/<link\b[^>]*rel="stylesheet"/i);

        // Claude refuses to render a widget whose ui.domain is not a claudemcpcontent.com origin
        expect(content._meta?.ui?.domain).toBeUndefined();
        expect(content._meta?.['openai/widgetDomain']).toBe('https://mcp.zakatflow.org');
        expect(content._meta?.ui?.csp?.connectDomains).toEqual([]);
        expect(content._meta?.ui?.csp?.resourceDomains).toEqual([]);
        expect(content._meta?.['openai/widgetCSP']?.connect_domains).toEqual([]);
        expect(content._meta?.['openai/widgetCSP']?.resource_domains).toEqual([]);
        expect(content._meta?.['openai/widgetCSP']?.redirect_domains).toEqual(['https://zakatflow.org']);

        await client.close();
    });

    it('returns methodology rules without agent instructions', async () => {
        const client = await connect();
        const listed = (await client.callTool({ name: 'list_methodologies', arguments: {} })).structuredContent as {
            methodologies: { id: string }[];
        };
        const ids = listed.methodologies.map((m) => m.id);
        expect(ids).toHaveLength(8);

        for (const id of ids) {
            const res = await client.callTool({ name: 'get_agent_protocol', arguments: { methodology_id: id } });
            const rules = JSON.parse(text(res));
            expect(rules.methodology_id).toBe(id);
            expect(rules.assets).toBeDefined();
            expect(rules.liabilities).toBeDefined();
            expect(text(res)).not.toMatch(/agent_persona|You are a/i);

            // Every listed ID must work in the calculator
            const calc = await client.callTool({ name: 'calculate_zakat', arguments: { cash: 50000, madhab: id } });
            expect(calc.isError, id).toBeFalsy();
        }

        const alias = await client.callTool({ name: 'get_agent_protocol', arguments: { methodology_id: 'hanafi-standard' } });
        expect(JSON.parse(text(alias)).methodology_id).toBe('hanafi');
        await client.close();
    });

    it('rejects negative amounts with an error that names the field', async () => {
        const client = await connect();
        const calls = [
            { name: 'calculate_zakat', arguments: { cash: 100, stocks: -5 }, field: 'stocks' },
            { name: 'compare_madhabs', arguments: { methodologies: ['hanafi', 'shafii'], cash: -5 }, field: 'cash' },
            { name: 'create_report_link', arguments: { cash: -5 }, field: 'cash' },
        ];
        for (const { field, ...call } of calls) {
            const res = await client.callTool(call);
            expect(res.isError, call.name).toBe(true);
            expect(text(res)).toContain(field);
        }
        await client.close();
    });

    it('lets a session entry be corrected but not taken below zero', async () => {
        const client = await connect();
        const started = await client.callTool({ name: 'start_session', arguments: {} });
        const { sessionId } = started.structuredContent as { sessionId: string };
        const add = (amount: number) =>
            client.callTool({ name: 'add_asset', arguments: { sessionId, assetType: 'cash', amount } });

        expect((await add(20000)).isError).toBeFalsy();
        expect((await add(-5000)).structuredContent).toMatchObject({ runningZakat: 375 });
        const tooLow = await add(-20000);
        expect(tooLow.isError).toBe(true);
        expect(text(tooLow)).toContain('$15000');
        await client.close();
    });

    it('counts gold, silver and stocks in a session the same way calculate_zakat does', async () => {
        const client = await connect();
        const started = await client.callTool({ name: 'start_session', arguments: {} });
        const { sessionId } = started.structuredContent as { sessionId: string };
        let last;
        for (const [assetType, amount] of [['cash', 20000], ['gold', 10000], ['silver', 2000], ['stocks', 15000]]) {
            last = await client.callTool({ name: 'add_asset', arguments: { sessionId, assetType, amount } });
        }
        // Bradford: 20,000 + 10,000 + 2,000 + 30% of 15,000
        expect(last?.structuredContent).toMatchObject({ runningZakat: 912.5 });

        const direct = await client.callTool({
            name: 'calculate_zakat',
            arguments: { cash: 20000, gold_value: 10000, silver_value: 2000, stocks: 15000 },
        });
        expect(direct.structuredContent).toMatchObject({ zakatDue: 912.5 });
        await client.close();
    });

    it('makes report links that include gold and silver', async () => {
        const client = await connect();
        const res = await client.callTool({
            name: 'create_report_link',
            arguments: { cash: 20000, gold_value: 10000, madhab: 'hanafi' },
        });
        const { reportLink } = res.structuredContent as { reportLink: string };
        const data = JSON.parse(atob(new URL(reportLink).searchParams.get('data')!));
        expect(calculateZakat({ ...defaultFormData, ...data }, 42, 3600).zakatDue).toBe(750);
        await client.close();
    });

    it('deducts property tax and counts recovered debts', async () => {
        const client = await connect();
        const res = await client.callTool({
            name: 'calculate_zakat',
            arguments: { cash: 50000, property_tax: 1000, bad_debt_recovered: 3000, madhab: 'hanafi' },
        });
        expect(res.structuredContent).toMatchObject({ totalAssets: 53000, totalLiabilities: 1000, zakatDue: 1300 });
        await client.close();
    });

    it.each([
        ['Claude-User', 'claude'],
        ['openai-mcp/1.0', 'chatgpt'],
        ['custom-client/1.0', 'mcp'],
    ])('sets reportLink utm_source for User-Agent %s -> %s', async (userAgent, expectedSource) => {
        const res = await fetch(`${baseUrl}/mcp`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Accept: 'application/json, text/event-stream',
                'User-Agent': userAgent,
            },
            body: JSON.stringify({
                jsonrpc: '2.0',
                id: 1,
                method: 'tools/call',
                params: { name: 'calculate_zakat', arguments: { cash: 25000 } },
            }),
        });
        expect(res.status).toBe(200);
        const body = await res.json() as { result: { structuredContent: { reportLink: string } } };
        const link = body.result.structuredContent.reportLink;
        expect(link).toContain(`utm_source=${expectedSource}&utm_medium=widget`);
    });
});

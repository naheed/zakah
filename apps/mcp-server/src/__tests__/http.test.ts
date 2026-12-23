import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { createApp } from '../app.js';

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
    server = createApp().listen(0);
    await new Promise((resolve) => server.once('listening', resolve));
    baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterAll(() => {
    server.close();
});

describe('Streamable HTTP server', () => {
    it('reports health', async () => {
        const res = await fetch(`${baseUrl}/health`);
        expect(res.status).toBe(200);
        expect(await res.json()).toEqual({ status: 'ok' });
    });

    it('rejects GET /mcp', async () => {
        const res = await fetch(`${baseUrl}/mcp`);
        expect(res.status).toBe(405);
        expect(res.headers.get('allow')).toBe('POST');
    });

    it('lists tools and calculates zakat', async () => {
        const client = await connect();
        const names = (await client.listTools()).tools.map((t) => t.name);
        expect(names).toEqual(expect.arrayContaining(['calculate_zakat', 'compare_madhabs', 'start_session']));

        const result = await client.callTool({ name: 'calculate_zakat', arguments: { cash: 100000 } });
        expect(result.isError).toBeFalsy();
        expect((result.structuredContent as { zakatDue: number }).zakatDue).toBeCloseTo(2500, 0);
        await client.close();
    });

    it('does not log financial figures', async () => {
        const spies = (['log', 'info', 'warn', 'error'] as const).map((m) => vi.spyOn(console, m));
        const client = await connect();
        await client.callTool({
            name: 'calculate_zakat',
            arguments: { cash: 98765, credit_card_balance: 4321, monthly_mortgage: 1234, madhab: 'hanafi' },
        });
        await client.close();
        const output = JSON.stringify(spies.flatMap((s) => s.mock.calls));
        spies.forEach((s) => s.mockRestore());
        expect(output).toContain('/mcp');
        expect(output).not.toMatch(/98765|4321|1234|ZMCS/);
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
        expect(text(result)).toContain('New Zakat Due: $2500.00');
        await second.close();
    });
});

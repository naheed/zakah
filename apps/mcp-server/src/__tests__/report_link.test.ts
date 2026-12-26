import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const PUBLIC_KEY = Buffer.from(Array.from({ length: 32 }, (_, i) => i + 1)).toString('base64url');
const reply = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

/** What the report-link function answers. */
let answer: () => Response;
let asked: string[];
let logged: string[];

/** The real tools, on a server that has a Supabase project. */
async function connect() {
    vi.resetModules();
    return (await import('./helpers/client.js')).connectClient();
}

beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-26T12:00:00Z') });
    vi.stubEnv('SUPABASE_URL', 'https://example.supabase.co');
    vi.stubEnv('SUPABASE_ANON_KEY', 'anon');
    logged = [];
    vi.spyOn(console, 'error').mockImplementation((...parts) => { logged.push(parts.join(' ')); });
    asked = [];
    answer = () => reply({ day: new Date().toISOString().slice(0, 10), publicKey: PUBLIC_KEY });
    vi.stubGlobal('fetch', vi.fn(async (url: string | URL, init?: RequestInit) => {
        if (!String(url).endsWith('/functions/v1/report-link')) return reply([]);
        asked.push(String(init?.body));
        return answer();
    }));
});

afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
});

const AMOUNTS = { cash: 43210, madhab: 'hanafi' };

describe('encrypted report links', () => {
    it.each(['calculate_zakat', 'create_report_link'])('%s gives a link that holds the report only encrypted', async name => {
        const mcp = await connect();
        const { structuredContent, content } = await mcp.call(name, AMOUNTS);
        const link = structuredContent.reportLink as string;
        expect(link).toMatch(/^https:\/\/zakatflow\.org\/\?data=1(&utm_source=\w+&utm_medium=widget)?#data=20261226\.[\w-]{43}\.[\w-]+$/);
        const encrypted = Buffer.from(link.split('.').at(-1)!, 'base64url').toString('latin1');
        expect(encrypted).not.toMatch(/43210|hanafi/);
        expect(content[0].text).toContain('It stops opening after 90 days');
        // The server asks only for the key, and never sends the report
        expect(asked).toEqual(['{"action":"today"}']);
    });

    it('makes a different link for the same report each time, with one key a day', async () => {
        const mcp = await connect();
        const link = async () => (await mcp.call('create_report_link', AMOUNTS)).structuredContent.reportLink;
        expect(await link()).not.toBe(await link());
        expect(asked).toHaveLength(1);
        vi.setSystemTime(new Date('2026-12-27T00:00:01Z'));
        expect(await link()).toContain('#data=20261227.');
        expect(asked).toHaveLength(2);
    });

    it('uses the last key when the new one can not be reached', async () => {
        const mcp = await connect();
        await mcp.call('create_report_link', AMOUNTS);
        vi.setSystemTime(new Date('2026-12-27T08:00:00Z'));
        answer = () => reply({ error: 'down' }, 500);
        expect((await mcp.call('create_report_link', AMOUNTS)).structuredContent.reportLink).toContain('#data=20261226.');
    });

    it.each([
        ['the key can not be reached', () => reply({ error: 'down' }, 500)],
        ['the server has no Supabase project', () => reply([]), ''],
        ['the key is not valid', () => reply({ day: '2026-12-26', publicKey: 'x' })],
    ])('gives no link when %s', async (_, broken, project = 'https://example.supabase.co') => {
        vi.stubEnv('SUPABASE_URL', project);
        answer = broken;
        const mcp = await connect();
        const estimate = await mcp.call('calculate_zakat', AMOUNTS);
        expect(estimate.structuredContent.zakatDue).toBeGreaterThan(0);
        expect(estimate.structuredContent.reportLink).toBe('https://zakatflow.org/');
        expect(estimate.content[0].text).toContain("A report link can't be made right now");

        const report = await mcp.call('create_report_link', AMOUNTS);
        expect(report.isError).toBe(true);
        expect(JSON.stringify(report)).not.toContain('http');
        expect(logged.join()).not.toMatch(/43210/);
    });
});

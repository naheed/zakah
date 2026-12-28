import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const row = { date: '2026-12-22', gold_price: 4000, silver_price: 50 };
const reply = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

let fetchMock: ReturnType<typeof vi.fn>;

async function load() {
    vi.resetModules();
    return import('../prices.js');
}

beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-23T12:00:00Z') });
    vi.stubEnv('SUPABASE_URL', 'https://example.supabase.co');
    vi.stubEnv('SUPABASE_ANON_KEY', 'anon');
    vi.spyOn(console, 'error').mockImplementation(() => {});
    fetchMock = vi.fn(async () => reply([row]));
    vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
});

describe('getMetalPrices', () => {
    it('reads the latest row and caches it for an hour', async () => {
        const { getMetalPrices } = await load();
        expect(await getMetalPrices()).toEqual({ gold: 4000, silver: 50, asOf: '2026-12-22', currency: 'USD' });
        await getMetalPrices();
        expect(fetchMock).toHaveBeenCalledTimes(1);
        expect(String(fetchMock.mock.calls[0][0])).toContain('date=lte.2026-12-23');

        vi.setSystemTime(new Date('2026-12-23T13:01:00Z'));
        await getMetalPrices();
        expect(fetchMock).toHaveBeenCalledTimes(2);
    });

    it('says exactly when the prices were read', async () => {
        fetchMock.mockImplementation(async () => reply([{ ...row, meta: { fetched_at: '2026-12-22T06:00:05.123+00:00' } }]));
        const { getMetalPrices, describePrices } = await load();
        const prices = await getMetalPrices();
        expect(prices.updatedAt).toBe('2026-12-22T06:00:05.123Z');
        expect(describePrices(prices)).toContain('as of 2026-12-22 UTC, read at 2026-12-22 06:00 UTC');
    });

    it('reads pounds from the newest row only, as the website does', async () => {
        const pounds = { ...row, meta: { gbp: { gold_price: 3000, silver_price: 40 } } };
        fetchMock.mockImplementation(async () => reply([pounds]));
        const { getMetalPrices } = await load();
        expect(await getMetalPrices('GBP')).toEqual({ gold: 3000, silver: 40, asOf: '2026-12-22', currency: 'GBP' });
        expect(await getMetalPrices()).toMatchObject({ gold: 4000, asOf: '2026-12-22', currency: 'USD' });
        expect(fetchMock).toHaveBeenCalledTimes(1);
        expect(String(fetchMock.mock.calls[0][0])).toContain('limit=1');

        // The next day has no quote in pounds, so the website shows its built-in prices
        fetchMock.mockImplementation(async () => reply([{ ...row, date: '2026-12-23', meta: null }]));
        vi.setSystemTime(new Date('2026-12-23T13:01:00Z'));
        expect(await getMetalPrices('GBP')).toMatchObject({ asOf: null, currency: 'GBP' });
        expect(await getMetalPrices()).toMatchObject({ asOf: '2026-12-23' });
    });

    it('uses the price of gold as the exchange rate for our own totals', async () => {
        fetchMock.mockImplementation(async () => reply([{ ...row, meta: { gbp: { gold_price: 3000, silver_price: 40 } } }]));
        const { getMetalPrices, toDollars } = await load();
        expect(await toDollars(30000, await getMetalPrices('GBP'))).toBe(40000);
        expect(await toDollars(30000, await getMetalPrices())).toBe(30000);
    });

    it('never uses dollar prices for pounds', async () => {
        const { getMetalPrices, describePrices } = await load();
        const pounds = await getMetalPrices('GBP');
        expect(pounds).toMatchObject({ asOf: null, currency: 'GBP' });
        expect(pounds.gold).not.toBe(4000);
        expect(describePrices(pounds)).toMatch(/£.*current prices are unavailable/);
    });

    it('keeps the last known prices when a refresh fails', async () => {
        const { getMetalPrices } = await load();
        await getMetalPrices();
        fetchMock.mockImplementation(async () => reply({ message: 'down' }, 400));
        vi.setSystemTime(new Date('2026-12-23T13:01:00Z'));
        expect((await getMetalPrices()).gold).toBe(4000);
    });

    it.each([
        ['the request fails', () => reply({ message: 'down' }, 400)],
        ['the row is invalid', () => reply([{ ...row, silver_price: 0 }])],
        ['the table is empty', () => reply([])],
    ])('falls back to labelled built-in prices when %s', async (_name, response) => {
        fetchMock.mockImplementation(async () => response());
        const { getMetalPrices, describePrices } = await load();
        const prices = await getMetalPrices();
        expect(prices.asOf).toBeNull();
        expect(prices.gold).toBeGreaterThan(0);
        expect(describePrices(prices)).toContain('current prices are unavailable');
    });

    it('flags prices more than a week old', async () => {
        const { describePrices } = await load();
        expect(describePrices({ gold: 4000, silver: 50, asOf: '2026-12-18' })).toContain('as of 2026-12-18');
        expect(describePrices({ gold: 4000, silver: 50, asOf: '2026-02-20' })).toContain('OUT OF DATE');
    });

    it('drives nisab and gram conversion in calculate_zakat', async () => {
        await load();
        const { createMcpServer } = await import('../app.js');
        const { Client } = await import('@modelcontextprotocol/sdk/client/index.js');
        const { InMemoryTransport } = await import('@modelcontextprotocol/sdk/inMemory.js');
        const [a, b] = InMemoryTransport.createLinkedPair();
        const client = new Client({ name: 'test', version: '1.0.0' });
        await Promise.all([createMcpServer().connect(a), client.connect(b)]);

        const result = await client.callTool({ name: 'calculate_zakat', arguments: { cash: 0, gold_grams: 100 } });
        expect(result.isError, JSON.stringify(result.content)).toBeFalsy();
        const content = result.structuredContent as { nisab: number; totalAssets: number };
        expect(content.nisab).toBeCloseTo((595 / 31.1035) * 50, 0);
        expect(content.totalAssets).toBeCloseTo((100 / 31.1035) * 4000, 0);
        await client.close();
    });
});

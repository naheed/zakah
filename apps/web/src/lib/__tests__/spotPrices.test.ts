import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchSpotPrices } from '../../../supabase/functions/fetch-daily-nisab/spotPrices';

const quotes = {
    XAU: { currency: 'USD', price: 3602.87, updatedAt: '2026-12-23T00:37:37Z' },
    XAG: { currency: 'USD', price: 41.222, updatedAt: '2026-12-22T18:48:36Z' },
};

function mockApi(overrides: Record<string, unknown> = {}, status = 200) {
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
        const symbol = url.split('/').pop() as keyof typeof quotes;
        return new Response(JSON.stringify({ ...quotes[symbol], ...(symbol === 'XAG' ? overrides : {}) }), { status });
    }));
}

beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-23T06:00:00Z') });
});

afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
});

describe('fetchSpotPrices', () => {
    it('builds a nisab_values row dated by the older quote', async () => {
        mockApi();
        expect(await fetchSpotPrices()).toMatchObject({
            date: '2026-12-22',
            gold_price: 3602.87,
            silver_price: 41.222,
            currency: 'USD',
        });
    });

    it('rejects failed, invalid and out-of-date quotes', async () => {
        mockApi({}, 503);
        await expect(fetchSpotPrices()).rejects.toThrow('503');
        mockApi({ price: 0 });
        await expect(fetchSpotPrices()).rejects.toThrow('Unexpected XAG price');
        mockApi({ updatedAt: '2026-12-01T00:00:00Z' });
        await expect(fetchSpotPrices()).rejects.toThrow('out of date');
        mockApi({ updatedAt: undefined });
        await expect(fetchSpotPrices()).rejects.toThrow('out of date');
    });

    it('falls back to Swissquote when gold-api.com fails', async () => {
        const swissquote = {
            XAU: [{ spreadProfilePrices: [{ spreadProfile: 'prime', bid: 3600, ask: 3602 }], ts: Date.parse('2026-12-23T05:00:00Z') }],
            XAG: [{ spreadProfilePrices: [{ spreadProfile: 'prime', bid: 41.0, ask: 42.0 }], ts: Date.parse('2026-12-22T20:00:00Z') }],
        };
        vi.stubGlobal('fetch', vi.fn(async (url: string) => {
            const parsed = new URL(url);
            if (parsed.hostname === 'api.gold-api.com') {
                return new Response('unavailable', { status: 503 });
            }
            const symbol = parsed.pathname.includes('/XAU/') ? 'XAU' : 'XAG';
            return new Response(JSON.stringify(swissquote[symbol]), { status: 200 });
        }));

        expect(await fetchSpotPrices()).toMatchObject({
            date: '2026-12-22',
            gold_price: 3601,
            silver_price: 41.5,
            currency: 'USD',
            meta: { source: 'swissquote' },
        });
    });

    const pounds = (silver: object | null) => vi.stubGlobal('fetch', vi.fn(async (url: string) => {
        const { hostname, pathname } = new URL(url);
        if (hostname === 'api.gold-api.com') return new Response(JSON.stringify(quotes[pathname.split('/').pop() as keyof typeof quotes]));
        const quote = pathname.endsWith('/XAU/GBP') ? { spreadProfile: 'prime', bid: 2839, ask: 2841 } : pathname.endsWith('/XAG/GBP') ? silver : null;
        return quote ? new Response(JSON.stringify([{ spreadProfilePrices: [quote], ts: Date.now() }])) : new Response('', { status: 503 });
    }));

    it('adds pound prices beside unchanged dollar prices', async () => {
        pounds({ spreadProfile: 'prime', bid: 33, ask: 34 });
        expect(await fetchSpotPrices()).toMatchObject({
            gold_price: 3602.87, silver_price: 41.222, currency: 'USD',
            meta: { source: 'gold-api.com', gbp: { gold_price: 2840, silver_price: 33.5 } },
        });
    });

    it('still gives dollar prices when a pound price is missing', async () => {
        vi.spyOn(console, 'warn').mockImplementation(() => {});
        pounds(null);
        const row = await fetchSpotPrices();
        expect(row.gold_price).toBe(3602.87);
        expect(row.meta).not.toHaveProperty('gbp');
    });
});

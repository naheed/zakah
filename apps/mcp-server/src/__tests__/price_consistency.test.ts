/* Copyright (C) 2026 ZakatFlow · AGPL-3.0-or-later */
/** An estimate and its report use the same metal prices, also after the day's prices change. */
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { MetalPrices } from '../prices.js';

let prices: MetalPrices;
let reports: Record<string, unknown>[];

vi.mock('../prices.js', async load => ({
    ...await load<typeof import('../prices.js')>(),
    getMetalPrices: vi.fn(async (currency = 'USD') => ({ ...prices, currency })),
}));
vi.mock('../link_keys.js', async load => ({
    ...await load<typeof import('../link_keys.js')>(),
    getDayKey: vi.fn(async () => ({})),
    encryptForLink: vi.fn(async (json: string) => { reports.push(JSON.parse(json)); return 'encrypted'; }),
}));

const { connectClient } = await import('./helpers/client.js');

// The Hanafi nisab is 612.36 g of silver: $787.52 at $40 an ounce, and $984.40 at $50.
const EARLY: MetalPrices = { gold: 4000, silver: 40, asOf: '2026-12-28', updatedAt: '2026-12-28T06:00:00.000Z' };
const LATER: MetalPrices = { gold: 4000, silver: 50, asOf: '2026-12-28', updatedAt: '2026-12-28T07:00:00.000Z' };

beforeEach(() => { prices = EARLY; reports = []; });
afterEach(() => vi.clearAllMocks());

it('puts the prices of the estimate in its report link', async () => {
    const mcp = await connectClient();
    const { structuredContent } = await mcp.call('calculate_zakat', { cash: 800, madhab: 'hanafi' });
    expect(structuredContent).toMatchObject({ zakatDue: 20, metalPrices: { updatedAt: EARLY.updatedAt } });
    expect(reports[0].prices).toEqual({ gold: 4000, silver: 40, asOf: '2026-12-28', currency: 'USD' });
});

it('sends no built-in prices, so the website uses real ones', async () => {
    prices = { gold: 4000, silver: 40, asOf: null };
    await (await connectClient()).call('calculate_zakat', { cash: 800 });
    expect(reports[0]).not.toHaveProperty('prices');
});

it('reports a session at the prices of the total it last returned', async () => {
    const mcp = await connectClient();
    const { sessionId } = (await mcp.call('start_session', { madhab: 'hanafi' })).structuredContent as { sessionId: string };
    const added = await mcp.call('add_asset', { sessionId, operation: 'set', assetType: 'cash', amount: 800, expectedRevision: 0 });
    expect(added.structuredContent.runningZakat).toBe(20);

    prices = LATER;
    expect((await mcp.call('add_asset', { sessionId, operation: 'review' })).structuredContent.runningZakat).toBe(20);
    expect((await mcp.call('create_report_link', { sessionId })).structuredContent.zakatDue).toBe(20);
    expect(reports[0].prices).toMatchObject({ silver: 40 });

    // A new amount is a new total, at the latest prices
    const edited = await mcp.call('add_asset', { sessionId, operation: 'set', assetType: 'cash', amount: 900, expectedRevision: 1 });
    expect(edited.structuredContent.runningZakat).toBe(0);
    expect((await mcp.call('create_report_link', { sessionId })).structuredContent.zakatDue).toBe(0);
    expect(reports[1].prices).toMatchObject({ silver: 50 });
});

it('gives the privacy notice when a session starts', async () => {
    const { structuredContent, content } = await (await connectClient()).call('start_session', {});
    expect(structuredContent.privacyNotice).toMatch(/leave out account numbers and passwords.*30 minutes.*rounded totals/);
    expect(content[0].text).toContain(structuredContent.privacyNotice);
});

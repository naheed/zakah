/* Copyright (C) 2026 ZakatFlow · AGPL-3.0-or-later */
import { afterAll, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { createMcpServer } from '../app.js';
import { getMetalPrices, priceFreshness } from '../prices.js';
import { WIDGET_URI } from '../widget/template.js';
import { nisabDetailsSchema } from '../tools/nisab_details.js';

vi.mock('../prices.js', async importOriginal => ({
    ...await importOriginal<typeof import('../prices.js')>(),
    getMetalPrices: vi.fn(),
}));

const snapshot = { gold: 3600, silver: 42, asOf: '2026-12-24' };
const client = new Client({ name: 'nisab-test', version: '1' });
beforeAll(async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-24T00:00:00Z') });
    const [user, tool] = InMemoryTransport.createLinkedPair();
    await createMcpServer().connect(tool);
    await client.connect(user);
    await client.listTools();
});
afterAll(async () => {
    vi.useRealTimers();
    await client.close();
});
beforeEach(() => {
    vi.mocked(getMetalPrices).mockReset().mockResolvedValue(snapshot);
});

async function call(name: string, args: Record<string, unknown>) {
    const response = await client.callTool({ name, arguments: args });
    expect(response.isError).toBeFalsy();
    return {
        data: response.structuredContent!,
        text: (response.content as { text: string }[])[0].text,
    };
}

it('compares default thresholds on one shared snapshot', async () => {
    const { data, text } = await call('compare_madhabs', { cash: 5000, methodologies: ['hanafi', 'shafii'] });
    expect(getMetalPrices).toHaveBeenCalledTimes(1);
    expect(text).toContain('method default');
    const [hanafi, shafii] = data.comparisons as Record<string, unknown>[];
    expect(hanafi).toMatchObject({ zakatDue: 125, isAboveNisab: true, nisabDetails: {
        basis: 'default', standard: 'silver', gramsRequired: 612.36, nisabValue: hanafi.nisab,
        asOf: snapshot.asOf, freshness: 'current',
    } });
    expect(shafii).toMatchObject({ zakatDue: 0, isAboveNisab: false, nisabDetails: {
        basis: 'default', standard: 'gold', gramsRequired: 85, nisabValue: shafii.nisab,
        asOf: snapshot.asOf, freshness: 'current',
    } });
    expect(hanafi.nisab).toBeCloseTo(snapshot.silver * 612.36 / 31.1035, 2);
    expect(shafii.nisab).toBeCloseTo(snapshot.gold * 85 / 31.1035, 2);
});

it('retains an explicit silver override for the single result and discloses its basis', async () => {
    const args = { cash: 5000, madhab: 'shafii' };
    const original = await call('calculate_zakat', args);
    const override = await call('calculate_zakat', { ...args, nisab_standard: 'silver' });
    expect(getMetalPrices).toHaveBeenCalledTimes(2);
    expect(original.data).toMatchObject({ zakatDue: 0, nisabDetails: { basis: 'default', standard: 'gold' } });
    expect(override.data).toMatchObject({
        zakatDue: 125, nisabDetails: { basis: 'override', standard: 'silver', gramsRequired: 595, nisabValue: override.data.nisab },
    });
    expect(override.text).toContain('user override');
});

it('allows a standalone threshold result to render in the widget and retains legacy fields', async () => {
    const { tools } = await client.listTools();
    expect(tools.find(tool => tool.name === 'get_nisab_info')?._meta).toMatchObject({ ui: { resourceUri: WIDGET_URI } });
    const { data, text } = await call('get_nisab_info', { methodology_id: ' SHAFII ' });
    const details = nisabDetailsSchema.parse(data.nisabDetails);
    expect(data).toMatchObject({
        type: 'nisab_info', methodologyId: 'shafii', standard: 'gold', gramsRequired: 85,
        nisabValue: details.nisabValue, metalPrices: snapshot,
    });
    expect(text).toContain(`$${details.nisabValue.toLocaleString('en-US', { maximumFractionDigits: 2 })} USD`);
    expect(details).toMatchObject({ standard: data.standard, gramsRequired: data.gramsRequired, basis: 'default' });
});

it.each([
    ['2026-12-17', 'current', 'updated daily'],
    ['2026-12-16', 'stale', 'OUT OF DATE'],
    [null, 'fallback', 'current prices are unavailable'],
] as const)('keeps text and structured prices consistent for %s', async (asOf, freshness, warning) => {
    vi.mocked(getMetalPrices).mockResolvedValue({ ...snapshot, asOf });
    for (const [tool, args] of [
        ['get_nisab_info', {}],
        ['calculate_zakat', { cash: 5000 }],
        ['compare_madhabs', { cash: 5000, methodologies: ['hanafi', 'shafii'] }],
    ] as const) {
        const { data, text } = await call(tool, args);
        const rows = (data.comparisons ?? [data]) as Record<string, unknown>[];
        for (const row of rows) expect(row.nisabDetails).toMatchObject({ freshness, asOf });
        expect(text).toContain(warning);
    }
    expect(getMetalPrices).toHaveBeenCalledTimes(3);
});

it('does not present invalid dates as current or accept inherited dictionary keys', async () => {
    expect(priceFreshness('invalid')).toBe('stale');
    expect(priceFreshness('2026-12-25')).toBe('stale');
    const result = await client.callTool({ name: 'get_nisab_info', arguments: { methodology_id: 'constructor' } });
    expect(result.isError).toBe(true);
    expect(getMetalPrices).not.toHaveBeenCalled();
});

it('refuses a methodology it does not know, and names the ones it does', async () => {
    const response = await client.callTool({ name: 'get_nisab_info', arguments: { methodology_id: 'balanced' } });
    expect(response.isError).toBe(true);
    expect(JSON.stringify(response.content)).toMatch(/Unknown methodology ID: balanced.*bradford.*hanafi/);
});

it('uses the gold nisab for someone with only gold, and says why', async () => {
    const reason = 'gold standard, because this method uses it when gold is the only wealth that counts';
    const alone = await call('calculate_zakat', { cash: 0, gold_grams: 50, madhab: 'hanafi' });
    expect(alone.data).toMatchObject({
        zakatDue: 0, isAboveNisab: false, nisabDetails: { basis: 'default', standard: 'gold', gramsRequired: 87.48 },
    });
    expect(alone.text).toContain(reason);

    const { data, text } = await call('compare_madhabs', { cash: 0, gold_grams: 50, methodologies: ['hanafi', 'bradford'] });
    const [hanafi, bradford] = data.comparisons as Record<string, unknown>[];
    expect(hanafi).toMatchObject({ zakatDue: 0, nisabDetails: { standard: 'gold' }, keyRules: { nisabStandard: 'gold' } });
    expect(bradford).toMatchObject({ isAboveNisab: true, nisabDetails: { standard: 'silver' } });
    expect(text).toContain(reason);

    // Adding cash brings back silver, and the correction names that as a cause
    const mixed = await call('calculate_zakat', { gold_grams: 50, cash: 10, madhab: 'hanafi', corrects: alone.data.estimateRef });
    expect(mixed.data).toMatchObject({ isAboveNisab: true, nisabDetails: { standard: 'silver' } });
    expect((mixed.data.change as { changed: string[] }).changed).toContain('Nisab basis: gold to silver');

    expect((await call('get_nisab_info', { methodology_id: 'hanafi' })).text)
        .toContain('When gold is the only wealth that counts: the gold standard, 87.48g');
});

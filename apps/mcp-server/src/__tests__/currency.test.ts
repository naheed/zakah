/*
 * Copyright (C) 2026 ZakatFlow
 *
 * AGPL-3.0-or-later
 */

import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import * as analytics from '../analytics.js';
import { AMOUNT_UNITS, countryOf, CURRENCIES } from '../currency.js';
import * as prices from '../prices.js';
import { connectClient, readReportLink, type ToolArgs } from './helpers/client.js';

/** Round prices, so that the expected amounts can be worked out by hand. The silver nisab is 612.36 g. */
const GRAMS_PER_OUNCE = 31.1035;
const DOLLARS = { gold: 4000, silver: 60, asOf: '2026-12-27', currency: 'USD' };
const POUNDS = { gold: 3000, silver: 45, asOf: '2026-12-27', currency: 'GBP' };
const SILVER_NISAB = 612.36 * 45 / GRAMS_PER_OUNCE;

let client: Awaited<ReturnType<typeof connectClient>>;
beforeAll(async () => { client = await connectClient(); });
afterAll(() => client.close());
beforeEach(() => {
    vi.spyOn(prices, 'getMetalPrices').mockImplementation(async currency => (currency === 'GBP' ? POUNDS : DOLLARS));
});
afterEach(() => vi.restoreAllMocks());

const text = (result: { content: { text: string }[] }) => result.content.map(part => part.text).join('\n');
async function ok(name: string, args: ToolArgs) {
    const result = await client.call(name, args);
    expect(result.isError, text(result)).toBeFalsy();
    return { data: result.structuredContent, text: text(result) };
}
async function refused(name: string, args: ToolArgs) {
    const result = await client.call(name, args);
    expect(result.isError).toBe(true);
    return text(result);
}
const uk = (args: ToolArgs) => ok('calculate_zakat', { madhab: 'uk_nzf', currency: 'GBP', cash: 0, ...args });

describe('the UK method in pounds', () => {
    it.each<[string, ToolArgs, number]>([
        ['share funds at 27%', { pension_equity: 40000 }, 10800],
        ['a Shariah fund at 26%', { pension_shariah: 40000 }, 10400],
        ['a property fund at 15%', { pension_property: 40000 }, 6000],
        ['a mixed fund at 50%', { pension_mixed: 40000 }, 20000],
        ['a bond fund in full', { pension_fixed_income: 40000 }, 40000],
        ['a pension of an unknown type like share funds', { retirement_total: 40000 }, 10800],
        ['long-term shares at 25%', { stocks: 40000 }, 10000],
        ['active trades in full', { active_trading: 40000 }, 40000],
        ['cash in full', { cash: 40000 }, 40000],
    ])('counts %s', async (_name, args, counted) => {
        const { data } = await uk(args);
        expect(data.totalAssets).toBeCloseTo(counted, 2);
        expect(data.zakatDue).toBeCloseTo(counted * 0.025, 2);
    });

    it('takes off twelve months of student loan payments and prints pounds', async () => {
        // 20,000 + 25% of 4,000 + 27% of 50,000 + 50% of 10,000 = 39,500. Less 12 x 150 = 37,700. 2.5% is 942.50.
        const { data, text } = await uk({ cash: 20000, stocks: 4000, pension_equity: 50000, pension_mixed: 10000, student_loans: 150 });
        expect(data).toMatchObject({ totalAssets: 39500, totalLiabilities: 1800, netZakatableWealth: 37700, zakatDue: 942.5 });
        expect(text).toContain('Zakat Due: £942.5');
        expect(text).toContain('- Student loan payments: £150 per month');
        expect(text).not.toContain('$');
    });

    it('uses the price of silver in pounds for the nisab, and of gold for a weight', async () => {
        expect((await uk({ cash: 885 })).data).toMatchObject({ isAboveNisab: false, zakatDue: 0 });
        const above = await uk({ cash: 887 });
        expect(above.data.nisab).toBeCloseTo(SILVER_NISAB, 2);
        expect(above.data.isAboveNisab).toBe(true);
        expect((await uk({ gold_grams: GRAMS_PER_OUNCE })).data.totalAssets).toBeCloseTo(3000, 2);
    });

    it('opens the report in pounds, with the UK accounts', async () => {
        const { data } = await uk({ cash: 20000, pension_equity: 50000 });
        expect(readReportLink(data.reportLink)).toMatchObject({ country: 'GB', currency: 'GBP', madhab: 'uk_nzf', pensionFunds: { equity: 50000 } });
        const { data: link } = await ok('create_report_link', { madhab: 'uk_nzf', currency: 'GBP', cash: 20000, retirement: 30000 });
        expect(readReportLink(link.reportLink)).toMatchObject({ country: 'GB', currency: 'GBP', pensionFunds: { equity: 30000 } });
    });

    it('shows a pension that another method has no rule for as left out', async () => {
        const args = { currency: 'GBP', cash: 20000, pension_equity: 50000 };
        const { data, text } = await ok('calculate_zakat', { ...args, madhab: 'hanafi' });
        expect(data.zakatDue).toBe(500);
        expect(data.breakdown.unassessed).toEqual([expect.objectContaining({ id: 'pension_equity', value: 50000 })]);
        expect(text).toContain('Zakat Due (SUBTOTAL): £500');
        expect(text).toContain('It leaves out Pension in share funds (£50,000)');
        const compared = await ok('compare_madhabs', { ...args, methodologies: ['uk_nzf', 'hanafi'] });
        expect(compared.data.comparisons.map((row: { zakatDue: number }) => row.zakatDue)).toEqual([837.5, 500]);
    });
});

describe('the currency of an amount', () => {
    const METHOD_TOOLS: [string, ToolArgs][] = [
        ['calculate_zakat', { cash: 20000, madhab: 'uk_nzf' }],
        ['compare_madhabs', { cash: 20000, methodologies: ['uk_nzf', 'hanafi'] }],
        ['create_report_link', { cash: 20000, madhab: 'uk_nzf' }],
        ['start_session', { madhab: 'uk_nzf' }],
        ['calculate_zakat', { cash: 20000, pension_equity: 5000 }],
        ['compare_madhabs', { cash: 20000, pension_equity: 5000, methodologies: ['bradford', 'hanafi'] }],
    ];
    it.each(METHOD_TOOLS)('is asked for instead of assumed: %s %j', async (name, args) => {
        expect(await refused(name, args)).toMatch(/currency is missing.*pounds \(GBP\)/);
        const { data } = await ok(name, { ...args, currency: 'GBP' });
        expect(data).toBeDefined();
    });

    it('is said to be assumed when nothing points to another country', async () => {
        const assumed = await ok('calculate_zakat', { cash: 20000 });
        expect(assumed.data.review).toMatchObject({ currencyBasis: 'assumed' });
        expect(assumed.text).toContain('Currency: dollars (USD), assumed because none was given');
        const named = await ok('calculate_zakat', { cash: 20000, currency: 'USD' });
        expect(named.data.zakatDue).toBe(assumed.data.zakatDue);
        expect(named.text).not.toContain('assumed because');
    });

    it('is refused when the tools have no prices for it', async () => {
        expect(await refused('calculate_zakat', { cash: 20000, currency: 'EUR' })).toMatch(/"USD"\|"GBP"/);
    });

    it('stays the same within a session', async () => {
        const { data: { sessionId } } = await ok('start_session', { madhab: 'uk_nzf', currency: 'GBP' });
        await ok('add_asset', { sessionId, assetType: 'cash', amount: 9000, expectedRevision: 0 });
        expect(await refused('add_asset', { sessionId, assetType: 'stocks', amount: 500, currency: 'USD', expectedRevision: 1 }))
            .toMatch(/not saved.*in pounds \(GBP\).*Nothing is converted/);
        // 9,000 + 26% of 9,000 = 11,340. 2.5% is 283.50.
        const { data } = await ok('add_asset', { sessionId, assetType: 'pension_shariah', amount: 9000, expectedRevision: 1 });
        expect(data).toMatchObject({ currency: 'GBP', runningZakat: 283.5, details: [{ field: 'pension_shariah', unit: 'gbp' }] });
    });

    it('names a pension that the method of a session has no rule for, even when nothing is left to ask', async () => {
        const { data: { sessionId } } = await ok('start_session', { madhab: 'hanafi', currency: 'GBP' });
        let expectedRevision = 0;
        const set = (assetType: string, amount: number) => ok('add_asset', { sessionId, operation: 'set', assetType, amount, expectedRevision: expectedRevision++ });
        for (const type of ['gold', 'silver', 'stocks', 'loans']) await set(type, 0);
        expect((await set('cash', 20000)).data).not.toHaveProperty('unassessed');
        const { data, text } = await set('pension_equity', 50000);
        expect(data).toMatchObject({ runningZakat: 500, unansweredCategories: [], provisional: true, unassessed: [{ id: 'pension_equity', value: 50000 }] });
        expect(text).toMatch(/^Provisional subtotal[^]*It leaves out Pension in share funds \(£50,000\)/);
        const uk = await ok('add_asset', { sessionId, operation: 'change_method', madhab: 'uk_nzf', expectedRevision });
        expect(uk.data).toMatchObject({ runningZakat: 837.5, provisional: false });
        expect(uk.data).not.toHaveProperty('unassessed');
    });

    it('can still be set with the first amount of a session', async () => {
        const { data: { sessionId } } = await ok('start_session', {});
        const { data } = await ok('add_asset', { sessionId, assetType: 'cash', amount: 9000, currency: 'GBP', expectedRevision: 0 });
        expect(data).toMatchObject({ currency: 'GBP', runningZakat: 225 });
    });

    it('is never subtracted from another one in a correction', async () => {
        const first = await ok('calculate_zakat', { cash: 20000, currency: 'USD' });
        const { data } = await ok('calculate_zakat', { cash: 20000, currency: 'GBP', corrects: first.data.estimateRef });
        expect(data.change.verified).toBe(false);
        expect(data.change).not.toHaveProperty('difference');
        expect(data.change.changed).toEqual(['Currency: dollars (USD) to pounds (GBP)']);
        const same = await ok('calculate_zakat', { cash: 30000, currency: 'GBP', corrects: data.estimateRef });
        expect(same.data.change.verified).toBe(true);
    });

    it('is turned into dollars for the usage totals', async () => {
        const count = vi.spyOn(analytics, 'countEstimate').mockResolvedValue(undefined);
        await uk({ cash: 30000 });
        // Gold is 3,000 pounds here, and 3,640 dollars in the built-in prices, so 30,000 pounds are 36,400 dollars
        expect(count).toHaveBeenCalledWith(expect.objectContaining({ totalAssets: 36400, zakatDue: 910 }));
    });

    it('covers every country that the chat apps offer', () => {
        expect(CURRENCIES).toEqual(['USD', 'GBP']);
        for (const code of CURRENCIES) {
            expect(countryOf(code).currency.code).toBe(code);
            expect(AMOUNT_UNITS).toContain(code.toLowerCase());
        }
    });
});

describe('prices and nisab', () => {
    it('come in the currency asked for', async () => {
        expect((await ok('get_market_prices', { currency: 'GBP' })).data).toMatchObject({ goldPerOunce: 3000, silverPerOunce: 45, currency: 'GBP' });
        expect((await ok('get_nisab_info', { methodology_id: 'uk_nzf' })).text).toContain('£');
    });
});

describe('pasted text', () => {
    const read = async (blob: string, more: ToolArgs = {}) => (await ok('parse_blob_input', { blob, ...more })).data;

    it('is read in pounds when it names only pounds', async () => {
        const data = await read('£12,000 in savings, £3,000 in a cash ISA and £40k in a workplace pension');
        expect(data.currency).toBe('GBP');
        expect(data.extraction.mapped).toEqual([
            { amount: 12000, unit: 'GBP', field: 'cash' }, { amount: 3000, unit: 'GBP', field: 'cash' }]);
        expect(data.extraction.ambiguous).toEqual([expect.objectContaining({ amount: 40000, reason: 'pension_fund_type' })]);
    });

    it.each([
        ['£30,000 in a workplace pension in share funds', 'pension_equity'],
        ['£30,000 in a pension in a Shariah fund', 'pension_shariah'],
        ['£30,000 in a SIPP in a mixed fund', 'pension_mixed'],
        ['£150 a month on my student loan', 'student_loans'],
    ])('uses what the text says about %s', async (blob, field) => {
        expect((await read(blob)).extraction.mapped).toEqual([expect.objectContaining({ field })]);
    });

    it('asks for the type of a pension when the text names two', async () => {
        const { extraction } = await read('£30,000 in a workplace pension in Shariah shares');
        expect(extraction.ambiguous).toEqual([expect.objectContaining({ reason: 'pension_fund_type' })]);
        expect((await read('£30,000 student loan balance, I pay monthly')).extraction.mapped).toEqual([]);
    });

    it('asks what an ISA holds', async () => {
        const data = await read('£5,000 in an ISA');
        expect(data.extraction.ambiguous).toEqual([expect.objectContaining({ reason: 'isa_type' })]);
    });

    it.each(['between £10k and £15k', '£10,000 to £15,000', '£10k-£15k', '£10k – 15k', '10,000 pounds to 15,000 pounds'])('asks which amount to use from a range: %s', async blob => {
        const { extraction } = await read(`${blob} in savings`);
        expect(extraction.mapped).toEqual([]);
        expect(extraction.ambiguous).toEqual([10000, 15000].map(amount => expect.objectContaining({ amount, reason: 'range' })));
    });

    it('never mixes two currencies', async () => {
        const { currency, extraction } = await read('£12,000 in savings and $500 in checking');
        expect(currency).toBe('USD');
        expect(extraction.mapped).toEqual([{ amount: 500, unit: 'USD', field: 'cash' }]);
        expect(extraction.unresolved).toEqual([expect.objectContaining({ amount: 12000, unit: 'GBP', reason: 'unsupported_currency' })]);
    });

    it.each(['£12,000 in savings and 2 pounds of gold', '$12,000 in savings and 2 pounds of gold'])('does not take a weight for money: %s', async blob => {
        expect((await read(blob)).extraction.ambiguous).toEqual([expect.objectContaining({ amount: 2, reason: 'dollars_or_weight' })]);
    });
});

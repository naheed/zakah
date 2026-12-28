// AGPL-3.0-or-later
// A report has to show what the chat showed: every amount, under every method, in every currency, from a session or not.
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { calculateZakat } from '@zakatflow/core';
import { CURRENCIES } from '../currency.js';
import { getMetalPrices } from '../prices.js';
import { DETAIL_FIELDS } from '../session/coverage.js';
import { SessionStore } from '../session/store.js';
import { financialFields, MADHAB_IDS } from '../tools/financial_input.js';
import { connectClient, openReportLink, type ToolArgs } from './helpers/client.js';

let mcp: Awaited<ReturnType<typeof connectClient>>;
beforeAll(async () => { mcp = await connectClient(); });
afterEach(() => { SessionStore.clear(); });
afterAll(async () => { await mcp.close(); });

async function ok(name: string, args: ToolArgs) {
    const result = await mcp.call(name, args);
    expect(result.isError, result.content[0]?.text).toBeFalsy();
    return { ...result.structuredContent, text: result.content[0].text } as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
}
const failed = async (args: ToolArgs) => {
    const result = await mcp.call('create_report_link', args);
    expect(result.isError).toBe(true);
    expect(JSON.stringify(result)).not.toContain('#data=');
    return result.content[0].text;
};

/** The total that someone who opens the link sees. */
async function opened(link: string) {
    const data = openReportLink(link);
    const { silver, gold } = await getMetalPrices(data.currency);
    return calculateZakat(data, silver, gold).zakatDue;
}

async function expectSameTotal(args: ToolArgs, reportArgs = args) {
    const [estimate, report] = [await ok('calculate_zakat', args), await ok('create_report_link', reportArgs)];
    const label = JSON.stringify(args);
    expect(report.zakatDue, label).toBe(estimate.zakatDue);
    expect(report.currency, label).toBe(args.currency ?? 'USD');
    expect(openReportLink(report.reportLink).currency, label).toBe(report.currency);
    expect(await opened(report.reportLink), label).toBeCloseTo(estimate.zakatDue, 2);
    expect(openReportLink(report.reportLink), label).toEqual(openReportLink(estimate.reportLink));
    return report;
}

/** Enters each amount step by step, and says that it is not part of another balance. */
async function session(madhab: string, entries: Record<string, number>, separateHolding?: boolean, currency?: string) {
    const { sessionId } = await ok('start_session', { madhab, currency });
    let latest: Record<string, unknown> = { revision: 0 };
    for (const [assetType, amount] of Object.entries(entries)) {
        latest = await ok('add_asset', { sessionId, operation: 'set', assetType, amount, expectedRevision: latest.revision, separateHolding });
    }
    return { sessionId: sessionId as string, latest };
}

/** Fields that only mean something beside an amount. */
const WITH: Record<string, ToolArgs> = {
    gold_karat: { gold_grams: 100, gold_karat: 18 },
    bad_debt_years: { bad_debt_recovered: 9000, bad_debt_years: 3 },
    plan_529_growth: { plan_529_balance: 50000, plan_529_growth: 20000 },
    over_59_half: { four_oh_one_k: 80000, over_59_half: true },
    first_retirement_access_year: { four_oh_one_k: 80000, over_59_half: true, first_retirement_access_year: true },
};
const FIELDS = Object.keys(financialFields).filter((field) => field !== 'cash' && field !== 'currency');
const CASES = MADHAB_IDS.flatMap((madhab) => CURRENCIES.map((currency) => [madhab, currency] as const));

describe.each(CASES)('a report under %s in %s', (madhab, currency) => {
    it.each(FIELDS)('counts %s as calculate_zakat does', async (field) => {
        await expectSameTotal({ cash: 100000, madhab, currency, ...(WITH[field] ?? { [field]: 7000 }) });
    });

    it.each(DETAIL_FIELDS)('takes %s from a session', async (field) => {
        const { sessionId, latest } = await session(madhab, { cash: 100000, [field]: 7000 }, true, currency);
        const report = await expectSameTotal({ cash: 100000, madhab, currency, [field]: 7000 }, { sessionId });
        expect(report.zakatDue).toBe(latest.runningZakat);
    });

    it('takes all six basic balances from a session', async () => {
        const { sessionId } = await session(madhab, { cash: 90000, gold: 8000, silver: 7000, stocks: 60000, retirement: 50000, loans: 4000 }, undefined, currency);
        const report = await expectSameTotal({
            cash: 90000, gold_value: 8000, silver_value: 7000, stocks: 60000, retirement_total: 50000, loans: 4000, madhab, currency,
        }, { sessionId });
        expect(report).toMatchObject({ methodologyId: madhab, unansweredCategories: [], skippedCategories: [] });
    });

    it.each(['gold', 'silver'])('keeps a chosen %s nisab, with or without a session', async (nisab_standard) => {
        const args = { cash: 5000, madhab, currency, nisab_standard };
        await expectSameTotal(args);
        const { sessionId } = await session(madhab, { cash: 5000 }, undefined, currency);
        await expectSameTotal(args, { sessionId, nisab_standard });
    });
});

describe('create_report_link', () => {
    it('takes everything calculate_zakat takes, and a session', async () => {
        const { tools } = await mcp.client.listTools();
        const fields = (name: string) => Object.keys(tools.find((tool) => tool.name === name)!.inputSchema.properties!);
        expect(fields('create_report_link').sort())
            .toEqual([...fields('calculate_zakat').filter((field) => field !== 'corrects'), 'retirement', 'sessionId'].sort());
    });

    it('still takes a call written for the earlier version', async () => {
        await expectSameTotal(
            { cash: 20000, gold_value: 10000, stocks: 9000, retirement_total: 40000, over_59_half: true, loans: 2000, madhab: 'bradford' },
            { cash: 20000, gold_value: 10000, stocks: 9000, retirement: 40000, over_59_half: true, loans: 2000 },
        );
        await ok('create_report_link', { gold_value: 10000 });
    });

    it('says the total and what is in the report', async () => {
        const report = await ok('create_report_link', { cash: 20000, gold_jewelry: 10000, crypto: 50000, monthly_mortgage: 3000, madhab: 'hanafi' });
        expect(report.text).toContain('Zakat due in this report: $1,100.00 (Hanafi, estimate)');
        expect(report.text).toContain('Cash $20,000, Gold jewelry $10,000, Cryptocurrency $50,000, Mortgage payment $3,000 per month. Anything else is not in it.');
        expect(report.included.map(({ id, value }: { id: string; value: number }) => [id, value]))
            .toEqual([['cash', 20000], ['gold_jewelry', 10000], ['crypto', 50000], ['monthly_mortgage', 3000]]);
        expect(report).not.toHaveProperty('unansweredCategories');
    });

    it('shows pounds, the UK accounts and what a method has no rule for', async () => {
        const amounts = { cash: 20000, pension_equity: 50000 };
        const uk = await session('uk_nzf', amounts, undefined, 'GBP');
        const report = await expectSameTotal({ ...amounts, madhab: 'uk_nzf', currency: 'GBP' }, { sessionId: uk.sessionId });
        // 20,000 + 27% of 50,000 = 33,500. 2.5% is 837.50.
        expect(report.text).toContain('Zakat due in this report: £837.50');
        expect(report.text).toContain('Pension in share funds £50,000');
        expect(report.text).not.toContain('$');
        expect(report).not.toHaveProperty('unassessed');
        const hanafi = await ok('create_report_link', { ...amounts, madhab: 'hanafi', currency: 'GBP' });
        expect(hanafi).toMatchObject({ zakatDue: 500, unassessed: [{ id: 'pension_equity', value: 50000 }] });
        expect(hanafi.text).toContain('Zakat due in this report (SUBTOTAL): £500.00');
        expect(hanafi.text).toContain('It leaves out Pension in share funds (£50,000)');
    });

    it('says when a UK pension was counted like a fund of shares', async () => {
        const note = 'The £30,000 in UK pensions was treated as a fund of shares';
        const uk = { madhab: 'uk_nzf', currency: 'GBP' };
        expect((await ok('create_report_link', { ...uk, retirement: 30000 })).text).toContain(note);
        const { sessionId } = await session('uk_nzf', { retirement: 30000 }, undefined, 'GBP');
        expect((await ok('create_report_link', { sessionId })).text).toContain(note);
        expect((await ok('create_report_link', { ...uk, pension_mixed: 30000 })).text).not.toContain('was treated as');
    });

    it('never guesses the currency or reports a session in another one', async () => {
        expect(await failed({ cash: 20000, madhab: 'uk_nzf' })).toContain('currency is missing');
        expect((await ok('create_report_link', { cash: 20000 })).text).toContain('dollars (USD), assumed');
        const pounds = await session('hanafi', { cash: 20000 }, undefined, 'GBP');
        expect(await failed({ sessionId: pounds.sessionId, currency: 'USD' })).toContain('currency differs from the session');
        const dollars = await session('hanafi', { cash: 20000 });
        expect(await failed({ sessionId: dollars.sessionId, currency: 'GBP' })).toContain('currency differs from the session');
        await ok('create_report_link', { sessionId: dollars.sessionId, currency: 'USD' });
    });

    it('says what a session left out', async () => {
        const { sessionId, latest } = await session('hanafi', { cash: 20000, gold: 10000 });
        await ok('add_asset', { sessionId, operation: 'skip', assetType: 'silver', expectedRevision: latest.revision });
        const report = await ok('create_report_link', { sessionId });
        expect(report).toMatchObject({ zakatDue: 750, skippedCategories: ['silver'], unansweredCategories: ['stocks', 'retirement', 'loans'] });
        expect(report.text).toContain('Left out by choice: silver.\nNot asked: stocks, retirement, loans.');
        expect(report.text).toContain('anyone who has it can see them');
    });

    it('makes no link while an amount may be counted twice', async () => {
        const { sessionId } = await session('hanafi', { cash: 20000, gold: 10000, gold_jewelry: 5000 });
        expect(await failed({ sessionId })).toMatch(/not settled yet\. .*gold_jewelry/);
        const { sessionId: settled } = await session('hanafi', { cash: 20000, gold: 10000, gold_jewelry: 5000 }, true);
        expect(await ok('create_report_link', { sessionId: settled })).toMatchObject({ zakatDue: 875 });
    });

    it('never mixes a session with other amounts or another method', async () => {
        const { sessionId } = await session('hanafi', { cash: 20000, gold: 10000 });
        expect(await failed({ sessionId, cash: 25000 })).toContain('cash differs from the session');
        expect(await failed({ sessionId, crypto: 5000 })).toContain('crypto differs from the session');
        expect(await failed({ sessionId, madhab: 'shafii' })).toContain('the session uses hanafi');
        expect(await failed({ sessionId, cash: 0 })).toContain('cash differs from the session');
        const older = (await ok('start_session', { madhab: 'bradford' })).sessionId;
        await ok('add_asset', { sessionId: older, operation: 'set', assetType: 'retirement', amount: 50000, over_59_half: true, expectedRevision: 0 });
        expect(await failed({ sessionId: older, over_59_half: false })).toContain('over_59_half differs from the session');
        await ok('create_report_link', { sessionId: older, over_59_half: true, cash: 0 });
        // Repeating what the session holds is harmless
        expect(await ok('create_report_link', { sessionId, cash: 20000, gold_value: 10000, stocks: 0, madhab: 'hanafi' })).toMatchObject({ zakatDue: 750 });
    });

    it('makes no link for an empty or expired session', async () => {
        const { sessionId } = await session('hanafi', {});
        expect(await failed({ sessionId })).toContain('no amounts yet');
        SessionStore.clear();
        expect(await failed({ sessionId })).toContain('without sessionId');
    });

    it('does not change the session', async () => {
        const { sessionId, latest } = await session('hanafi', { cash: 20000 });
        const before = structuredClone(SessionStore.get(sessionId));
        await ok('create_report_link', { sessionId });
        expect(SessionStore.get(sessionId)).toEqual(before);
        expect(before!.revision).toBe(latest.revision);
    });

    it('rejects two ways to enter one holding', async () => {
        expect(await failed({ retirement: 5000, four_oh_one_k: 5000 })).toContain('send retirement or');
        expect(await failed({ retirement: 5000, retirement_total: 5000 })).toContain('not both');
        expect(await failed({ retirement: 0, retirement_total: 5000 })).toContain('not both');
        expect(await failed({ gold_value: 5000, gold_grams: 50 })).toContain('gold_value or gold_grams');
    });

    it('asks about 59½ only when it changes the report', async () => {
        const note = /ask only "Are you under 59½, or not\?"/;
        expect((await ok('create_report_link', { retirement: 50000, madhab: 'bradford' })).text).toMatch(note);
        expect((await ok('create_report_link', { retirement: 50000, madhab: 'hanafi' })).text).not.toMatch(note);
    });
});

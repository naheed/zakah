/*
 * Copyright (C) 2026 ZakatFlow
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU Affero General Public License as published
 * by the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 */

import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { GRAMS_PER_OUNCE, ZAKAT_PRESETS, calculateZakat } from '@zakatflow/core';
import { MADHAB_IDS } from '../tools/financial_input.js';
import { ASSET_SHARES, FUND_SHARES, RENTAL_RATE, expectedZakat, type AssetField, type LiabilityField } from '../../../../packages/core/src/__tests__/methodologyRulebook.js';
import * as gateway from '../gateway.js';
import { registerDeleteData } from '../tools/delete_data.js';
import { connectClient, currencyArgs, openReportLink, type ToolArgs } from './helpers/client.js';

/** The form field each tool input stands for, written by hand so a wrong mapping can't agree with itself. */
const FIELDS: Record<string, AssetField | LiabilityField> = {
    cash: 'checkingAccounts',
    gold_value: 'goldInvestmentValue',
    gold_jewelry: 'goldJewelryValue',
    silver_value: 'silverInvestmentValue',
    silver_jewelry: 'silverJewelryValue',
    crypto: 'cryptoCurrency',
    crypto_trading: 'cryptoTrading',
    staked_assets: 'stakedAssets',
    staked_rewards: 'stakedRewardsVested',
    liquidity_pool: 'liquidityPoolValue',
    stocks: 'passiveInvestmentsValue',
    active_trading: 'activeInvestments',
    reits: 'reitsValue',
    dividends: 'dividends',
    retirement_total: 'fourOhOneKVestedBalance',
    roth_ira_contributions: 'rothIRAContributions',
    roth_ira_earnings: 'rothIRAEarnings',
    traditional_ira: 'traditionalIRABalance',
    four_oh_one_k: 'fourOhOneKVestedBalance',
    hsa_balance: 'hsaBalance',
    plan_529_balance: 'educationSavings',
    revocable_trust: 'revocableTrustValue',
    irrevocable_trust: 'irrevocableTrustValue',
    real_estate_for_sale: 'realEstateForSale',
    land_banking: 'landBankingValue',
    rental_income: 'rentalPropertyIncome',
    business_cash: 'businessCashAndReceivables',
    business_inventory: 'businessInventory',
    illiquid_assets: 'illiquidAssetsValue',
    livestock: 'livestockValue',
    good_debt_owed: 'goodDebtOwedToYou',
    bad_debt_recovered: 'badDebtRecovered',
    loans: 'creditCardBalance',
    unpaid_bills: 'unpaidBills',
    monthly_mortgage: 'monthlyMortgage',
    student_loans: 'studentLoansDue',
    property_tax: 'propertyTax',
    living_expenses: 'monthlyLivingExpenses',
};
/** Converted at the metal price, so tested on their own. */
const WEIGHTS = ['gold_grams', 'silver_grams'];
/** Tested in currency.test.ts. */
const IN_CURRENCY_TEST = ['pension_equity', 'pension_shariah', 'pension_property', 'pension_mixed', 'pension_fixed_income', 'business_service_receivables'];

/** Enough cash to stay above every nisab with any single debt deducted. */
const CASH = 100000;

let mcp: Awaited<ReturnType<typeof connectClient>>;
beforeAll(async () => { mcp = await connectClient(); });
afterAll(() => mcp.close());

const calculate = async (args: ToolArgs) => (await mcp.call('calculate_zakat', args)).structuredContent;

describe('calculate_zakat', () => {
    it('has a ruling here for every amount it accepts', async () => {
        const { tools } = await mcp.client.listTools();
        const properties = tools.find(tool => tool.name === 'calculate_zakat')!.inputSchema.properties as Record<string, { type?: string }>;
        const amounts = Object.keys(properties).filter(field => properties[field].type === 'number' && !['gold_karat', 'plan_529_growth'].includes(field));
        expect(amounts.sort()).toEqual([...Object.keys(FIELDS), 'bonds', ...WEIGHTS, ...IN_CURRENCY_TEST].sort());
    });

    describe.each(MADHAB_IDS)('%s', (madhab) => {
        it.each(Object.entries(FIELDS))('counts %s as the rulebook says', async (field, formField) => {
            for (const over59Half of [false, true]) {
                const amount = field === 'cash' ? CASH : 4321;
                const amounts = { checkingAccounts: CASH, [formField]: amount };
                const expected = expectedZakat(madhab, amounts, { over59Half });
                const result = await calculate({ ...currencyArgs(madhab), cash: CASH, [field]: amount, over_59_half: over59Half, madhab });
                expect(result.totalAssets).toBeCloseTo(expected.assets, 2);
                expect(result.totalLiabilities).toBeCloseTo(expected.liabilities, 2);
                expect(result.zakatDue).toBeCloseTo(expected.zakatDue, 2);
            }
        });

        it('counts bonds in full, and only the usual share of stocks', async () => {
            const result = await calculate({ ...currencyArgs(madhab), cash: CASH, bonds: 10000, stocks: 10000, madhab });
            const share = FUND_SHARES.fixed_income[madhab] + ASSET_SHARES.passiveInvestmentsValue[0][madhab];
            expect(result.totalAssets).toBeCloseTo(CASH + 10000 * share, 2);
            expect(result.breakdown.items).toContainEqual({ id: 'bonds', label: 'Bonds and bond funds', gross: 10000, counted: 10000 });
        });

        it('opens a report that shows the same Zakat', async () => {
            const everything = Object.fromEntries([...Object.keys(FIELDS), 'bonds']
                .filter(field => field !== 'retirement_total').map((field, i) => [field, 1000 + 37 * i]));
            const result = await calculate({ ...currencyArgs(madhab), ...everything, cash: 500000, over_59_half: true, madhab });
            const { gold, silver } = result.metalPrices;
            expect(calculateZakat(openReportLink(result.reportLink), silver, gold)).toMatchObject({
                zakatDue: result.zakatDue, totalAssets: result.totalAssets, totalLiabilities: result.totalLiabilities, nisab: result.nisab,
            });
        });

        it('uses its own nisab unless told otherwise', async () => {
            const own = await calculate({ ...currencyArgs(madhab), cash: 1000, madhab });
            const other = ZAKAT_PRESETS[madhab].thresholds.nisab.default_standard === 'gold' ? 'silver' : 'gold';
            const chosen = await calculate({ ...currencyArgs(madhab), cash: 1000, madhab, nisab_standard: other });
            expect(own.nisab > chosen.nisab).toBe(other === 'silver');
            expect(openReportLink(chosen.reportLink).nisabStandard).toBe(other);
        });
    });

    it('converts metal weights at the price it reports', async () => {
        const result = await calculate({ cash: 0, gold_grams: 100, silver_grams: 1000, madhab: 'hanafi' });
        const { gold, silver } = result.metalPrices;
        expect(result.totalAssets).toBeCloseTo((100 * gold + 1000 * silver) / GRAMS_PER_OUNCE, 2);
    });

    it('counts gold by weight at its purity, and says when it assumed pure gold', async () => {
        const pure = await calculate({ cash: 20000, gold_grams: 100, madhab: 'hanafi' });
        const karat22 = await calculate({ cash: 20000, gold_grams: 100, gold_karat: 22, madhab: 'hanafi' });
        const gram = pure.metalPrices.gold / GRAMS_PER_OUNCE;
        expect(pure.totalAssets).toBeCloseTo(20000 + 100 * gram, 2);
        expect(karat22.totalAssets).toBeCloseTo(20000 + 100 * gram * 22 / 24, 2);
        expect(pure.breakdown.assumptions).toContain('Gold by weight is valued as pure (24 karat).');
        expect(karat22.breakdown.assumptions).toEqual([]);
        expect(karat22.review.inputs).toContainEqual(expect.objectContaining({ id: 'gold_value', label: 'Gold Investment (22 karat)', value: 100 }));
    });

    it.each([
        [{ cash: 20000, dividends: 2000 }, 'The $2,000 in dividends was added to the $20,000 in cash.'],
        [{ cash: 20000, rental_income: 2000 }, 'The $2,000 in rental income was added to the $20,000 in cash.'],
        [{ cash: 20000, gold_grams: 100 }, 'The 100 g of gold was valued as pure 24 karat.'],
    ])('discloses the assumption in %o', async (args, note) => {
        const text = async (input: ToolArgs) => (await mcp.call('calculate_zakat', input)).content[0].text;
        expect(await text(args)).toContain(note);
        expect(await text({ ...args, cash: 0, gold_karat: 22 })).not.toContain(note);
    });

    it('charges rent its own rate only when it is entered as rent', async () => {
        const due = async (args: ToolArgs) => (await calculate({ ...args, madhab: 'qaradawi', nisab_standard: 'silver' })).zakatDue;
        expect(await due({ cash: 18000, rental_income: 2000 })).toBeCloseTo(18000 * 0.025 + 2000 * 0.1, 2);
        expect(await due({ cash: 20000 })).toBeCloseTo(500, 2);
    });

    it('owes nothing below the nisab', async () => {
        expect(await calculate({ cash: 100 })).toMatchObject({ zakatDue: 0, isAboveNisab: false, methodologyId: 'bradford' });
    });

    it('says which source sent the person to the report', async () => {
        const { reportLink } = await calculate({ cash: 10000 });
        expect(reportLink).toMatch(/^https:\/\/zakatflow\.org\/?\?/);
        expect(new URL(reportLink).searchParams.get('utm_medium')).toBe('widget');
    });

    it.each([['a negative amount', { cash: -1 }], ['no cash', {}], ['an unknown methodology', { cash: 1, madhab: 'balanced' }], ['a misspelled field', { cash: 1, stock: 5 }]])(
        'rejects %s', async (_, args) => {
            expect((await mcp.call('calculate_zakat', args)).isError).toBe(true);
        });
});

describe('compare_madhabs', () => {
    it('describes each methodology by the rules it applied', async () => {
        const { structuredContent } = await mcp.call('compare_madhabs', { cash: 5000, stocks: 10000, methodologies: ['bradford', 'hanafi', 'shafii', 'amja'] });
        const due = Object.fromEntries(structuredContent.comparisons.map((c: { methodologyId: string; zakatDue: number }) => [c.methodologyId, c.zakatDue]));
        // AMJA counts only the cash, which is below its gold nisab
        expect(due).toMatchObject({ bradford: 200, hanafi: 187.5, amja: 0 });
        for (const { methodologyId, methodologyName } of structuredContent.comparisons) {
            expect(methodologyName).toBe(ZAKAT_PRESETS[methodologyId].meta.name);
        }
    });
});

describe('create_report_link', () => {
    it.each(Object.entries({
        cash: 'checkingAccounts', gold_value: 'goldInvestmentValue', silver_value: 'silverInvestmentValue', stocks: 'passiveInvestmentsValue',
        retirement: 'fourOhOneKVestedBalance', loans: 'creditCardBalance',
    } as const))('carries %s into the report total', async (field, formField) => {
        const { structuredContent } = await mcp.call('create_report_link', { cash: CASH, [field]: 60000, madhab: 'hanafi' });
        const amounts = { checkingAccounts: CASH, [formField]: 60000 };
        expect(calculateZakat(openReportLink(structuredContent.reportLink)).zakatDue).toBeCloseTo(expectedZakat('hanafi', amounts).zakatDue, 2);
    });

    it('keeps bonds apart from stocks', async () => {
        const { structuredContent } = await mcp.call('create_report_link', { cash: CASH, stocks: 10000, bonds: 10000, madhab: 'bradford' });
        expect(calculateZakat(openReportLink(structuredContent.reportLink)).totalAssets).toBeCloseTo(CASH + 13000, 2);
    });

    it('takes every field its tool accepts', async () => {
        const { tools } = await mcp.client.listTools();
        expect(Object.keys(tools.find(tool => tool.name === 'create_report_link')!.inputSchema.properties!).sort())
            .toEqual(['bonds', 'cash', 'currency', 'first_retirement_access_year', 'gold_value', 'loans', 'madhab', 'over_59_half', 'retirement', 'silver_value', 'stocks']);
    });
});

describe('a step-by-step session', () => {
    it('ends at the same Zakat as asking once, and accepts corrections', async () => {
        const { sessionId } = (await mcp.call('start_session')).structuredContent;
        const add = async (assetType: string, amount: number) => mcp.call('add_asset', { sessionId, assetType, amount });
        await add('cash', 40000);
        await add('gold', 6000);
        await add('silver', 700);
        await add('stocks', 50000);
        await add('retirement', 9000);
        await add('loans', 3000);
        const last = await add('cash', -10000);
        const once = await calculate({ cash: 30000, gold_value: 6000, silver_value: 700, stocks: 50000, traditional_ira: 9000, unpaid_bills: 3000 });
        expect(last.structuredContent.runningZakat).toBeCloseTo(once.zakatDue, 2);
        expect((await add('gold', -6001)).isError).toBe(true);
    });

    it('refuses an unknown session', async () => {
        expect((await mcp.call('add_asset', { sessionId: 'nope', assetType: 'cash', amount: 1 })).isError).toBe(true);
    });
});

describe('list_methodologies', () => {
    it('lists all of them, with the special rental rate in the rulebook', async () => {
        const text = JSON.stringify(await mcp.call('list_methodologies'));
        for (const madhab of MADHAB_IDS) expect(text).toContain(ZAKAT_PRESETS[madhab].meta.name);
        for (const madhab of MADHAB_IDS) {
            expect(ZAKAT_PRESETS[madhab].assets.real_estate.rental_property.income_rate).toBe(RENTAL_RATE[madhab]);
        }
    });
});

describe('view_legal', () => {
    it.each([
        ['privacy', ['Privacy Policy', 'What We Collect', 'Data Deletion', 'Encryption', 'zakatflow.org/privacy']],
        ['terms', ['Terms of Service', 'Guidance, Not Advice', 'Warranties', 'Governing Law', 'zakatflow.org/terms']],
    ])('%s covers each required section', async (document, sections) => {
        const { content } = await mcp.call('view_legal', { document });
        for (const section of sections) expect(content[0].text).toContain(section);
    });

    it.each(['privacy', 'terms'])('%s describes sessions and report links as the full policy does', async document => {
        const { content } = await mcp.call('view_legal', { document });
        expect(content[0].text).toMatch(/30 minutes after (its|the) last change/);
        expect(content[0].text).toMatch(/anyone who has (the|a report) link can read/i);
        expect(content[0].text).not.toMatch(/inputs[^\n]*immediately discarded/i);
        // The website saves an opened report to the account: see autosave-signed-in.spec.ts
        expect(content[0].text).toMatch(/saved to (your|the) ZakatFlow account, encrypted/);
        expect(content[0].text).toMatch(/anonymized usage record/i);
    });
});

describe('delete_my_data', () => {
    type Handler = (args: { chatgpt_user_id: string; confirm: boolean }, extra: unknown) => Promise<{ content: { text: string }[] }>;
    const handler = () => {
        let found: Handler | undefined;
        registerDeleteData({ registerTool: (_name: string, _config: unknown, run: Handler) => { found = run; } } as never);
        return found!;
    };

    it('is not offered by the public server, and the privacy policy does not promise it', async () => {
        const { readFileSync } = await import('node:fs');
        const { tools } = await mcp.client.listTools();
        expect(tools.map(tool => tool.name)).not.toContain('delete_my_data');
        const policy = readFileSync(new URL('../../../web/src/content/privacy.ts', import.meta.url), 'utf8');
        expect(policy).toContain('4a.4 Session Data Deletion');
        expect(policy).not.toContain('delete_my_data');
    });

    it('deletes nothing until the person confirms', async () => {
        const configured = vi.spyOn(gateway, 'isGatewayConfigured').mockReturnValue(true);
        const callGateway = vi.spyOn(gateway, 'callGateway').mockResolvedValue({ deleted: true, user_id: 'u' });
        try {
            const { content } = await handler()({ chatgpt_user_id: 'me', confirm: false }, {});
            expect(content[0].text).toContain('no data was deleted');
            expect(callGateway).not.toHaveBeenCalled();
            await handler()({ chatgpt_user_id: 'me', confirm: true }, {});
            expect(callGateway).toHaveBeenCalledWith('delete_user_data', { chatgpt_user_id: 'me' });
        } finally {
            configured.mockRestore();
            callGateway.mockRestore();
        }
    });
});

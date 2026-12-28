/* Copyright (C) 2026 ZakatFlow · AGPL-3.0-or-later */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { calculateZakat } from '@zakatflow/core';
import { createMcpServer } from '../app.js';
import { breakdownSchema, differenceSchema, explainDifferences, explainResult } from '../tools/explanation.js';
import { currencyArgs, METHOD_GROUPS } from './helpers/client.js';
import { financialFields, MADHAB_IDS, toFormData } from '../tools/financial_input.js';

const prices = { silver: 42, gold: 3600, asOf: '2026-12-24' };
vi.mock('../prices.js', async importOriginal => ({
    ...await importOriginal<typeof import('../prices.js')>(),
    getMetalPrices: async () => prices,
}));

const client = new Client({ name: 'breakdown-test', version: '1' });
beforeAll(async () => {
    const [user, tool] = InMemoryTransport.createLinkedPair();
    await createMcpServer().connect(tool);
    await client.connect(user);
    await client.listTools(); // Exercise the advertised output schemas.
});
afterAll(() => client.close());

type Row = { methodologyId: string; netZakatableWealth: number; zakatDue: number; breakdown: ReturnType<typeof explainResult> };
async function call(name: string, args: Record<string, unknown>) {
    const response = await client.callTool({ name, arguments: args });
    expect(response.isError).toBeFalsy();
    return response.structuredContent!;
}
async function compare(args: Record<string, unknown>) {
    const response = await call('compare_madhabs', args);
    const differences = differenceSchema.array().parse(response.differences);
    const rows = response.comparisons as Row[];
    for (const row of rows) {
        const breakdown = breakdownSchema.parse(row.breakdown);
        expect(breakdown.reconciled).toBe(true);
        const counted = breakdown.items.reduce((sum, item) => sum + item.counted, 0);
        expect(Math.max(0, counted - breakdown.deductions)).toBeCloseTo(row.netZakatableWealth, 2);
    }
    return { rows, differences };
}

describe('a bad debt that is repaid', () => {
    const args = { cash: 100000, bad_debt_recovered: 10000 };

    it('is due for every year it was owed with the Shafi\'i method only', async () => {
        const { rows } = await compare({ ...args, bad_debt_years: 5, methodologies: ['shafii', 'hanafi', 'maliki'] });
        expect(rows[0].zakatDue).toBeCloseTo(2500 + 250 + 243.75 + 237.65625 + 231.71484375 + 225.92197265625, 6);
        expect(rows.slice(1).map(row => row.zakatDue)).toEqual([2750, 2750]);
        expect(rows[0].breakdown.assumptions.join()).toContain('$939.04 for 4 earlier years');
        expect(rows.slice(1).flatMap(row => row.breakdown.assumptions)).toEqual([]);
    });

    it('says that one year was counted when the years are missing', async () => {
        const said = async (extra: object) => {
            const { content } = await client.callTool({ name: 'calculate_zakat', arguments: { ...args, madhab: 'shafii', ...extra } });
            return (content as { text: string }[])[0].text;
        };
        expect(await said({})).toContain('counted for one year');
        expect(await said({ bad_debt_years: 1 })).not.toContain('counted for one year');
        expect(await said({ bad_debt_years: 3 })).toContain('for 2 earlier years');
        expect(await said({ bad_debt_years: 3 })).not.toContain('stop counting');
        const { zakatDue: _due, nisab } = await call('calculate_zakat', { cash: 0, madhab: 'shafii' }) as { zakatDue: number; nisab: number };
        expect(await said({ cash: 0, bad_debt_recovered: Math.ceil(nisab), bad_debt_years: 5 })).toContain('stop counting');
        expect(await said({ madhab: 'bradford' })).not.toContain('counted for one year');
    });
});

describe('calculation explanations', () => {
    it.each([
        ['amja', { over_59_half: true }, 10000, true],
        ['amja', { over_59_half: false }, 6500, false],
        ['bradford', { over_59_half: true }, 3000, false],
        ['bradford', { first_retirement_access_year: true }, 10000, true],
        ['tahir_anwar', { over_59_half: true }, 10000, false],
    ])('counts Roth earnings under %s with %o, and says when it assumes the 5-year rule is met', async (madhab, access, counted, assumed) => {
        const { breakdown } = await call('calculate_zakat', { cash: 50000, roth_ira_earnings: 10000, madhab, ...access }) as Row;
        expect(breakdown.items.find(item => item.id === 'roth_ira_earnings')?.counted).toBeCloseTo(counted);
        expect(breakdown.assumptions.some(line => /first Roth IRA is at least 5 years old/.test(line))).toBe(assumed);
    });

    it('reports assessed amounts and exemptions, with pair changes matching direct calculations', async () => {
        const args = { cash: 15000, stocks: 50000, gold_jewelry: 5000 };
        const { rows, differences } = await compare({ ...args, methodologies: ['hanafi', 'shafii', 'bradford'] });
        expect(rows.map(r => [r.netZakatableWealth, r.zakatDue])).toEqual([[32500, 812.5], [65000, 1625], [35000, 875]]);
        expect(differences).toEqual([
            { from: 'hanafi', to: 'shafii', kind: 'combined', itemIds: ['gold_jewelry', 'stocks'], netChange: 32500, zakatChange: 812.5 },
            { from: 'hanafi', to: 'bradford', kind: 'assets', itemIds: ['stocks'], netChange: 2500, zakatChange: 62.5 },
            { from: 'shafii', to: 'bradford', kind: 'combined', itemIds: ['gold_jewelry', 'stocks'], netChange: -30000, zakatChange: -750 },
        ]);
        expect(rows[1].breakdown.items.find(x => x.id === 'gold_jewelry')).toMatchObject({ gross: 5000, counted: 0 });
        expect(rows[2].breakdown.items.find(x => x.id === 'stocks')).toMatchObject({ gross: 50000, counted: 15000 });
        for (const row of rows) {
            const single = await call('calculate_zakat', { ...args, madhab: row.methodologyId });
            expect(single.breakdown).toEqual(row.breakdown);
            expect(JSON.stringify(single.breakdown)).not.toMatch(/color|sessionId|reportLink|formData/);
        }
    });
    it('keeps effective deductions separate from gross debt, including the zero floor', async () => {
        const { rows, differences } = await compare({ cash: 50000, loans: 5000, methodologies: ['hanafi', 'shafii'] });
        expect(rows.map(row => row.breakdown.deductions)).toEqual([5000, 0]);
        expect(differences[0]).toMatchObject({ kind: 'deductions', itemIds: [], zakatChange: 125 });
        const over = await compare({ cash: 500, loans: 5000, methodologies: ['hanafi', 'shafii'] });
        expect(over.rows[0].netZakatableWealth).toBe(0);
        expect(over.differences[0]).toMatchObject({ netChange: 500, zakatChange: 0 });
    });
    it('attributes threshold crossings separately and suppresses identical estimates', async () => {
        const methodologies = ['hanafi', 'shafii'];
        expect((await compare({ cash: 5000, methodologies })).differences[0]).toMatchObject({
            kind: 'threshold', netChange: 0, zakatChange: -125,
        });
        expect((await compare({ cash: 100000, methodologies })).differences).toEqual([]);
    });
    it('does not imply a flat rate for mixed rental income', async () => {
        const { rows, differences } = await compare({
            cash: 50000, rental_income: 10000, methodologies: ['hanafi', 'qaradawi'],
        });
        expect(rows[1].breakdown).toMatchObject({ rate: null, rateOverrides: [{ amount: 10000, rate: 0.1 }] });
        expect(differences[0]).toMatchObject({ kind: 'rate', netChange: 0, zakatChange: 750 });
    });
    it.each([
        [{}, 0, 1],
        [{ over_59_half: true }, 30000, 0],
        [{ over_59_half: true, first_retirement_access_year: true }, 75000, 1],
    ] as const)('preserves retirement assumptions for %o', async (access, counted, notes) => {
        const response = await call('calculate_zakat', { cash: 0, madhab: 'bradford', retirement_total: 100000, ...access });
        const breakdown = breakdownSchema.parse(response.breakdown);
        expect(breakdown.items).toMatchObject([{ id: 'retirement_total', gross: 100000, counted }]);
        expect(breakdown.assumptions).toHaveLength(notes);
    });
    it('withholds unreconciled items instead of inventing an allocation', () => {
        const input = { cash: 45000 };
        const data = toFormData(input, prices, 'bradford');
        const result = calculateZakat(data, prices.silver, prices.gold);
        result.enhancedBreakdown.liquidAssets.items[0].zakatableAmount = 1;
        expect(explainResult(input, data, result)).toMatchObject({ reconciled: false, items: [] });
    });
    it('withholds the items when one of them is not known', () => {
        const input = { cash: 45000 };
        const data = toFormData(input, prices, 'bradford');
        const result = calculateZakat(data, prices.silver, prices.gold);
        // It counts for nothing, so only the unknown name can show that something is missing.
        result.enhancedBreakdown.exempt.items.push({ ...result.enhancedBreakdown.liquidAssets.items[0], name: 'Something new' });
        expect(explainResult(input, data, result)).toMatchObject({ reconciled: false, items: [] });
    });
    it('names no single cause unless both estimates list the same holdings', () => {
        const row = (methodologyId: string, items: { id: 'cash' | 'stocks'; gross: number; counted: number }[], reconciled = true) => {
            const net = items.reduce((sum, item) => sum + item.counted, 0);
            return { methodologyId, netZakatableWealth: net, zakatDue: net * 0.025, isAboveNisab: true, breakdown: {
                reconciled, items: items.map(item => ({ ...item, label: item.id })), deductions: 0, rate: 0.025, assumptions: [],
            } };
        };
        const cash = { id: 'cash' as const, gross: 20000, counted: 20000 };
        const stocks = (gross: number, counted: number) => ({ id: 'stocks' as const, gross, counted });
        const full = row('a', [cash, stocks(10000, 10000)]);
        const pair = (other: ReturnType<typeof row>) => explainDifferences([full, other])[0];
        expect(pair(row('b', [cash, stocks(10000, 3000)]))).toMatchObject({ kind: 'assets', itemIds: ['stocks'], netChange: -7000, zakatChange: -175 });
        for (const other of [
            row('b', [cash, stocks(10000, 3000)], false),
            row('b', [cash, stocks(9000, 3000)]),
            row('b', [{ ...cash, counted: 13000 }]),
        ]) expect(pair(other)).toMatchObject({ kind: 'combined', itemIds: [] });
    });
    it.each(['netZakatableWealth', 'zakatDue', 'breakdown'] as const)('skips an estimate without its %s', missing => {
        const row = (methodologyId: string, net: number) => ({ methodologyId, netZakatableWealth: net, zakatDue: net / 40, isAboveNisab: true,
            breakdown: { reconciled: true, items: [], deductions: 0, rate: 0.025, assumptions: [] } });
        const partial = { ...row('a', 100), [missing]: undefined };
        expect(explainDifferences([partial, row('b', 200)])).toEqual([]);
        expect(explainDifferences([row('b', 200), partial])).toEqual([]);
        expect(explainDifferences([row('a', 100), row('b', 200)])).toHaveLength(1);
    });
    it.each(MADHAB_IDS)('reconciles every exposed balance independently for %s', (method) => {
        const fields = Object.keys(financialFields).filter(field => !['currency', 'over_59_half', 'first_retirement_access_year', 'gold_karat', 'bad_debt_years', 'plan_529_growth'].includes(field));
        expect(fields.length).toBeGreaterThan(30);
        for (const field of fields) {
            const args = { ...currencyArgs('uk_nzf'), cash: 12345.67, [field]: 123.45 };
            const data = toFormData(args, prices, method as Parameters<typeof toFormData>[2]);
            const result = calculateZakat(data, prices.silver, prices.gold);
            const projected = explainResult(args, data, result);
            expect(projected.reconciled, field).toBe(true);
            const id = field.replace('_grams', '_value');
            if (!['loans','unpaid_bills','monthly_mortgage','student_loans','property_tax','living_expenses'].includes(id)) {
                const listed = [...projected.items, ...projected.unassessed ?? []];
                expect(listed.filter(item => item.id === id), id).toHaveLength(1);
            }
        }
    });
});

describe('a 529 plan', () => {
    const plan = { cash: 100000, plan_529_balance: 40000 };
    const failed = async (args: Record<string, unknown>) => {
        const response = await client.callTool({ name: 'calculate_zakat', arguments: args });
        expect(response.isError).toBe(true);
        return (response.content as { text: string }[])[0].text;
    };

    it('counts as each method says, with and without the growth', async () => {
        const counted = async (args: object) => Object.fromEntries((await Promise.all(METHOD_GROUPS.map(async methodologies => (await compare({ ...args, currency: 'USD', methodologies })).rows))).flat()
            .map(row => [row.methodologyId, row.breakdown.items.find(({ id }) => id === 'plan_529_balance')?.counted]));
        const full = { bradford: 0, hanafi: 40000, tahir_anwar: 40000, shafii: 40000, maliki: 40000, hanbali: 40000, amja: 40000, qaradawi: 40000, uk_nzf: undefined };
        expect(await counted(plan)).toEqual(full);
        const net = 36500;
        expect(await counted({ ...plan, plan_529_growth: 10000 })).toEqual({ ...full, shafii: net, maliki: net, hanbali: net, amja: net, qaradawi: net });
    });

    it('says what was assumed and what is our reading, on the card and in the text', async () => {
        const said = async (madhab: string, args: object = {}) => {
            const response = await client.callTool({ name: 'calculate_zakat', arguments: { ...plan, ...args, madhab } });
            const { breakdown } = response.structuredContent as { breakdown: Row['breakdown'] };
            const text = (response.content as { text: string }[])[0].text;
            for (const assumption of breakdown.assumptions) expect(text).toContain(assumption);
            return breakdown.assumptions.join(' ');
        };
        expect(await said('hanafi')).toMatch(/does not say how much counts.*ZakatFlow's reading/);
        expect(await said('amja')).toContain('its growth was not given');
        expect(await said('amja', { plan_529_growth: 0 })).toBe('');
        expect(await said('amja', { plan_529_growth: 10000 })).toContain('An estimated 25% income tax and the 10% penalty');
        expect(await said('bradford')).toContain('until it is withdrawn');
        expect(await said('hanafi', { plan_529_balance: 0 })).toBe('');
    });

    it('refuses a growth that is more than the balance', async () => {
        expect(await failed({ ...plan, plan_529_growth: 40001 })).toContain('cannot be more than plan_529_balance');
        expect(await failed({ cash: 5, plan_529_growth: 1 })).toContain('cannot be more than plan_529_balance');
    });

    it('explains a correction of the growth', async () => {
        const first = await call('calculate_zakat', { ...plan, madhab: 'amja' });
        const { change } = await call('calculate_zakat', { ...plan, plan_529_growth: 10000, madhab: 'amja', corrects: first.estimateRef });
        expect(change).toMatchObject({ verified: true, zakatChange: -87.5, changed: expect.arrayContaining(['Growth in the 529 plan: not given to $10,000']) });
    });
});

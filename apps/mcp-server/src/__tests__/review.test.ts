/* Copyright (C) 2026 ZakatFlow · AGPL-3.0-or-later */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { calculateZakat } from '@zakatflow/core';
import { createMcpServer } from '../app.js';
import type { breakdownSchema } from '../tools/explanation.js';
import { financialFields, MADHAB_IDS, toFormData } from '../tools/financial_input.js';
import { reviewInputs, reviewSchema, type Review } from '../tools/review.js';
import type { z } from 'zod';

const prices = { silver: 42, gold: 3600, asOf: '2026-12-24' };
vi.mock('../prices.js', async importOriginal => ({
    ...await importOriginal<typeof import('../prices.js')>(),
    getMetalPrices: async () => prices,
}));
vi.mock('../analytics.js', () => ({
    getDefaultSessionId: () => 'synthetic', recordAnonymousCalculation: async () => {},
}));

const client = new Client({ name: 'review-test', version: '1' });
beforeAll(async () => {
    const [user, tool] = InMemoryTransport.createLinkedPair();
    await createMcpServer().connect(tool);
    await client.connect(user);
    await client.listTools(); // The client then validates results against the advertised schemas.
});
afterAll(() => client.close());

type Estimate = {
    zakatDue: number; totalLiabilities: number; netZakatableWealth: number;
    review: Review; breakdown: z.infer<typeof breakdownSchema>;
};
async function call(name: string, args: Record<string, unknown>) {
    const response = await client.callTool({ name, arguments: args });
    expect(response.isError).toBeFalsy();
    const content = response.structuredContent as Record<string, unknown>;
    reviewSchema.parse(content.review);
    return { content, text: JSON.stringify(response.content) };
}
const calculate = async (args: Record<string, unknown>) =>
    (await call('calculate_zakat', args)).content as unknown as Estimate;
const entered = (review: Review, id: string) => review.inputs.find(item => item.id === id);
const counted = (estimate: Estimate, id: string) => estimate.breakdown.items.find(item => item.id === id)?.counted;

describe('review data', () => {
    it('keeps the original balance apart from the counted amount', async () => {
        const estimate = await calculate({ madhab: 'bradford', cash: 25000, stocks: 40000, loans: 3000 });
        expect(estimate.review).toEqual({
            version: 1,
            methodologyBasis: 'requested',
            inputs: [
                { id: 'cash', label: 'Cash', kind: 'asset', value: 25000, unit: 'usd' },
                { id: 'stocks', label: 'Passive stocks', kind: 'asset', value: 40000, unit: 'usd' },
                { id: 'loans', label: 'Debts due now', kind: 'deduction', value: 3000, unit: 'usd' },
            ],
            qualifiers: [],
        });
        expect(counted(estimate, 'stocks')).toBe(12000);
        expect([estimate.totalLiabilities, estimate.netZakatableWealth, estimate.zakatDue]).toEqual([3000, 34000, 850]);
    });

    it('separates exempt, explicitly zero and missing amounts', async () => {
        const estimate = await calculate({ madhab: 'shafii', cash: 15000, gold_jewelry: 5000, stocks: 0 });
        expect(entered(estimate.review, 'gold_jewelry')?.value).toBe(5000);
        expect(counted(estimate, 'gold_jewelry')).toBe(0);
        expect(entered(estimate.review, 'stocks')).toEqual(
            { id: 'stocks', label: 'Passive stocks', kind: 'asset', value: 0, unit: 'usd' });
        expect(entered(estimate.review, 'crypto')).toBeUndefined();
    });

    it('does not present the required cash argument as a deliberate zero', () => {
        expect(reviewInputs({ cash: 0 }).inputs).toMatchObject([{ id: 'cash', value: 0, provenance: 'unknown' }]);
        expect(reviewInputs({ cash: 1 }).inputs[0]).not.toHaveProperty('provenance');
    });

    it('keeps weights in grams and joins them to the converted dollar value', async () => {
        const estimate = await calculate({ cash: 1000, gold_grams: 100, gold_value: 0, silver_grams: 0 });
        expect(estimate.review.inputs.filter(item => item.id === 'gold_value')).toMatchObject([{ value: 100, unit: 'grams' }]);
        expect(entered(estimate.review, 'silver_value')).toMatchObject({ value: 0, unit: 'grams' });
        expect(estimate.breakdown.items.find(item => item.id === 'gold_value')?.gross).toBeCloseTo(100 * 3600 / 31.1034768, 0);
        expect(reviewInputs({ cash: 1, gold_value: 500, gold_grams: 0 }).inputs[1]).toMatchObject({ value: 500, unit: 'usd' });
    });

    it('reports debts as sent, without a counted amount for each one', async () => {
        const debts = { loans: 5000, monthly_mortgage: 2000 };
        const estimate = await calculate({ madhab: 'hanafi', cash: 500, ...debts });
        expect(estimate.netZakatableWealth).toBe(0); // The deduction cannot go below zero.
        expect(entered(estimate.review, 'monthly_mortgage')).toMatchObject({ value: 2000, unit: 'usd_per_month', kind: 'deduction' });
        for (const item of estimate.review.inputs) expect(item).not.toHaveProperty('counted');
        const none = await calculate({ madhab: 'shafii', cash: 50000, ...debts });
        expect(none.totalLiabilities).toBe(0);
        expect(entered(none.review, 'loans')?.value).toBe(5000);
    });

    it.each([
        ['unanswered', {}, [{ id: 'over_59_half', value: false, basis: 'assumed' }]],
        ['answered', { over_59_half: false }, [{ id: 'over_59_half', value: false, basis: 'entered' }]],
        ['first year', { first_retirement_access_year: true }, [{ id: 'first_retirement_access_year', value: true, basis: 'entered' }]],
    ])('records whether a retirement answer was given: %s', async (_name, answers, qualifiers) => {
        const estimate = await calculate({ cash: 0, retirement_total: 100000, ...answers });
        expect(estimate.review.qualifiers).toEqual(qualifiers);
    });

    it('does not report an assumption that cannot affect the estimate', () => {
        expect(reviewInputs({ cash: 1, retirement_total: 0 }).qualifiers).toEqual([]);
    });

    it('says when the methodology was not chosen by the caller', async () => {
        expect((await calculate({ cash: 5000 })).review.methodologyBasis).toBe('default');
        expect((await calculate({ cash: 5000, madhab: 'bradford' })).review.methodologyBasis).toBe('requested');
    });

    it('lists shared comparison inputs once, with the same IDs as a single estimate', async () => {
        const shared = { cash: 25000, stocks: 40000, loans: 3000 };
        const two = await call('compare_madhabs', { ...shared, retirement: 9000, methodologies: ['hanafi', 'bradford'] });
        const four = await call('compare_madhabs', { ...shared, retirement: 9000, methodologies: ['hanafi', 'bradford', 'shafii', 'amja'] });
        const single = await calculate({ ...shared, retirement_total: 9000, madhab: 'bradford' });
        const { methodologyBasis: _basis, ...inputs } = single.review;
        expect(two.content.review).toEqual(inputs);
        expect(four.content.review).toEqual(inputs);
        for (const row of four.content.comparisons as Estimate[]) {
            expect(row).not.toHaveProperty('review');
            expect(row.breakdown.items.map(item => item.id)).toContain('retirement_total');
        }
    });

    it('stays small and out of the text result, even with every field and four methods', async () => {
        const amounts = Object.fromEntries(Object.keys(financialFields)
            .filter(field => !['over_59_half', 'first_retirement_access_year', 'gold_grams', 'silver_grams', 'retirement_total'].includes(field))
            .map((field, index) => [field, 1234.56 + index]));
        const { content, text } = await call('compare_madhabs', { ...amounts, methodologies: ['hanafi', 'bradford', 'shafii', 'amja'] });
        const size = (value: unknown) => new TextEncoder().encode(JSON.stringify(value)).length;
        expect(size(content.review)).toBeLessThan(4096);
        expect(size(content.review)).toBeLessThan(size(content) / 4);
        expect(text).not.toMatch(/provenance|qualifiers|usd_per_month/);
        const typical = await call('compare_madhabs', { cash: 25000, stocks: 40000, loans: 3000, methodologies: ['hanafi', 'bradford', 'shafii', 'amja'] });
        expect(size(typical.content.review)).toBeLessThan(512);
    });

    it.each(MADHAB_IDS)('joins every entered asset to the breakdown and leaves the engine result alone: %s', async madhab => {
        const fields = Object.keys(financialFields).filter(field => !['over_59_half', 'first_retirement_access_year'].includes(field));
        for (const field of fields) {
            const input = { cash: 12345.67, [field]: 123.45 };
            const estimate = await calculate({ ...input, madhab });
            const engine = calculateZakat(toFormData(input, prices, madhab), prices.silver, prices.gold);
            expect([estimate.zakatDue, estimate.netZakatableWealth, estimate.totalLiabilities], field)
                .toEqual([engine.zakatDue, engine.netZakatableWealth, engine.totalLiabilities]);
            for (const item of estimate.review.inputs) {
                expect(item.label, field).not.toBe(item.id);
                const match = estimate.breakdown.items.find(other => other.id === item.id);
                if (item.kind === 'deduction') expect(match, field).toBeUndefined();
                else expect(match?.label, field).toBe(item.label);
            }
        }
    });

    it('keeps review data optional, so earlier results still satisfy the schema', async () => {
        const { tools } = await client.listTools();
        for (const name of ['calculate_zakat', 'compare_madhabs']) {
            const schema = tools.find(tool => tool.name === name)!.outputSchema!;
            expect(schema.properties).toHaveProperty('review');
            expect(schema.required).not.toContain('review');
        }
    });
});

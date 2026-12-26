// AGPL-3.0-or-later
import { createHash } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { SESSION_TTL_MS } from '../session/store.js';

const PRICES = { gold: 4900, silver: 73, asOf: '2026-12-24' };
let prices = PRICES;
vi.mock('../prices.js', async (original) => ({
    ...await original<typeof import('../prices.js')>(),
    getMetalPrices: async () => prices,
}));
const { connectClient } = await import('./helpers/client.js');

let server: Awaited<ReturnType<typeof connectClient>>;
beforeAll(async () => { server = await connectClient(); });
afterAll(() => server.close());
beforeEach(() => { prices = PRICES; });

type Args = Record<string, unknown>;
const passive = { madhab: 'bradford', cash: 25000, stocks: 40000, loans: 3000 };
const active = { madhab: 'bradford', cash: 25000, active_trading: 40000, loans: 3000 };

async function calculate(args: Args) {
    const reply = await server.call('calculate_zakat', args);
    expect(reply.isError).toBeFalsy();
    return { text: reply.content[0].text, ...reply.structuredContent } as unknown as
        { text: string; zakatDue: number; estimateRef: string; change?: Args; review: { inputs: { id: string }[] } };
}
async function correct(from: Args, to: Args) {
    const { estimateRef } = await calculate(from);
    return calculate({ ...to, corrects: estimateRef });
}

describe('a corrected estimate', () => {
    it('replaces a passive holding with active trading', async () => {
        const result = await correct(passive, active);
        expect(result.zakatDue).toBe(1550);
        expect(result.review.inputs.map(({ id }) => id)).toEqual(['cash', 'active_trading', 'loans']);
        expect(result.change).toEqual({
            verified: true, previousZakatDue: 850, zakatChange: 700, notes: [],
            changed: ['$40,000 moved from Passive stocks to Active trading'],
        });
        expect(result.text).toContain('Earlier: $850.00. Now: $1,550.00. Difference: +$700.00.');
        expect(result.text).toContain('It replaces the earlier one.');
    });

    it.each([
        ['a decrease', active, passive, -700, ['$40,000 moved from Active trading to Passive stocks']],
        ['part of a holding', passive, { ...passive, stocks: 20000, active_trading: 20000 }, 350, ['$20,000 moved from Passive stocks to Active trading']],
        ['one amount', passive, { ...passive, cash: 30000 }, 125, ['Cash: $25,000 to $30,000']],
        ['a new amount', passive, { ...passive, crypto: 1000 }, 25, ['Cryptocurrency added: $1,000']],
        ['a dropped amount', passive, { ...passive, loans: undefined }, 75, ['Debts due now removed: was $3,000']],
        ['an amount set to zero', passive, { ...passive, loans: 0 }, 75, ['Debts due now: $3,000 to $0']],
        ['the nisab basis, without an effect', passive, { ...passive, nisab_standard: 'silver' }, 0, undefined],
        ['the method', passive, { ...passive, madhab: 'hanafi' }, 700, ['Method: Sheikh Joe Bradford to Hanafi']],
        // Hanafi goes by silver and Shafi'i by gold, which is part of the method and not a second change.
        ['a method with another nisab', { madhab: 'hanafi', cash: 5000 }, { madhab: 'shafii', cash: 5000 }, -125, [expect.stringMatching(/^Method: Hanafi to Shafi/)]],
    ])('explains %s', async (_, from, to, zakatChange, changed) => {
        const { change, zakatDue } = await correct(from, to);
        expect(change).toMatchObject({ verified: true, zakatChange, ...(changed && { changed }) });
        expect(zakatDue).toBe((change!.previousZakatDue as number) + zakatChange);
        expect(change!.notes).not.toContainEqual(expect.stringContaining('More than one'));
    });

    it('says when nothing changed', async () => {
        const { change, text } = await correct(passive, { ...passive, crypto: 0 });
        expect(change).toMatchObject({ zakatChange: 0, changed: [], notes: ['Nothing that affects the estimate changed.'] });
        expect(text).toContain('Difference: none.');
    });

    it('compares each of two quick corrections with the estimate it names', async () => {
        const first = await calculate(passive);
        const second = await calculate({ ...active, corrects: first.estimateRef });
        const third = await calculate({ ...active, cash: 20000, corrects: second.estimateRef });
        expect(third.change).toMatchObject({ previousZakatDue: 1550, zakatChange: -125, changed: ['Cash: $25,000 to $20,000'] });
        const skipped = await calculate({ ...active, cash: 20000, corrects: first.estimateRef });
        expect(skipped.change).toMatchObject({ previousZakatDue: 850, zakatChange: 575 });
        expect(skipped.change!.changed).toHaveLength(3);
    });

    it('does not credit one edit when the method changed too', async () => {
        const { change } = await correct(passive, { ...passive, madhab: 'hanafi', cash: 30000 });
        expect(change!.changed).toHaveLength(2);
        expect(change!.notes).toContain('More than one thing changed, so the difference does not come from any single change.');
    });

    it('reports an assumption that was replaced by an answer, without an age', async () => {
        const inputs = { madhab: 'bradford', cash: 25000, retirement_total: 100000 };
        const { change } = await correct(inputs, { ...inputs, over_59_half: true });
        expect(change!.changed).toEqual(['Age answer: under 59½ (assumed) to 59½ or older']);
    });

    it('reports a nisab choice and crossing the threshold', async () => {
        const inputs = { madhab: 'hanafi', cash: 5000 };
        const { change } = await correct(inputs, { ...inputs, nisab_standard: 'gold' });
        expect(change).toMatchObject({ zakatChange: -125, changed: ['Nisab basis: silver to gold'], notes: ['Net wealth is now below the nisab.'] });
    });
});

describe('prices between two estimates', () => {
    it('are a separate cause when they moved a total', async () => {
        const inputs = { madhab: 'hanafi', cash: 25000, gold_grams: 100 };
        const { estimateRef, zakatDue } = await calculate(inputs);
        prices = { ...PRICES, gold: 5000 };
        const { change } = await calculate({ ...inputs, cash: 30000, corrects: estimateRef });
        // The earlier total is the one the person saw, not a recalculation at today's price.
        expect(change!.previousZakatDue).toBeCloseTo(zakatDue, 2);
        expect(change!.changed).toEqual(['Cash: $25,000 to $30,000', 'Gold and silver prices were updated']);
        expect(change!.notes).toContainEqual(expect.stringContaining('does not come from any single change'));
    });

    it('are not blamed for a change of gold purity', async () => {
        const inputs = { madhab: 'hanafi', cash: 25000, gold_grams: 100 };
        const { estimateRef, zakatDue } = await calculate(inputs);
        const corrected = await calculate({ ...inputs, gold_karat: 22, corrects: estimateRef });
        expect(corrected.change).toMatchObject({ changed: ['Gold purity: 24 to 22 karat'] });
        expect(corrected.zakatDue).toBeLessThan(zakatDue);
    });

    it('are not blamed for a change of the years a repaid debt was owed', async () => {
        const inputs = { madhab: 'shafii', cash: 25000, bad_debt_recovered: 1000 };
        const { estimateRef } = await calculate(inputs);
        const { change } = await calculate({ ...inputs, bad_debt_years: 3, corrects: estimateRef });
        expect(change!.changed).toEqual(['Years the repaid debt was owed: 1 to 3']);
        expect(change!.zakatChange).toBeCloseTo(24.38 + 23.77, 1);
    });

    it('are disclosed without blame when they had no effect', async () => {
        const { estimateRef } = await calculate(passive);
        prices = { ...PRICES, gold: 5000 };
        const { change } = await calculate({ ...active, corrects: estimateRef });
        expect(change).toMatchObject({ zakatChange: 700, notes: ['Gold and silver prices were also updated. They did not affect the difference.'] });
        expect(change!.changed).toHaveLength(1);
    });
});

describe('an earlier estimate that cannot be verified', () => {
    it.each([
        ['an edited amount', (ref: string) => ref.replace('cash:25000', 'cash:26000')],
        ['an edited total', (ref: string) => ref.replace('due:850', 'due:900')],
        ['a cut-off copy', (ref: string) => ref.slice(0, -3)],
        ['another version, although it is intact', (ref: string) => {
            const body = ref.slice(0, ref.lastIndexOf(',')).replace('zf1', 'zf2');
            return `${body},${createHash('sha256').update(body).digest('hex').slice(0, 12)}`;
        }],
        ['a report link', () => 'https://zakatflow.org?data=eyJjYXNoIjoxfQ=='],
        ['nothing', () => ''],
    ])('gives the new estimate without a difference: %s', async (_, damage) => {
        const { estimateRef } = await calculate(passive);
        const { change, zakatDue, text } = await calculate({ ...active, corrects: damage(estimateRef) });
        expect(zakatDue).toBe(1550);
        expect(change).toEqual({ verified: false, changed: [], notes: ['The earlier estimate could not be verified, so no difference is shown.'] });
        expect(text).not.toMatch(/Earlier: \$|Difference/);
    });

    it('never fills in amounts from the earlier estimate', async () => {
        const { estimateRef } = await calculate(passive);
        const { zakatDue, change } = await calculate({ madhab: 'bradford', cash: 30000, corrects: estimateRef });
        expect(zakatDue).toBe(750);
        expect(change!.changed).toContain('Passive stocks removed: was $40,000');
    });

    it('is still usable after a correction that failed', async () => {
        const { estimateRef } = await calculate(passive);
        const failed = await server.call('calculate_zakat', { ...active, cash: -1, corrects: estimateRef });
        expect(failed.isError).toBe(true);
        expect((await calculate({ ...active, corrects: estimateRef })).change).toMatchObject({ zakatChange: 700 });
    });
});

it('tells every client that a what-if does not replace an estimate', async () => {
    const { tools } = await server.client.listTools();
    const { corrects } = tools.find(({ name }) => name === 'calculate_zakat')!.inputSchema.properties as Record<string, { description: string }>;
    expect(corrects.description).toMatch(/^Only when the user's real numbers or method changed\. Omit for a what-if/);
    expect((await calculate(passive)).text).toContain('for a correction but not a what-if');
});

it('leaves a first estimate without a change', async () => {
    const { change, text } = await calculate(passive);
    expect(change).toBeUndefined();
    expect(text).not.toContain('replaces');
});

describe('a guided session', () => {
    async function session() {
        const { structuredContent: { sessionId } } = await server.call('start_session', { madhab: 'bradford' });
        let expectedRevision = 0;
        return async (edit: Args) => {
            const reply = await server.call('add_asset', { sessionId, expectedRevision, ...edit });
            if (!reply.isError) expectedRevision = reply.structuredContent.revision;
            return { ...reply, text: reply.content[0].text, change: reply.structuredContent?.change };
        };
    }
    const set = (assetType: string, amount: number) => ({ operation: 'set', assetType, amount });

    it('explains corrections but not first entries or reviews', async () => {
        const edit = await session();
        expect((await edit(set('cash', 25000))).change).toBeUndefined();
        expect((await edit(set('stocks', 40000))).change).toBeUndefined();
        const corrected = await edit(set('cash', 20000));
        expect(corrected.change).toMatchObject({ previousZakatDue: 925, zakatChange: -125, changed: ['Cash: $25,000 to $20,000'] });
        expect(corrected.text).toContain('Earlier: $925.00. Now: $800.00. Difference: −$125.00.');
        expect((await edit({ operation: 'review' })).change).toBeUndefined();
        expect((await edit({ operation: 'change_method', madhab: 'hanafi' })).change)
            .toMatchObject({ previousZakatDue: 800, zakatChange: 700 });
        expect((await edit({ operation: 'remove', assetType: 'stocks' })).change).toMatchObject({ zakatChange: -1000 });
    });

    it('explains reclassified and detailed holdings', async () => {
        const edit = await session();
        for (const [type, amount] of [['cash', 25000], ['stocks', 40000], ['loans', 3000]] as const) await edit(set(type, amount));
        const moved = await edit({ operation: 'reclassify', fromType: 'stocks', assetType: 'active_trading' });
        expect(moved.change).toMatchObject({ previousZakatDue: 850, zakatChange: 700, changed: ['$40,000 moved from Passive stocks to Active trading'] });
        expect((await edit(set('crypto', 1000))).change).toBeUndefined();
        expect((await edit(set('crypto', 3000))).change).toMatchObject({ zakatChange: 50, changed: ['Cryptocurrency: $1,000 to $3,000'] });
        expect((await edit({ operation: 'remove', assetType: 'crypto' })).change).toMatchObject({ zakatChange: -75, changed: ['Cryptocurrency removed: was $3,000'] });
    });

    it('compares with the subtotal that was returned, at its own prices', async () => {
        const edit = await session();
        await edit(set('cash', 6000));
        prices = { ...PRICES, silver: 400 };
        const { change } = await edit(set('cash', 6500));
        expect(change).toMatchObject({ previousZakatDue: 150, zakatChange: -150 });
        expect(change!.changed).toContain('Gold and silver prices were updated');
    });

    it('gives no difference for a stale, failed or expired edit', async () => {
        const edit = await session();
        await edit(set('cash', 25000));
        for (const bad of [{ ...set('cash', 1), expectedRevision: 0 }, { operation: 'add', assetType: 'cash', amount: -30000 }]) {
            const reply = await edit(bad);
            expect(reply.isError).toBe(true);
            expect(reply.text).not.toMatch(/Earlier:|Difference/);
        }
        expect((await edit(set('cash', 20000))).change).toMatchObject({ previousZakatDue: 625, zakatChange: -125 });

        const now = vi.spyOn(Date, 'now').mockReturnValue(Date.now() + SESSION_TTL_MS + 1);
        const expired = await edit(set('cash', 10000));
        now.mockRestore();
        expect(expired.isError).toBe(true);
        expect(expired.text).toContain('No estimate was made');
    });
});

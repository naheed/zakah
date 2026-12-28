// AGPL-3.0-or-later
import fs from 'node:fs';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { createMcpServer } from '../app.js';
import { currencyArgs, readReportLink } from './helpers/client.js';
import { DETAIL_FIELDS } from '../session/coverage.js';
import { SESSION_TTL_MS, SessionStore } from '../session/store.js';
import { financialFields, MADHAB_IDS } from '../tools/financial_input.js';

const client = new Client({ name: 'guided-session-test', version: '1.0.0' });
type Args = Record<string, unknown>;
const call = (name: string, args: Args) => client.callTool({ name, arguments: args });

async function ok(name: string, args: Args) {
    const response = await call(name, args);
    expect(response.isError).toBeFalsy();
    const { reportLink, ...result } = response.structuredContent;
    // Every link is encrypted with its own key, so only what is in two links can be the same
    return (reportLink ? { ...result, report: readReportLink(reportLink) } : result) as Record<string, unknown>;
}

beforeAll(async () => {
    const [a, b] = InMemoryTransport.createLinkedPair();
    await createMcpServer().connect(b);
    await client.connect(a);
});
afterEach(() => {
    vi.useRealTimers();
    SessionStore.clear();
});
afterAll(async () => { await client.close(); });

async function newSession(madhab?: string, { currency }: { currency?: string } = {}) {
    const { sessionId, revision } = await ok('start_session', { madhab, currency });
    expect(revision).toBe(0);
    const edit = (params: Args) => ok('add_asset', { sessionId, ...params });
    const review = () => edit({ operation: 'review' });
    return { sessionId, edit, review };
}

describe('guided sessions', () => {
    it('distinguishes reviewed zero, skipped and unanswered, and permits re-entry', async () => {
        const { edit, review, sessionId } = await newSession();
        expect(await review()).toMatchObject({ reviewedCategories: [], skippedCategories: [], revision: 0 });
        await edit({ operation: 'set', assetType: 'cash', amount: 0, expectedRevision: 0 });
        expect(await edit({ operation: 'skip', assetType: 'silver', expectedRevision: 1 })).toMatchObject({
            reviewedCategories: ['cash'], skippedCategories: ['silver'], balances: { cash: 0, silver: 0 },
        });
        await edit({ operation: 'set', assetType: 'silver', amount: 5000, expectedRevision: 2 });
        const skip = await call('add_asset', { sessionId, operation: 'skip', assetType: 'silver', expectedRevision: 3 });
        expect(skip.isError).toBe(true);
        expect(await review()).toMatchObject({ revision: 3, skippedCategories: [], balances: { silver: 5000 } });
        expect(await edit({ operation: 'remove', assetType: 'silver', expectedRevision: 3 })).toMatchObject({
            balances: { silver: 0 }, reviewedCategories: ['cash', 'silver'], runningZakat: 0,
        });
        expect(await edit({ assetType: 'silver', amount: 30000 })).toMatchObject({ runningZakat: 750 });
    });

    it('guards retries, stale changes and concurrent adds without replaying mutations', async () => {
        const { sessionId, review } = await newSession();
        const entry = { sessionId, assetType: 'cash', amount: 20000, expectedRevision: 0, operation: 'add' };
        const both = await Promise.all([call('add_asset', entry), call('add_asset', entry)]);
        expect(both.filter(r => r.isError)).toHaveLength(1);
        const set = { ...entry, operation: 'set', expectedRevision: 1, amount: 5000 };
        await ok('add_asset', set);
        expect((await call('add_asset', set)).isError).toBe(true);
        expect((await call('add_asset', entry)).isError).toBe(true);
        expect(await review()).toMatchObject({ revision: 2, balances: { cash: 5000 } });
    });

    it.each(MADHAB_IDS)('can finish after switching to %s, with retirement and corrections preserved', async madhab => {
        const { edit } = await newSession();
        await edit({ assetType: 'cash', amount: 20000 });
        await edit({ assetType: 'silver', amount: 4000 });
        await edit({ assetType: 'stocks', amount: 50000 });
        await edit({ assetType: 'loans', amount: 3000 });
        await edit({ assetType: 'retirement', amount: 100000, over_59_half: true, first_retirement_access_year: true });
        await edit({ assetType: 'silver', amount: -1000 });
        await edit({ operation: 'change_method', expectedRevision: 6, madhab, currency: 'USD' });
        const result = await edit({ operation: 'finish', expectedRevision: 7 });
        const expected = { cash: 20000, stocks: 50000, silver_value: 3000, retirement_total: 100000,
            loans: 3000, madhab, currency: 'USD', over_59_half: true, first_retirement_access_year: true };
        expect(result.calculationInput).toMatchObject(expected);
        expect(result.methodologyId).toBe(madhab);
        const direct = await ok('calculate_zakat', expected);
        expect(result.runningZakat).toBe(direct.zakatDue);
        expect((await ok('calculate_zakat', result.calculationInput as Args)).zakatDue).toBe(direct.zakatDue);
    });

    it.each([
        { operation: 'add', assetType: 'cash', amount: 50 },
        { operation: 'set', assetType: 'cash', amount: -50, expectedRevision: 0 },
        { operation: 'remove', assetType: 'cash' },
        { operation: 'skip', assetType: 'cash', amount: 10, expectedRevision: 0 },
        { operation: 'change_method', expectedRevision: 0 },
        { operation: 'review', assetType: 'cash', amount: 99 },
        { operation: 'finish', first_retirement_access_year: true },
        { amount: 100 },
        { assetType: 'gold' },
    ])('rejects ambiguous edits without changing the balance %#', async params => {
        const { sessionId, review } = await newSession();
        expect((await call('add_asset', { sessionId, ...params })).isError).toBe(true);
        expect(await review()).toMatchObject({ revision: 0, assets: [] });
    });

    it('finishes early without silently treating skipped or unanswered categories as reviewed', async () => {
        const { edit } = await newSession('shafii');
        await edit({ operation: 'skip', assetType: 'stocks', expectedRevision: 0 });
        await edit({ operation: 'set', assetType: 'gold', expectedRevision: 1, amount: 0 });
        // Cash was never answered, so finishing asks for it instead of calculating with zero.
        const early = await edit({ operation: 'finish' });
        expect(early).not.toHaveProperty('calculationInput');
        expect(early.nextHint).toContain('Cash has not been answered');
        await edit({ operation: 'set', assetType: 'cash', expectedRevision: 2, amount: 0 });
        const finished = await edit({ operation: 'finish' });
        expect(finished.calculationInput).toEqual({ cash: 0, madhab: 'shafii', gold_value: 0 });
        expect(finished.unansweredCategories).toEqual(['silver', 'retirement', 'loans']);
        expect(finished.nextHint).toContain('Left out by choice: stocks');
        expect(finished.nextHint).toContain('Not asked: silver, retirement, loans.');
        expect(finished.reviewedCategories).toEqual(['cash', 'gold']);
        expect(finished.skippedCategories).toEqual(['stocks']);
    });

    it('retains exact cents across corrections and compacts long activity histories', async () => {
        const { edit, review } = await newSession();
        for (const amount of [0.1, 0.2, -0.3]) await edit({ assetType: 'cash', amount });
        expect(await review()).toMatchObject({ balances: { cash: 0 } });
        for (let i = 0; i < 65; i++) await edit({ assetType: 'loans', amount: 10 });
        const end = await review();
        expect(end).toMatchObject({ balances: { loans: 650 }, reviewedCategories: ['cash', 'loans'] });
        const ledger = end.assets as {type: string; amount: number}[];
        expect(ledger.length).toBeLessThan(65);
        expect(ledger.reduce((sum, row) => sum + row.amount, 0)).toBe(650);
        // Cash went back to zero, so the shortened history has no line for it.
        expect(ledger.every(row => row.amount > 0)).toBe(true);
    });

    it('adds a fraction of a cent without rounding it', async () => {
        const { edit } = await newSession();
        await edit({ assetType: 'cash', amount: 1 });
        expect(await edit({ assetType: 'cash', amount: 0.005 })).toMatchObject({ balances: { cash: 1.005 } });
    });

    it('expires at the stated time and requires an explicit restart', async () => {
        vi.useFakeTimers({ toFake: ['Date'] });
        const { edit, sessionId } = await newSession('hanafi');
        vi.advanceTimersByTime(120000);
        const update = await edit({ assetType: 'cash', amount: 10000 });
        expect(update.expiresAt).toBe(new Date(Date.now() + SESSION_TTL_MS).toISOString());
        vi.advanceTimersByTime(SESSION_TTL_MS);
        expect((await call('add_asset', { sessionId, operation: 'review' })).isError).toBe(true);
        const fresh = await newSession();
        expect(fresh.sessionId).not.toEqual(sessionId);
        expect(await fresh.review()).toMatchObject({ revision: 0, assets: [], runningZakat: 0 });
    });
});

/** A plausible amount for every field that is not one of the six basics, and the basic category it relates to. */
const DETAILS: Record<string, [amount: number, related?: string]> = {
    gold_grams: [100, 'gold'], gold_jewelry: [5000, 'gold'], silver_grams: [2500, 'silver'], silver_jewelry: [900, 'silver'],
    crypto: [12000], crypto_trading: [4000], staked_assets: [7000], staked_rewards: [300], liquidity_pool: [6000],
    bonds: [25000, 'stocks'], active_trading: [40000, 'stocks'], reits: [9000, 'stocks'], dividends: [800, 'cash'],
    roth_ira_contributions: [15000, 'retirement'], roth_ira_earnings: [5000, 'retirement'],
    pension_equity: [30000, 'retirement'], pension_shariah: [8000, 'retirement'], pension_property: [7000, 'retirement'],
    pension_mixed: [6000, 'retirement'], pension_fixed_income: [5000, 'retirement'],
    traditional_ira: [60000, 'retirement'], four_oh_one_k: [80000, 'retirement'], hsa_balance: [3000], plan_529_balance: [40000],
    revocable_trust: [50000], irrevocable_trust: [20000],
    real_estate_for_sale: [250000], land_banking: [90000], rental_income: [6000, 'cash'],
    business_cash: [11000, 'cash'], business_service_receivables: [2600], business_inventory: [22000], illiquid_assets: [4000], livestock: [3500],
    good_debt_owed: [2000], bad_debt_recovered: [1500, 'cash'],
    unpaid_bills: [700, 'loans'], monthly_mortgage: [1800, 'loans'], student_loans: [400, 'loans'],
    property_tax: [2500, 'loans'], living_expenses: [3000],
};
const ALTERNATIVES = ['gold_grams', 'silver_grams', 'roth_ira_contributions', 'roth_ira_earnings', 'traditional_ira', 'four_oh_one_k',
    'pension_equity', 'pension_shariah', 'pension_property', 'pension_mixed', 'pension_fixed_income'];
const BASIC_FIELDS: Record<string, string> = { gold: 'gold_value', silver: 'silver_value', retirement: 'retirement_total' };

describe('the next step in a guided session', () => {
    const NOTHING_MORE = expect.stringMatching(/^The user can edit a balance or finish\. Nothing else is required\./);
    const hint = (result: Args) => result.nextHint as string;
    async function entered(entries: [string, number][], madhab = 'bradford') {
        const session = await newSession(madhab);
        const hints: string[] = [];
        for (const [assetType, amount] of entries) hints.push(hint(await session.edit({ assetType, amount })));
        return { ...session, hints, revision: entries.length };
    }

    it.each([
        ['cash only', [['cash', 25000]]],
        ['investor', [['cash', 25000], ['stocks', 40000], ['loans', 3000]]],
        ['retirement', [['cash', 5000], ['four_oh_one_k', 80000]]],
        ['jewelry', [['cash', 5000], ['gold_jewelry', 7000]]],
        ['business', [['cash', 5000], ['business_inventory', 22000]]],
    ] as [string, [string, number][]][])('offers a %s user one optional question, once, and never works through the list', async (_, entries) => {
        const { hints, edit, review } = await entered(entries);
        expect(hints[0]).toMatch(/finish now.*such as gold, silver, investments, retirement accounts, debts due now\?/);
        for (const text of [...hints.slice(1), hint(await review())]) {
            expect(text).toEqual(NOTHING_MORE);
            expect(text).not.toMatch(/gold|silver|investments|retirement|debts/);
        }
        const { calculationInput } = await edit({ operation: 'finish' });
        expect(calculationInput).toMatchObject(Object.fromEntries(entries));
    });

    it('asks for cash first, whatever else was entered', async () => {
        const { hints } = await entered([['crypto', 5000]]);
        expect(hints[0]).toContain('Cash has not been answered');
        expect(hints[0]).not.toContain('anything else');
    });

    it('settles an unclear amount before anything optional', async () => {
        const { hints } = await entered([['cash', 5000], ['stocks', 40000], ['active_trading', 40000]]);
        expect(hints.at(-1)).toContain('Only the user knows whether active_trading');
        expect(hints.at(-1)).not.toContain('anything else');
    });

    it('names only categories that are still unanswered', async () => {
        const { edit } = await entered([['four_oh_one_k', 5000], ['stocks', 100]]);
        await edit({ operation: 'skip', assetType: 'gold', expectedRevision: 2 });
        expect(hint(await edit({ assetType: 'cash', amount: 5000 }))).toContain('such as silver, debts due now?');
    });

    it('confirms each revision once, and stops offering more after a finish', async () => {
        const { edit, review } = await entered([['cash', 5000]]);
        const before = await review();
        const first = await edit({ operation: 'finish' });
        expect(hint(first)).toContain('Confirm these balances once');
        expect(first).toMatchObject({ revision: 1, expiresAt: before.expiresAt });
        expect(hint(await edit({ operation: 'finish' }))).toMatch(/already shown.*Next step: calculate_zakat/);
        const changed = await edit({ assetType: 'cash', amount: 100 });
        expect(hint(changed)).toEqual(NOTHING_MORE);
        expect(hint(await edit({ operation: 'finish' }))).toContain('Confirm these balances once');
    });

    it('keeps every holding and asks nothing new after a method change', async () => {
        const { edit, hints } = await entered([['cash', 5000], ['stocks', 9000], ['crypto', 700]]);
        const changed = await edit({ operation: 'change_method', madhab: 'hanafi', expectedRevision: 3 });
        expect(hint(changed)).toBe(hints.at(-1));
        expect((await edit({ operation: 'finish' })).calculationInput).toEqual({ madhab: 'hanafi', cash: 5000, stocks: 9000, crypto: 700 });
    });

    it('starts again with nothing carried over', async () => {
        const first = await entered([['cash', 5000]]);
        await first.edit({ operation: 'finish' });
        const second = await entered([['cash', 100]]);
        expect(second.hints[0]).toContain('anything else to include');
    });
});

describe('detailed amounts in a guided session', () => {
    const confirmed = { cash: 25000, loans: 3000 };
    async function started(madhab = 'bradford', currency: { currency?: string } = {}) {
        const session = await newSession(madhab, currency);
        await session.edit({ assetType: 'cash', amount: 25000 });
        await session.edit({ assetType: 'loans', amount: 3000 });
        return session;
    }
    const refused = async (args: Args) => {
        const result = await call('add_asset', args);
        expect(result.isError).toBe(true);
        return (result.content as { text: string }[])[0].text;
    };

    it('accounts for every calculate_zakat amount, as a basic category or a detail', () => {
        const basic = ['cash', 'gold_value', 'silver_value', 'stocks', 'retirement_total', 'loans'];
        const answers = ['currency', 'over_59_half', 'first_retirement_access_year', 'gold_karat', 'bad_debt_years', 'plan_529_growth'];
        expect([...basic, ...answers, ...DETAIL_FIELDS].sort()).toEqual(Object.keys(financialFields).sort());
        expect(Object.keys(DETAILS).sort()).toEqual([...DETAIL_FIELDS].sort());
    });

    it('publishes the same coverage in the docs', () => {
        const table = fs.readFileSync(new URL('../../../../docs/architecture/GUIDED_SESSIONS.md', import.meta.url), 'utf8');
        for (const field of Object.keys(financialFields)) expect(table, field).toContain(`| \`${field}\` |`);
    });

    describe.each(MADHAB_IDS)('under %s', madhab => {
        it.each(DETAIL_FIELDS)('counts %s exactly as a direct calculation does', async field => {
            const [amount] = DETAILS[field];
            const currency = currencyArgs(madhab, field);
            const { edit } = await newSession(madhab, currency);
            await edit({ assetType: 'cash', amount: 25000 });
            const after = await edit({ operation: 'set', assetType: field, amount, expectedRevision: 1, separateHolding: true });
            const direct = await ok('calculate_zakat', { ...currency, cash: 25000, madhab, [field]: amount });
            expect(after).toMatchObject({ balances: { cash: 25000 }, details: [{ field, value: amount }], runningZakat: direct.zakatDue });
            expect(after).not.toHaveProperty('handoff');
            const { calculationInput } = await edit({ operation: 'finish' });
            expect(calculationInput).toEqual({ ...currency, cash: 25000, madhab, [field]: amount });
            expect(await ok('calculate_zakat', calculationInput as Args)).toEqual(direct);
        });

        it('matches a direct calculation through every kind of edit to a mixed portfolio', async () => {
            const { edit, sessionId, review } = await started('hanafi');
            let revision = 2;
            const step = async (args: Args) => {
                const result = await edit({ ...args, expectedRevision: revision++ });
                expect(result.revision).toBe(revision);
                return result;
            };
            await step({ operation: 'set', assetType: 'stocks', amount: 40000 });
            await step({ operation: 'reclassify', fromType: 'stocks', assetType: 'active_trading', amount: 10000 });
            await step({ operation: 'set', assetType: 'gold_grams', amount: 100 });
            await step({ operation: 'set', assetType: 'gold_jewelry', amount: 5000 });
            await step({ operation: 'add', assetType: 'crypto', amount: 5000 });
            await step({ operation: 'add', assetType: 'crypto', amount: -1000 });
            await step({ operation: 'set', assetType: 'monthly_mortgage', amount: 1800, separateHolding: true });
            await step({ operation: 'set', assetType: 'four_oh_one_k', amount: 80000, over_59_half: true });
            await step({ operation: 'set', assetType: 'traditional_ira', amount: 20000 });
            await step({ operation: 'set', assetType: 'livestock', amount: 3500 });
            await step({ operation: 'remove', assetType: 'livestock' });
            await step({ operation: 'skip', assetType: 'silver' });
            await step({ operation: 'change_method', madhab, currency: 'USD' });
            const before = await review();
            // A stale write is refused and nothing is lost.
            await refused({ sessionId, operation: 'set', assetType: 'crypto', amount: 1, expectedRevision: revision - 1 });
            expect(await review()).toEqual(before);

            const input = { ...confirmed, madhab, currency: 'USD', stocks: 30000, active_trading: 10000, gold_grams: 100, gold_jewelry: 5000,
                crypto: 4000, monthly_mortgage: 1800, four_oh_one_k: 80000, traditional_ira: 20000, over_59_half: true };
            const finished = await edit({ operation: 'finish' });
            expect(finished).toMatchObject({ calculationInput: input, skippedCategories: ['silver'], unansweredCategories: [], provisional: true });
            const direct = await ok('calculate_zakat', input);
            expect(finished.runningZakat).toBe(direct.zakatDue);
            expect(await ok('calculate_zakat', finished.calculationInput as Args)).toEqual(direct);
        });
    });

    it('labels each detail the way the final estimate does', async () => {
        const { edit } = await started();
        await edit({ assetType: 'gold_grams', amount: 100 });
        const { details } = await edit({ assetType: 'monthly_mortgage', amount: 1800, separateHolding: true });
        expect(details).toEqual([
            { field: 'gold_grams', label: 'Gold Investment', kind: 'asset', unit: 'grams', value: 100 },
            { field: 'monthly_mortgage', label: 'Mortgage payment', kind: 'deduction', unit: 'usd_per_month', value: 1800 },
        ]);
    });

    it('keeps one gold purity, from the first entry to the final estimate', async () => {
        const { edit, sessionId } = await started('hanafi');
        const weight = { assetType: 'gold_grams', operation: 'set', amount: 100 };
        const pure = await edit({ ...weight, expectedRevision: 2 });
        const corrected = await edit({ ...weight, gold_karat: 22, expectedRevision: 3 });
        expect(corrected.change).toMatchObject({ changed: ['Gold purity: 24 to 22 karat'] });
        expect(corrected.runningZakat).toBeLessThan(pure.runningZakat as number);
        expect(corrected.details).toMatchObject([{ field: 'gold_grams', label: 'Gold Investment (22 karat)', value: 100 }]);

        // More gold of another purity, or of none stated, would be valued wrongly.
        const add = { sessionId, assetType: 'gold_grams', operation: 'add', expectedRevision: 4 };
        expect(await refused({ ...add, amount: 10, gold_karat: 18 })).toContain('22 karat');
        expect(await refused({ ...add, amount: 10 })).toContain('22 karat');
        expect(await refused({ sessionId, assetType: 'stocks', operation: 'set', amount: 5, gold_karat: 22, expectedRevision: 4 })).toContain('gold_grams');
        await edit({ ...add, amount: 10, gold_karat: 22 });
        await edit({ ...add, amount: -10, expectedRevision: 5 });

        const finished = await edit({ operation: 'finish' });
        const input = { ...confirmed, madhab: 'hanafi', gold_grams: 100, gold_karat: 22 };
        expect(finished.calculationInput).toEqual(input);
        expect((await ok('calculate_zakat', input)).zakatDue).toBe(finished.runningZakat);

        // The purity goes with the gold it described.
        await edit({ operation: 'remove', assetType: 'gold_grams', expectedRevision: 6 });
        await edit({ ...weight, expectedRevision: 7 });
        expect((await edit({ operation: 'finish' })).calculationInput).not.toHaveProperty('gold_karat');
    });

    it('asks for cash on finish instead of assuming zero', async () => {
        const { edit } = await newSession();
        await edit({ assetType: 'crypto', amount: 12000 });
        const early = await edit({ operation: 'finish' });
        expect(early).not.toHaveProperty('calculationInput');
        expect(early.nextHint).toContain('Cash has not been answered');
    });

    describe.each(Object.entries(DETAILS).filter(([field, [, related]]) => related && !ALTERNATIVES.includes(field)))(
        '%s, which may already be in a basic balance', (field, [amount, related]) => {
            const basicField = BASIC_FIELDS[related!] ?? related!;
            async function unsettled() {
                const { edit, sessionId } = await newSession('hanafi');
                await edit({ assetType: 'cash', amount: 25000 });
                await edit({ operation: 'set', assetType: related, amount: 50000, expectedRevision: 1 });
                const before = await edit({ operation: 'review' });
                const after = await edit({ operation: 'set', assetType: field, amount, expectedRevision: 2 });
                return { edit, sessionId, before, after };
            }

            it('stays out of the subtotal until the user says', async () => {
                const { edit, before, after } = await unsettled();
                expect(after).toMatchObject({ balances: before.balances, runningZakat: before.runningZakat, provisional: true, details: [],
                    handoff: { amounts: { [field]: amount }, possibleOverlaps: [{ category: related, fields: [field] }] } });
                expect(after.nextHint).toMatch(/no total that includes it has been calculated.*Only the user knows/);
                expect(await edit({ operation: 'finish' })).not.toHaveProperty('calculationInput');
            });

            it.each([
                ['separate', () => ({ assetType: field, amount }), 50000],
                ['partly the same money', () => ({ assetType: related, amount: 45000 }), 45000],
            ])('counts both once settled as %s', async (_, answer, remaining) => {
                const { edit } = await unsettled();
                const settled = await edit({ operation: 'set', ...answer(), separateHolding: true, expectedRevision: 3 });
                expect(settled).not.toHaveProperty('handoff');
                const { calculationInput } = await edit({ operation: 'finish' });
                expect(calculationInput).toMatchObject({ [basicField]: remaining, [field]: amount });
                expect((await ok('calculate_zakat', calculationInput as Args)).zakatDue).toBe(settled.runningZakat);
            });

            it('counts alone once the basic balance is zero, and asks again if a new one appears', async () => {
                const { edit } = await unsettled();
                await edit({ operation: 'set', assetType: related, amount: 50000, separateHolding: true, expectedRevision: 3 });
                const alone = await edit({ operation: 'set', assetType: related, amount: 0, expectedRevision: 4 });
                expect(alone).toMatchObject({ details: [{ field }] });
                expect(await edit({ operation: 'set', assetType: related, amount: 100, expectedRevision: 5 })).toHaveProperty('handoff');
            });
        });

    it.each(ALTERNATIVES)('rejects %s next to the basic balance it replaces, in either order', async field => {
        const [amount, related] = DETAILS[field];
        for (const [first, second] of [[related!, field], [field, related!]]) {
            const { edit, review, sessionId } = await started('bradford', currencyArgs('bradford', field));
            await edit({ operation: 'set', assetType: first, amount: 700, expectedRevision: 2 });
            const before = await review();
            const entry = { sessionId, operation: 'set', assetType: second, amount, expectedRevision: 3 };
            expect(await refused(entry)).toMatch(new RegExp(`not saved.*still has the earlier amounts.*remove ${first} and then set ${second}`));
            expect(await review()).toEqual(before);
            await edit({ operation: 'remove', assetType: first, expectedRevision: 3 });
            await edit({ ...entry, expectedRevision: 4 });
        }
    });

    it('reclassifies the Bradford stocks as active trades in one edit, in full or in part', async () => {
        const { edit } = await started();
        expect((await edit({ assetType: 'stocks', amount: 40000 })).runningZakat).toBe(850);
        const half = await edit({ operation: 'reclassify', fromType: 'stocks', assetType: 'active_trading', amount: 20000, expectedRevision: 3 });
        expect(half).toMatchObject({ runningZakat: 1200, balances: { stocks: 20000 }, details: [{ field: 'active_trading', value: 20000 }] });
        const all = await edit({ operation: 'reclassify', fromType: 'stocks', assetType: 'active_trading', expectedRevision: 4 });
        expect(all).toMatchObject({ runningZakat: 1550, balances: { stocks: 0 }, details: [{ value: 40000 }] });
        const back = await edit({ operation: 'reclassify', fromType: 'active_trading', assetType: 'stocks', expectedRevision: 5 });
        expect(back).toMatchObject({ runningZakat: 850, balances: { stocks: 40000 }, details: [] });
    });

    it('keeps the 59½ answer when a combined balance turns out to be one account', async () => {
        const { edit } = await started();
        await edit({ operation: 'set', assetType: 'retirement', amount: 80000, over_59_half: true, expectedRevision: 2 });
        await edit({ operation: 'reclassify', fromType: 'retirement', assetType: 'four_oh_one_k', expectedRevision: 3 });
        expect((await edit({ operation: 'finish' })).calculationInput).toMatchObject({ four_oh_one_k: 80000, retirement_total: 0, over_59_half: true });
    });

    it.each([
        { fromType: 'stocks', assetType: 'stocks' },
        { fromType: 'stocks', assetType: 'active_trading', amount: 40001 },
        { fromType: 'stocks', assetType: 'active_trading', amount: -5 },
        { fromType: 'gold', assetType: 'gold_jewelry' },
        { fromType: 'stocks', assetType: 'gold_grams' },
        { fromType: 'loans', assetType: 'monthly_mortgage' },
        { fromType: 'loans', assetType: 'cash' },
        { fromType: 'retirement', assetType: 'four_oh_one_k', amount: 100 },
        { fromType: 'stocks', assetType: 'dividends', separateHolding: true },
        { fromType: 'stocks' },
        { assetType: 'active_trading' },
    ])('refuses an unsafe reclassification %# without changing anything', async args => {
        const { edit, review, sessionId } = await started();
        await edit({ assetType: 'stocks', amount: 40000 });
        await edit({ assetType: 'retirement', amount: 9000 });
        const before = await review();
        await refused({ sessionId, operation: 'reclassify', expectedRevision: 4, ...args });
        expect(await review()).toEqual(before);
    });

    it('does not reclassify into a detail that may already be the same money', async () => {
        const { edit, sessionId } = await started();
        await edit({ assetType: 'stocks', amount: 40000 });
        await edit({ assetType: 'active_trading', amount: 10000 });
        expect(await refused({ sessionId, operation: 'reclassify', fromType: 'stocks', assetType: 'active_trading', amount: 10000, expectedRevision: 4 }))
            .toContain('may be the same money');
    });

    it('moves an asset while an unrelated amount is still unclear', async () => {
        const { edit } = await started();
        await edit({ assetType: 'stocks', amount: 40000 });
        await edit({ assetType: 'active_trading', amount: 10000 });
        const moved = await edit({ operation: 'reclassify', fromType: 'stocks', assetType: 'crypto', amount: 5000, expectedRevision: 4 });
        expect(moved).toMatchObject({ balances: { stocks: 35000 }, details: [{ field: 'crypto', value: 5000 }], handoff: { amounts: { active_trading: 10000 } } });
    });

    it('settles only the amount the user spoke about, and remembers the answer after a correction', async () => {
        const { edit } = await started();
        await edit({ assetType: 'stocks', amount: 40000 });
        await edit({ assetType: 'active_trading', amount: 10000 });
        await edit({ assetType: 'dividends', amount: 800 });
        const settled = await edit({ operation: 'set', assetType: 'active_trading', amount: 10000, separateHolding: true, expectedRevision: 5 });
        expect((settled.handoff as Args).amounts).toEqual({ dividends: 800 });
        const corrected = await edit({ operation: 'set', assetType: 'stocks', amount: 30000, expectedRevision: 6 });
        expect((corrected.handoff as Args).amounts).toEqual({ dividends: 800 });
    });

    it('leaves a specific nisab standard to calculate_zakat, which takes the session input unchanged', async () => {
        const { edit, sessionId } = await started('hanafi');
        await refused({ sessionId, operation: 'review', nisab_standard: 'gold' });
        await edit({ assetType: 'crypto', amount: 1000 });
        const { calculationInput } = await edit({ operation: 'finish' });
        const direct = { ...confirmed, crypto: 1000, madhab: 'hanafi', nisab_standard: 'gold' };
        expect(await ok('calculate_zakat', { ...calculationInput as Args, nisab_standard: 'gold' })).toEqual(await ok('calculate_zakat', direct));
    });

    it('accumulates, corrects and removes a detail under the same revision checks', async () => {
        const { sessionId, edit, review } = await started();
        await edit({ operation: 'add', assetType: 'crypto', amount: 5000, expectedRevision: 2 });
        const second = { sessionId, operation: 'add', assetType: 'crypto', amount: 3000, expectedRevision: 3 };
        expect(await ok('add_asset', second)).toMatchObject({ details: [{ field: 'crypto', value: 8000 }] });
        await refused(second);
        await refused({ ...second, amount: -9000, expectedRevision: 4 });
        await refused({ sessionId, operation: 'skip', assetType: 'crypto', expectedRevision: 4 });
        expect(await review()).toMatchObject({ revision: 4, details: [{ field: 'crypto', value: 8000 }] });
        expect(await edit({ operation: 'remove', assetType: 'crypto', expectedRevision: 4 })).toMatchObject({ details: [], runningZakat: 550 });
    });

    it('keeps the 59½ answer with an individual retirement account', async () => {
        const { edit, sessionId } = await started();
        const unasked = await call('add_asset', { sessionId, operation: 'set', assetType: 'four_oh_one_k', amount: 80000, expectedRevision: 2 });
        expect(JSON.stringify(unasked.content)).toContain('Are you under 59½, or not?');
        await edit({ operation: 'set', assetType: 'four_oh_one_k', amount: 80000, expectedRevision: 3, over_59_half: true });
        const result = await edit({ operation: 'finish' });
        expect(result.calculationInput).toEqual({ ...confirmed, madhab: 'bradford', four_oh_one_k: 80000, over_59_half: true });
        expect(result.unansweredCategories).not.toContain('retirement');
        await edit({ operation: 'remove', assetType: 'four_oh_one_k', expectedRevision: 4 });
        expect((await edit({ operation: 'finish' })).calculationInput).not.toHaveProperty('over_59_half');
    });

    it('forgets the 59½ answer with the last retirement account, whatever else was entered', async () => {
        const { edit } = await started();
        await edit({ assetType: 'crypto', amount: 1000 });
        await edit({ operation: 'set', assetType: 'retirement', amount: 80000, over_59_half: true, expectedRevision: 3 });
        await edit({ operation: 'remove', assetType: 'retirement', expectedRevision: 4 });
        expect((await edit({ operation: 'finish' })).calculationInput).not.toHaveProperty('over_59_half');
    });

    it.each([
        [{ over_59_half: false }, { over_59_half: false, first_retirement_access_year: false }],
        [{ over_59_half: true }, { over_59_half: true, first_retirement_access_year: undefined }],
        [{ first_retirement_access_year: true }, { over_59_half: true, first_retirement_access_year: true }],
    ])('takes the answer %o as given', async (answer, expected) => {
        const { edit } = await started();
        await edit({ operation: 'set', assetType: 'retirement', amount: 80000, expectedRevision: 2, ...answer });
        const { calculationInput, runningZakat } = await edit({ operation: 'finish' });
        const { over_59_half, first_retirement_access_year } = calculationInput as Args;
        expect({ over_59_half, first_retirement_access_year }).toEqual(expected);
        expect(runningZakat).toBe((await ok('calculate_zakat', { ...confirmed, madhab: 'bradford', retirement_total: 80000, ...answer })).zakatDue);
    });

    it('respects a declined cash balance and says that it was left out', async () => {
        const { edit } = await newSession();
        await edit({ operation: 'skip', assetType: 'cash', expectedRevision: 0 });
        await edit({ operation: 'set', assetType: 'crypto', amount: 40000, expectedRevision: 1 });
        const result = await edit({ operation: 'finish' });
        expect(result).toMatchObject({ provisional: true, skippedCategories: ['cash'], calculationInput: { cash: 0, crypto: 40000 } });
        expect(result.nextHint).toContain('Left out by choice: cash');
    });

    it('is only final once all six categories are confirmed', async () => {
        const { edit } = await started();
        expect(await edit({ operation: 'review' })).toMatchObject({ provisional: true });
        let revision = 2;
        for (const assetType of ['gold', 'silver', 'stocks', 'retirement']) {
            await edit({ operation: 'set', assetType, amount: 0, expectedRevision: revision++ });
        }
        expect(await edit({ operation: 'review' })).toMatchObject({ provisional: false, unansweredCategories: [] });
        expect((await edit({ operation: 'finish' })).nextHint).not.toMatch(/Not asked|Left out/);
    });

    it('points an expired session at the balances already confirmed in chat', async () => {
        vi.useFakeTimers({ toFake: ['Date'] });
        const { sessionId } = await started();
        vi.advanceTimersByTime(SESSION_TTL_MS);
        const expired = await call('add_asset', { sessionId, assetType: 'crypto', amount: 5000 });
        expect(expired.isError).toBe(true);
        expect(JSON.stringify(expired.content)).toMatch(/already confirmed.*calculate_zakat.*only for what is missing/);
    });

    it('still accepts the six-category calls of an older host', async () => {
        const { edit } = await newSession('hanafi');
        await edit({ assetType: 'cash', amount: 10000 });
        const legacy = await edit({ assetType: 'stocks', amount: 5000 });
        expect(legacy).toMatchObject({ runningZakat: 281.25, balances: { cash: 10000, stocks: 5000 } });
        expect(legacy).not.toHaveProperty('handoff');
        expect(legacy.details).toEqual([]);
    });

    it('works for an assistant that only reads the text of each result', async () => {
        const text = async (args: Args) => {
            const result = await call('add_asset', args);
            expect(result.isError).toBeFalsy();
            return (result.content as { text: string }[])[0].text;
        };
        const start = (await call('start_session', { madhab: 'hanafi' })).content as { text: string }[];
        const sessionId = start[0].text.split('ID: ')[1];
        const revision = (reply: string) => Number(reply.match(/revision: (\d+)/)![1]);
        let reply = await text({ sessionId, operation: 'review' });
        reply = await text({ sessionId, operation: 'set', assetType: 'cash', amount: 20000, expectedRevision: revision(reply) });
        expect(reply).toContain('Confirmed: cash $20000');
        reply = await text({ sessionId, operation: 'set', assetType: 'stocks', amount: 5000, expectedRevision: revision(reply) });
        reply = await text({ sessionId, operation: 'set', assetType: 'active_trading', amount: 5000, expectedRevision: revision(reply) });
        expect(reply).toContain('Not counted yet: {"active_trading":5000}');
        expect(reply).toContain('already part of the $5000 in stocks');
        reply = await text({ sessionId, operation: 'set', assetType: 'stocks', amount: 0, expectedRevision: revision(reply) });
        expect(reply).toContain('active_trading $5000');
        reply = await text({ sessionId, operation: 'finish' });
        const input = JSON.parse(reply.match(/calculate_zakat input: (.*)/)![1]);
        expect((await ok('calculate_zakat', input)).zakatDue).toBe(625);
    });
});

// AGPL-3.0-or-later
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { createMcpServer } from '../app.js';
import { OUTSIDE_FIELDS } from '../session/coverage.js';
import { SESSION_TTL_MS, SessionStore } from '../session/store.js';
import { financialFields, MADHAB_IDS } from '../tools/financial_input.js';

const client = new Client({ name: 'guided-session-test', version: '1.0.0' });
type Args = Record<string, unknown>;
const call = (name: string, args: Args) => client.callTool({ name, arguments: args });

async function ok(name: string, args: Args) {
    const response = await call(name, args);
    expect(response.isError).toBeFalsy();
    return response.structuredContent as Record<string, unknown>;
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

async function newSession(madhab?: string) {
    const { sessionId, revision } = await ok('start_session', { madhab });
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
        await edit({ operation: 'change_method', expectedRevision: 6, madhab });
        const result = await edit({ operation: 'finish', expectedRevision: 7 });
        const expected = { cash: 20000, stocks: 50000, silver_value: 3000, retirement_total: 100000,
            loans: 3000, madhab, over_59_half: true, first_retirement_access_year: true };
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

describe('amounts a guided session cannot represent', () => {
    const confirmed = { cash: 25000, loans: 3000 };
    async function started(madhab = 'bradford') {
        const session = await newSession(madhab);
        await session.edit({ assetType: 'cash', amount: 25000 });
        await session.edit({ assetType: 'loans', amount: 3000 });
        return session;
    }

    it('accounts for every calculate_zakat amount, inside or outside the session', () => {
        const inside = ['cash', 'gold_value', 'silver_value', 'stocks', 'retirement_total', 'loans'];
        const answers = ['over_59_half', 'first_retirement_access_year'];
        expect([...inside, ...answers, ...OUTSIDE_FIELDS].sort()).toEqual(Object.keys(financialFields).sort());
    });

    it('says what it covers before the first entry', async () => {
        const session = await ok('start_session', {});
        expect(Object.keys(session.supportedCategories as object)).toEqual(['cash', 'gold', 'silver', 'stocks', 'retirement', 'loans']);
    });

    describe.each([
        ['active_trading', 40000],
        ['crypto', 12000],
        ['gold_jewelry', 5000],
        ['silver_jewelry', 900],
        ['gold_grams', 100],
        ['silver_grams', 2500],
        ['four_oh_one_k', 80000],
        ['traditional_ira', 60000],
        ['roth_ira_contributions', 15000],
    ])('%s', (field, amount) => {
        it.each(['bradford', 'hanafi'])('mid-session under %s keeps balances and matches a direct calculation', async madhab => {
            const { edit, review } = await started(madhab);
            const before = await review();
            const after = await edit({ operation: 'add', assetType: field, amount, expectedRevision: 2 });
            expect(after).toMatchObject({
                balances: before.balances, assets: before.assets, runningZakat: before.runningZakat, provisional: true,
                handoff: { amounts: { [field]: amount }, confirmedInput: { ...confirmed, madhab }, possibleOverlaps: [] },
            });
            expect(after.calculationInput).toEqual({ ...confirmed, madhab, [field]: amount });
            expect(after.nextHint).toMatch(/no total that includes it has been calculated.*Next step: calculate_zakat/);
            expect(after.nextHint).not.toContain('Confirm these balances');
            expect((await ok('calculate_zakat', after.calculationInput as Args)).zakatDue)
                .toBe((await ok('calculate_zakat', { ...confirmed, madhab, [field]: amount })).zakatDue);
            // A later finish cannot lose it.
            expect((await edit({ operation: 'finish' })).calculationInput).toEqual(after.calculationInput);
        });

        it('as the first entry asks for cash instead of assuming zero', async () => {
            const { edit } = await newSession();
            const first = await edit({ assetType: field, amount });
            expect(first).toMatchObject({ handoff: { amounts: { [field]: amount } }, reviewedCategories: [] });
            expect(first).not.toHaveProperty('calculationInput');
            expect((first.handoff as Args).confirmedInput).toEqual({ madhab: 'bradford' });
            expect(first.nextHint).toContain('Cash has not been answered');
            const answered = await edit({ operation: 'set', assetType: 'cash', amount: 20000, expectedRevision: 1 });
            expect(answered.calculationInput).toEqual({ madhab: 'bradford', cash: 20000, [field]: amount });
        });
    });

    it.each([
        ['active_trading', 'stocks'],
        ['gold_jewelry', 'gold'],
        ['silver_grams', 'silver'],
        ['four_oh_one_k', 'retirement'],
        ['monthly_mortgage', 'loans'],
    ])('does not count %s and %s twice while they may be the same money', async (field, category) => {
        const { edit } = await newSession();
        await edit({ assetType: 'cash', amount: 25000 });
        await edit({ assetType: category, amount: 4000 });
        const unsure = await edit({ operation: 'set', assetType: field, amount: 4000, expectedRevision: 2 });
        expect(unsure).toMatchObject({ handoff: { possibleOverlaps: [{ category, fields: [field] }] } });
        expect(unsure).not.toHaveProperty('calculationInput');
        expect(await edit({ operation: 'finish' })).not.toHaveProperty('calculationInput');
        const settled = await edit({ operation: 'set', assetType: category, amount: 0, expectedRevision: 3 });
        expect(settled.calculationInput).toMatchObject({ cash: 25000, [field]: 4000 });
    });

    it('reclassifies the Bradford stocks as active trades without losing or doubling them', async () => {
        const { edit } = await started();
        expect((await edit({ assetType: 'stocks', amount: 40000 })).runningZakat).toBe(850);
        await edit({ operation: 'set', assetType: 'active_trading', amount: 40000, expectedRevision: 3 });
        const { calculationInput } = await edit({ operation: 'set', assetType: 'stocks', amount: 0, expectedRevision: 4 });
        expect((await ok('calculate_zakat', calculationInput as Args)).zakatDue).toBe(1550);
    });

    it('accumulates, corrects and removes held amounts under the same revision checks', async () => {
        const { sessionId, edit, review } = await started();
        await edit({ operation: 'add', assetType: 'crypto', amount: 5000, expectedRevision: 2 });
        const second = { sessionId, operation: 'add', assetType: 'crypto', amount: 3000, expectedRevision: 3 };
        expect(await ok('add_asset', second)).toMatchObject({ handoff: { amounts: { crypto: 8000 } } });
        expect((await call('add_asset', second)).isError).toBe(true);
        expect((await call('add_asset', { ...second, amount: -9000, expectedRevision: 4 })).isError).toBe(true);
        expect((await call('add_asset', { sessionId, operation: 'skip', assetType: 'crypto', expectedRevision: 4 })).isError).toBe(true);
        expect(await review()).toMatchObject({ revision: 4, handoff: { amounts: { crypto: 8000 } } });
        expect(await edit({ operation: 'remove', assetType: 'crypto', expectedRevision: 4 })).not.toHaveProperty('handoff');
    });

    it('keeps the 59½ answer with an individual retirement account', async () => {
        const { edit } = await started();
        const unasked = await call('add_asset', { sessionId: (await edit({ operation: 'review' })).sessionId,
            operation: 'set', assetType: 'four_oh_one_k', amount: 80000, expectedRevision: 2 });
        expect(JSON.stringify(unasked.content)).toContain('Are you under 59½, or not?');
        const result = await edit({ operation: 'set', assetType: 'four_oh_one_k', amount: 80000, expectedRevision: 3, over_59_half: true });
        expect(result.calculationInput).toEqual({ ...confirmed, madhab: 'bradford', four_oh_one_k: 80000, over_59_half: true });
        await edit({ operation: 'remove', assetType: 'four_oh_one_k', expectedRevision: 4 });
        expect((await edit({ operation: 'finish' })).calculationInput).not.toHaveProperty('over_59_half');
    });

    it('respects a declined cash balance and says that it was left out', async () => {
        const { edit } = await newSession();
        await edit({ operation: 'skip', assetType: 'cash', expectedRevision: 0 });
        const result = await edit({ operation: 'set', assetType: 'crypto', amount: 40000, expectedRevision: 1 });
        expect(result).toMatchObject({ provisional: true, skippedCategories: ['cash'], calculationInput: { cash: 0, crypto: 40000 } });
        expect((result.handoff as Args).confirmedInput).not.toHaveProperty('cash');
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
        expect(legacy).toMatchObject({ runningZakat: 375, balances: { cash: 10000, stocks: 5000 } });
        expect(legacy).not.toHaveProperty('handoff');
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
        expect(reply).toContain('Held for calculate_zakat: {"active_trading":5000}');
        expect(reply).toContain('already part of the $5000 in stocks');
        reply = await text({ sessionId, operation: 'set', assetType: 'stocks', amount: 0, expectedRevision: revision(reply) });
        const input = JSON.parse(reply.match(/calculate_zakat input: (.*)/)![1]);
        expect((await ok('calculate_zakat', input)).zakatDue).toBe(625);
    });
});

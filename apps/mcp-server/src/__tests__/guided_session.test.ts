// AGPL-3.0-or-later
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { createMcpServer } from '../app.js';
import { SESSION_TTL_MS, SessionStore } from '../session/store.js';
import { MADHAB_IDS } from '../tools/financial_input.js';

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
        const finished = await edit({ operation: 'finish' });
        expect(finished.calculationInput).toEqual({ cash: 0, madhab: 'shafii', gold_value: 0 });
        expect(finished.reviewedCategories).toEqual(['gold']);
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

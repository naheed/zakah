/* Copyright (C) 2026 ZakatFlow · AGPL-3.0-or-later */
import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { defaultFormData } from '@zakatflow/core';
import { FakeDatabase, SERVICE_KEY, createClient } from '../../../tests/edge-functions/fakes/supabase';
import { runtime } from '../../../tests/edge-functions/fakes/runtime';

const state = vi.hoisted(() => ({ browserKey: null as CryptoKey | null, user: { id: 'user-me' }, toast: vi.fn(), prices: {} as Record<string, unknown>, isDown: false }));
vi.mock('../useAuth', () => ({ useAuth: () => ({ user: state.user, loading: false }) }));
vi.mock('../use-toast', () => ({ useToast: () => ({ toast: state.toast }) }));
const unwrap = vi.hoisted(() => vi.fn());
vi.mock('@/lib/CryptoService', async importOriginal => ({ ...await importOriginal<typeof import('@/lib/CryptoService')>(), unwrapDEK: unwrap }));
vi.mock('@/lib/encryption', async importOriginal => ({
    ...await importOriginal<typeof import('@/lib/encryption')>(),
    retrieveSymmetricKey: async () => state.browserKey,
    storeSymmetricKey: async (key: CryptoKey) => { state.browserKey = key; },
}));
vi.mock('../useNisab', () => ({ useNisab: () => state.prices }));
vi.mock('idb-keyval', () => import('../../test/fakeIdb'));
vi.mock('@/integrations/supabase/runtimeClient', () => ({
    supabase: {
        from: (table: string) => {
            if (!state.isDown) return createClient('', SERVICE_KEY).from(table);
            const down: Record<string, unknown> = { then: (done: (answer: unknown) => void) => done({ data: null, error: { message: 'down' } }) };
            for (const step of ['select', 'eq', 'order', 'delete', 'maybeSingle']) down[step] = () => down;
            return down;
        },
    },
}));

import { encryptData, generateSymmetricKey } from '@/lib/encryption';
import { setPersistenceMode } from '@/lib/CryptoService';
import { unlockAccountKey } from '@/lib/accountKey';
import { moveReports } from '@/lib/savedReports';
import { encryptEarlierData } from '@/lib/savedRows';
import { importKey } from '../../../supabase/functions/_shared/savedData';
import { stored } from '../../test/fakeIdb';
import { useSavedCalculations } from '../useSavedCalculations';

const form = { ...defaultFormData, madhab: 'hanafi' as const, checkingAccounts: 50000 };
let db: FakeDatabase;

beforeEach(async () => {
    state.isDown = false;
    localStorage.clear();
    await setPersistenceMode(null);
    db = runtime.database = new FakeDatabase();
    state.prices = { data: { silver_price: 30, gold_price: 3000 }, isLoading: false };
    stored.clear();
    state.browserKey = null;
    vi.spyOn(console, 'error').mockImplementation(() => {});
});

async function open() {
    const { result } = renderHook(() => useSavedCalculations());
    await waitFor(() => expect(result.current.canSave).toBe(true));
    return result;
}

it('saves a report to the account and reads back every amount', async () => {
    const hook = await open();
    await act(async () => { await hook.current.saveCalculation('Our 2026 zakat', 'lunar', 1447, form); });
    expect((await open()).current.calculations).toEqual([expect.objectContaining({
        name: 'Our 2026 zakat', year_type: 'lunar', year_value: 1447, zakat_due: 1250, is_above_nisab: true, form_data: form,
    })]);
});

it('the server gets no name, year, amount or method that it can read', async () => {
    const hook = await open();
    await act(async () => { await hook.current.saveCalculation('Our 2026 zakat', 'lunar', 1447, form); });
    const [row] = db.rows('zakat_calculations');
    expect(row).toMatchObject({ user_id: 'user-me', name: '🔒', zakat_due: 0, year_value: 0 });
    expect(JSON.stringify(row)).not.toMatch(/Our 2026|1447|50000|1250|hanafi/);
    // Whether zakat is due says something about a person's wealth
    const empty = await open();
    await act(async () => { await empty.current.saveCalculation('Empty', 'gregorian', 2026, defaultFormData); });
    expect(db.rows('zakat_calculations')[1].is_above_nisab).toBe(row.is_above_nisab);
});

it('keeps the prices a report was calculated with, and recalculates only with the prices it is given', async () => {
    const hook = await open();
    await act(async () => { await hook.current.saveCalculation('Mine', 'gregorian', 2026, form, 'report-1', { gold: 2000, silver: 20, currency: 'USD', asOf: '2026-03-01' }); });
    const [saved] = (await open()).current.calculations;
    expect(saved.prices).toEqual({ gold: 2000, silver: 20, currency: 'USD', asOf: '2026-03-01' });

    // The Hanafi nisab is 612.36 g of silver: $393.76 at $20 an ounce, and $590.64 at today's $30
    const later = await open();
    const cash = { ...form, checkingAccounts: 500 };
    await act(async () => { await later.current.updateCalculation('report-1', cash, undefined, saved.prices); });
    expect((await open()).current.calculations[0]).toMatchObject({ name: 'Mine', zakat_due: 12.5, prices: saved.prices });
    await act(async () => { await later.current.updateCalculation('report-1', cash); });
    expect((await open()).current.calculations[0]).toMatchObject({ zakat_due: 0, prices: { gold: 3000, silver: 30 } });
});

it('does not save while the prices are still loading', async () => {
    state.prices = { data: undefined, isLoading: true };
    const { result } = renderHook(() => useSavedCalculations());
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 50)); });
    expect(result.current.loading).toBe(false);
    expect(result.current.canSave).toBe(false);
});

it('says which reports only another browser can open, and keeps the others', async () => {
    db.rows('zakat_calculations').push({ id: 'old', user_id: 'user-me', encryption_version: 3, form_data: await encryptData({}, await generateSymmetricKey()) });
    const hook = await open();
    await act(async () => { await hook.current.saveCalculation('New', 'gregorian', 2026, form); });
    const later = await open();
    expect(later.current.calculations.map(calculation => calculation.name)).toEqual(['New']);
    expect(later.current.unopened).toEqual(['old']);
});

it('saves nothing and says so when the key cannot be reached', async () => {
    state.isDown = true;
    const { result } = renderHook(() => useSavedCalculations());
    await waitFor(() => expect(result.current.hasFailed).toBe(true));
    expect(state.toast).toHaveBeenCalledWith(expect.objectContaining({ description: 'Could not load saved calculations.' }));
    expect(result.current.canSave).toBe(false);
    await act(async () => { expect(await result.current.saveCalculation('x', 'gregorian', 2026, form)).toBeNull(); });
    expect(db.rows('zakat_calculations')).toEqual([]);
});

describe('other devices', () => {
    /** A browser of the same person that has never been here */
    const otherBrowser = () => { stored.clear(); state.browserKey = null; };
    const content = { formData: form, name: 'Earlier', zakatDue: 1250, isAboveNisab: true, yearType: 'gregorian', yearValue: 2025 };
    const names = (hook: Awaited<ReturnType<typeof open>>) => hook.current.calculations.map(report => report.name);
    /** As the website saved reports before 28 December 2026 */
    const saveEarlier = async (row: Record<string, unknown> = {}) => {
        state.browserKey = await generateSymmetricKey();
        db.rows('zakat_calculations').push({
            id: 'earlier', user_id: 'user-me', name: '🔒', year_type: 'gregorian', year_value: 0, zakat_due: 0, is_above_nisab: false,
            encryption_version: 3, form_data: await encryptData(content, state.browserKey), created_at: '2025-03-01T00:00:00Z', updated_at: '2025-03-02T00:00:00Z', ...row,
        });
    };

    it('open a report that was saved here', async () => {
        const hook = await open();
        await act(async () => { await hook.current.saveCalculation('Mine', 'gregorian', 2026, form); });
        otherBrowser();
        expect((await open()).current.calculations).toEqual([expect.objectContaining({ name: 'Mine', zakat_due: 1250, form_data: form })]);
    });

    it('open an earlier report after the browser that saved it moved it, with its own date', async () => {
        await saveEarlier();
        const before = structuredClone(db.rows('zakat_calculations')[0]);
        await moveReports('user-me');
        const [row] = db.rows('zakat_calculations');
        expect(row).toMatchObject({ encryption_version: 4, name: '🔒' });
        expect(row.form_data).not.toBe(before.form_data);
        row.updated_at = new Date().toISOString(); // The database does this
        otherBrowser();
        const hook = await open();
        expect(hook.current.calculations).toEqual([expect.objectContaining({ name: 'Earlier', year_value: 2025, zakat_due: 1250, updated_at: '2025-03-02T00:00:00Z' })]);
        expect(hook.current.unopened).toEqual([]);

        // A change that the person makes gets a new date
        await act(async () => { await hook.current.updateCalculation('earlier', { ...form, checkingAccounts: 60000 }); });
        expect((await open()).current.calculations[0].updated_at).toBe(row.updated_at);
    });

    it.each([
        ['everything but the year is encrypted', 2, { year_value: 2025 }],
        ['only the answers are encrypted', 1, { name: 'Earlier', year_value: 2025, zakat_due: 1250, is_above_nisab: true }],
        ['nothing is encrypted', 0, { name: 'Earlier', year_value: 2025, zakat_due: 1250, is_above_nisab: true, form_data: form }],
    ])('open a report from when %s, and the server can no longer read any of it', async (_when, encryption_version, columns) => {
        await saveEarlier({ encryption_version, ...columns });
        if (encryption_version === 1) db.rows('zakat_calculations')[0].form_data = await encryptData(form, state.browserKey!);
        await moveReports('user-me');
        expect(JSON.stringify(db.rows('zakat_calculations'))).not.toMatch(/Earlier|"year_value":2025|1250|50000|hanafi/);
        otherBrowser();
        expect((await open()).current.calculations).toEqual([expect.objectContaining({ name: 'Earlier', year_value: 2025, zakat_due: 1250, is_above_nisab: true, form_data: form })]);
    });

    it('do not touch a report that they cannot open', async () => {
        await saveEarlier();
        const before = structuredClone(db.rows('zakat_calculations'));
        otherBrowser();
        await moveReports('user-me');
        expect(db.rows('zakat_calculations')).toEqual(before);
        expect((await open()).current.unopened).toEqual(['earlier']);
    });

    it('get no reports from someone who keeps their data on this device', async () => {
        await saveEarlier();
        await setPersistenceMode('local');
        const before = structuredClone(db.rows('zakat_calculations'));
        await moveReports('user-me');
        expect(db.rows('zakat_calculations')).toEqual(before);
        expect(db.rows('user_profiles')).toEqual([]);
    });

    it('list a report that was moved while the page was opening', async () => {
        await saveEarlier();
        const { result } = renderHook(() => useSavedCalculations());
        await moveReports('user-me');
        await waitFor(() => expect(result.current.canSave).toBe(true));
        expect(result.current.calculations.map(report => report.name)).toEqual(['Earlier']);
    });

    it('save a report before the recovery phrase is entered, and give it the account\'s key afterwards', async () => {
        const first = await open();
        await act(async () => { await first.current.saveCalculation('First', 'gregorian', 2026, form); });
        await encryptEarlierData('user-me'); // Has nothing to do yet
        // The account's key is now locked with a phrase
        const [profile] = db.rows('user_profiles');
        const key = profile.managed_key;
        Object.assign(profile, { managed_key: null, encrypted_master_key: 'locked', persistence_mode: 'sovereign' });
        otherBrowser();

        const locked = await open();
        expect(names(locked)).toEqual([]);
        expect(locked.current.unopened).toEqual([]); // It opens with the phrase, not in another browser
        await act(async () => { await locked.current.saveCalculation('Second', 'gregorian', 2026, form); });
        expect(names(await open())).toEqual(['Second']);

        unwrap.mockResolvedValueOnce(await importKey(key as string));
        await unlockAccountKey('user-me', 'their phrase');
        await encryptEarlierData('user-me');
        state.browserKey = null;
        expect(names(await open()).sort()).toEqual(['First', 'Second']);
    });

    it('can copy the link of a report that was shared here before', async () => {
        await saveEarlier();
        db.rows('zakat_calculation_shares').push({ id: 'share', owner_id: 'user-me', calculation_id: 'earlier', encrypted_symmetric_key: await encryptData('the-key', state.browserKey!) });
        await moveReports('user-me');
        otherBrowser();
        const { listShares } = await import('@/lib/reportShares');
        const { loadReportKeys, openText } = await import('@/lib/savedReports');
        const keys = await loadReportKeys('user-me');
        const [share] = await listShares('user-me', 'earlier', { encrypt: async () => null, decrypt: text => openText(text, keys) });
        expect(share.link).toContain('#the-key');
        const moved = db.rows('zakat_calculation_shares')[0].encrypted_symmetric_key;
        await moveReports('user-me');
        expect(db.rows('zakat_calculation_shares')[0].encrypted_symmetric_key).toBe(moved);
    });
});

describe('a person who chose "On this device only"', () => {
    it('keeps a report out of the account, and opens it again', async () => {
        await setPersistenceMode('local');
        const hook = await open();
        await act(async () => { await hook.current.saveCalculation('Mine', 'gregorian', 2026, form); });
        expect(db.rows('zakat_calculations')).toEqual([]);
        // The key outlives the tab
        expect(localStorage.getItem('zakat-guest-history')).toContain('vault:');
        expect((await open()).current.calculations).toEqual([expect.objectContaining({ name: 'Mine', zakat_due: 1250 })]);
    });

    it('opens and saves reports here when the account cannot be reached', async () => {
        await setPersistenceMode('local');
        const hook = await open();
        await act(async () => { await hook.current.saveCalculation('Mine', 'gregorian', 2026, form); });
        state.isDown = true;
        const offline = await open();
        expect(offline.current.calculations.map(report => report.name)).toEqual(['Mine']);
        await act(async () => { await offline.current.saveCalculation('Second', 'gregorian', 2026, form); });
        expect(offline.current.calculations.map(report => report.name)).toEqual(['Second', 'Mine']);
        const second = offline.current.calculations[0].id;
        await act(async () => { await offline.current.deleteCalculation(second); });
        expect(offline.current.calculations.map(report => report.name)).toEqual(['Mine']);
    });

    it('still lists reports from the account, changes them only here, and deletes both copies', async () => {
        const before = await open();
        await act(async () => { await before.current.saveCalculation('Older', 'gregorian', 2025, form, 'older'); });
        const stored = structuredClone(db.rows('zakat_calculations'));
        await setPersistenceMode('local');
        const hook = await open();
        expect(hook.current.calculations.map(report => report.name)).toEqual(['Older']);

        await act(async () => { await hook.current.updateCalculation('older', { ...form, checkingAccounts: 60000 }); });
        expect(db.rows('zakat_calculations')).toEqual(stored);
        expect((await open()).current.calculations).toEqual([expect.objectContaining({ name: 'Older', zakat_due: 1500 })]);

        await act(async () => { expect(await hook.current.deleteCalculation('older')).toBe(true); });
        expect(db.rows('zakat_calculations')).toEqual([]);
        expect((await open()).current.calculations).toEqual([]);
    });
});

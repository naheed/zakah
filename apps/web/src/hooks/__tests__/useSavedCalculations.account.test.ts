/* Copyright (C) 2026 ZakatFlow · AGPL-3.0-or-later */
import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import { defaultFormData } from '@zakatflow/core';
import { FakeDatabase, SERVICE_KEY, createClient } from '../../../tests/edge-functions/fakes/supabase';
import { runtime } from '../../../tests/edge-functions/fakes/runtime';

const state = vi.hoisted(() => ({ keys: {} as Record<string, unknown>, user: { id: 'user-me' }, toast: vi.fn() }));
vi.mock('../useAuth', () => ({ useAuth: () => ({ user: state.user, loading: false }) }));
vi.mock('../use-toast', () => ({ useToast: () => ({ toast: state.toast }) }));
vi.mock('../useEncryptionKeys', () => ({ useEncryptionKeys: () => state.keys }));
vi.mock('../useNisab', () => ({ useNisab: () => ({ data: { silver_price: 30, gold_price: 3000 } }) }));
vi.mock('@/integrations/supabase/runtimeClient', () => ({
    supabase: { from: (table: string) => createClient('', SERVICE_KEY).from(table) },
}));

import { decryptData, encryptData, generateSymmetricKey } from '@/lib/encryption';
import { useSavedCalculations } from '../useSavedCalculations';

const form = { ...defaultFormData, madhab: 'hanafi' as const, checkingAccounts: 50000 };
let db: FakeDatabase;

beforeEach(async () => {
    db = runtime.database = new FakeDatabase();
    const key = await generateSymmetricKey();
    state.keys = { isReady: true, encrypt: (data: unknown) => encryptData(data, key), decrypt: (text: string) => decryptData(text, key) };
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

it('leaves out a report that this device has no key for, and keeps the others', async () => {
    db.rows('zakat_calculations').push({ id: 'old', user_id: 'user-me', encryption_version: 3, form_data: await encryptData({}, await generateSymmetricKey()) });
    const hook = await open();
    await act(async () => { await hook.current.saveCalculation('New', 'gregorian', 2026, form); });
    expect((await open()).current.calculations.map(calculation => calculation.name)).toEqual(['New']);
});

it('saves nothing until the key is ready', async () => {
    state.keys = { ...state.keys, isReady: false };
    const { result } = renderHook(() => useSavedCalculations());
    await act(async () => { expect(await result.current.saveCalculation('x', 'gregorian', 2026, form)).toBeNull(); });
    expect(db.rows('zakat_calculations')).toEqual([]);
});

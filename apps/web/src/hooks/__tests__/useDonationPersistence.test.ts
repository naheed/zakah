/* Copyright (C) 2026 ZakatFlow · AGPL-3.0-or-later */
import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FakeDatabase, SERVICE_KEY, createClient } from '../../../tests/edge-functions/fakes/supabase';
import { runtime } from '../../../tests/edge-functions/fakes/runtime';

const state = vi.hoisted(() => ({
    user: null as { id: string } | null,
    vault: { status: 'needs_setup', persistenceMode: null as string | null },
}));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: state.user }) }));
vi.mock('@/hooks/usePrivacyVault', () => ({ usePrivacyVault: () => state.vault }));
vi.mock('@/integrations/supabase/runtimeClient', () => ({
    supabase: { from: (table: string) => createClient('', SERVICE_KEY).from(table) },
}));

import { useDonationPersistence } from '../useDonationPersistence';

const ME = { id: 'user-me' };
const donation = {
    amount: 300, recipient_name: 'Relief Fund', recipient_category: 'AL_FUQARAA' as const,
    donation_date: '2026-02-01', notes: 'for winter', extracted_via_ai: false,
};

let db: FakeDatabase;
beforeEach(() => {
    vi.useFakeTimers({ now: new Date('2026-03-15T12:00:00Z'), toFake: ['Date'] });
    localStorage.clear();
    sessionStorage.clear();
    db = runtime.database = new FakeDatabase();
    state.user = null;
    state.vault = { status: 'needs_setup', persistenceMode: null };
    vi.spyOn(console, 'log').mockImplementation(() => {});
    vi.spyOn(console, 'debug').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
});

async function open() {
    const view = renderHook(() => useDonationPersistence());
    await waitFor(() => expect(view.result.current.loading).toBe(false));
    return view;
}

/** Sets a year that started on 2026-01-01 with $1,000 due, then records one $300 donation. */
async function track({ result }: Awaited<ReturnType<typeof open>>) {
    await act(() => result.current.setHawlSettings('2026-01-01', 'gregorian'));
    await act(() => result.current.setCalculatedAmount(1000));
    await act(async () => { await result.current.addDonation(donation); });
}
const cloudRows = () => Object.values(db.tables).flat().length;

describe('tracking donations as a guest', () => {
    it('shows what is paid and what remains', async () => {
        const view = await open();
        await track(view);
        expect(view.result.current.summary).toMatchObject({ totalDonated: 300, remaining: 700, percentComplete: 30, daysRemaining: 292 });
    });

    it('keeps it after a reload, unreadable in storage, and sends nothing to the server', async () => {
        await track(await open());
        expect(localStorage.getItem('zakat-donations')).toMatch(/^v2:/);
        expect(localStorage.getItem('zakat-donations')).not.toContain('Relief');
        expect(cloudRows()).toBe(0);
        expect((await open()).result.current.summary).toMatchObject({ totalDonated: 300, remaining: 700 });
    });

    it('never shows less than nothing left to pay', async () => {
        const view = await open();
        await track(view);
        await act(async () => { await view.result.current.addDonation({ ...donation, amount: 900 }); });
        expect(view.result.current.summary).toMatchObject({ totalDonated: 1200, remaining: 0, percentComplete: 120 });
    });

    it('leaves out donations made before the year began', async () => {
        const view = await open();
        await track(view);
        await act(async () => { await view.result.current.addDonation({ ...donation, donation_date: '2025-12-31' }); });
        expect(view.result.current.summary).toMatchObject({ totalDonated: 300 });
    });

    it('changes and deletes a donation', async () => {
        const view = await open();
        await track(view);
        const { id } = view.result.current.donations[0];
        await act(() => view.result.current.updateDonation(id, { amount: 450 }));
        expect(view.result.current.summary).toMatchObject({ totalDonated: 450, remaining: 550 });
        await act(() => view.result.current.deleteDonation(id));
        expect(view.result.current.summary).toMatchObject({ totalDonated: 0, remaining: 1000 });
    });

    it('starts the next year where the last one ended, with nothing due yet', async () => {
        const view = await open();
        await track(view);
        await act(() => view.result.current.startNewYear());
        expect(view.result.current.currentZakatYear).toMatchObject({ hawl_start: '2027-01-01', hawl_end: '2028-01-01', calculated_amount: 0 });
        expect(view.result.current.summary).toMatchObject({ totalDonated: 0, remaining: 0 });
    });
});

describe('tracking donations while signed in', () => {
    beforeEach(() => {
        state.user = ME;
        state.vault = { status: 'unlocked', persistenceMode: 'managed' };
    });

    it('saves to the account and finds it again', async () => {
        await track(await open());
        expect(localStorage.getItem('zakat-donations')).toBeNull();
        for (const table of ['donations', 'zakat_years', 'hawl_settings']) {
            expect(db.rows(table)).toEqual([expect.objectContaining({ user_id: ME.id })]);
        }
        expect((await open()).result.current.summary).toMatchObject({ totalDonated: 300, remaining: 700 });
    });

    it('does not load another person\'s donations', async () => {
        db.rows('donations').push({ id: 'x', user_id: 'user-other', ...donation });
        expect((await open()).result.current.donations).toEqual([]);
    });

    it('moves a guest\'s donations into the account, still counted towards their year', async () => {
        state.user = null;
        state.vault = { status: 'needs_setup', persistenceMode: null };
        await track(await open());

        state.user = ME;
        state.vault = { status: 'unlocked', persistenceMode: 'managed' };
        const { result } = await open();
        expect(db.rows('donations')).toEqual([expect.objectContaining({ user_id: ME.id, amount: 300 })]);
        expect(localStorage.getItem('zakat-donations')).toBeNull();
        expect(result.current.summary).toMatchObject({ totalDonated: 300, remaining: 700 });
    });
});

describe('when moving to the account fails', () => {
    it('keeps the local copy and tries again next time', async () => {
        await track(await open());
        state.user = ME;
        state.vault = { status: 'unlocked', persistenceMode: 'managed' };
        db.failing.add('insert donations');
        await open();
        expect(localStorage.getItem('zakat-donations')).not.toBeNull();

        db.failing.clear();
        expect((await open()).result.current.summary).toMatchObject({ totalDonated: 300, remaining: 700 });
        expect(db.rows('zakat_years')).toHaveLength(1);
    });
});

describe('a signed-in person who chose "This Device Only"', () => {
    it('keeps donations off the server, also before their choice has loaded', async () => {
        state.vault = { status: 'needs_setup', persistenceMode: 'local' };
        await track(await open());

        state.user = ME;
        state.vault = { status: 'loading', persistenceMode: null };
        const { result, rerender } = renderHook(() => useDonationPersistence());
        await act(() => new Promise(resolve => setTimeout(resolve, 20)));
        expect(cloudRows()).toBe(0);

        state.vault = { status: 'unlocked', persistenceMode: 'local' };
        rerender();
        await waitFor(() => expect(result.current.summary).toMatchObject({ totalDonated: 300 }));
        await act(async () => { await result.current.addDonation({ ...donation, amount: 50 }); });
        expect(result.current.summary).toMatchObject({ totalDonated: 350 });
        expect(cloudRows()).toBe(0);
        expect((await open()).result.current.summary).toMatchObject({ totalDonated: 350 });
    });
});

/* Copyright (C) 2026 ZakatFlow · AGPL-3.0-or-later */
import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FakeDatabase, SERVICE_KEY, createClient } from '../../../tests/edge-functions/fakes/supabase';
import { runtime } from '../../../tests/edge-functions/fakes/runtime';
import { SAVED } from '../../../tests/edge-functions/savedRows';
import { stored } from '../../test/fakeIdb';

const state = vi.hoisted(() => ({
    user: null as { id: string } | null,
    currency: 'USD',
    vault: { status: 'needs_setup', persistenceMode: null as string | null },
}));
const toastError = vi.hoisted(() => vi.fn());
vi.mock('sonner', () => ({ toast: { error: toastError } }));
vi.mock('idb-keyval', () => import('../../test/fakeIdb'));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: state.user }) }));
vi.mock('@/hooks/usePrivacyVault', () => ({ usePrivacyVault: () => state.vault }));
vi.mock('@/integrations/supabase/runtimeClient', () => ({
    supabase: { from: (table: string) => createClient('', SERVICE_KEY).from(table) },
}));

vi.mock('@/hooks/useCurrency', () => ({ useCurrency: () => state.currency }));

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
    stored.clear();
    toastError.mockClear();
    sessionStorage.clear();
    db = runtime.database = new FakeDatabase();
    state.user = null;
    state.currency = 'USD';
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
/** Values of the year and the donation above. The rows also hold today's date, as the time of saving. */
const READABLE = /Relief|winter|FUQARAA|2026-02-01|2026-01-01|2027-01-01|"calculated_amount":1000|:300/;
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

    it.each([['gregorian', '2025-03-15'], ['hijri', '2025-03-26']] as const)('starts with one year that ends today, because the Zakat is due now (%s)', async (calendar, start) => {
        const view = await open();
        await act(() => view.result.current.setCalculatedAmount(1000, calendar));
        const expected = {
            currentZakatYear: { hawl_start: start, hawl_end: '2026-03-15', calculated_amount: 1000 },
            hawlSettings: { hawl_start_date: start, calendar_type: calendar },
            summary: { remaining: 1000 },
        };
        expect(view.result.current).toMatchObject(expected);
        expect((await open()).result.current).toMatchObject(expected);
        // What is given after the due date still counts
        await act(async () => { await view.result.current.addDonation({ ...donation, donation_date: '2026-04-20' }); });
        expect(view.result.current.summary).toMatchObject({ totalDonated: 300, remaining: 700 });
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

    it('counts every donation when there are more than the server returns at once', async () => {
        await track(await open());
        db.maxRows = 1000;
        const [first] = db.rows('donations');
        db.tables.donations = Array.from({ length: 1203 }, (_, i) => ({ ...first, id: `10000000-0000-0000-0000-${String(i).padStart(12, '0')}` }));
        expect((await open()).result.current.summary).toMatchObject({ totalDonated: 1203 * 300 });
    });

    it('saves to the account and finds it again', async () => {
        await track(await open());
        expect(localStorage.getItem('zakat-donations')).toBeNull();
        for (const table of ['donations', 'zakat_years', 'hawl_settings']) {
            expect(db.rows(table)).toEqual([expect.objectContaining({ user_id: ME.id })]);
        }
        expect((await open()).result.current.summary).toMatchObject({ totalDonated: 300, remaining: 700 });
    });

    it('saves only one year and one date for the first amount', async () => {
        const view = await open();
        await act(() => view.result.current.setCalculatedAmount(1000));
        expect(db.rows('zakat_years')).toHaveLength(1);
        expect(db.rows('hawl_settings')).toHaveLength(1);
        expect((await open()).result.current.currentZakatYear).toMatchObject({ hawl_start: '2025-03-15', hawl_end: '2026-03-15' });
    });

    it('stores nothing that can be read', async () => {
        await track(await open());
        expect(cloudRows()).toBe(4); // With the profile that holds the key
        expect(JSON.stringify(db.tables)).not.toMatch(READABLE);
    });

    it('changes one value of a donation and keeps the others', async () => {
        await track(await open());
        const view = await open();
        await act(() => view.result.current.updateDonation(view.result.current.donations[0].id, { amount: 450 }));
        expect((await open()).result.current.donations).toEqual([expect.objectContaining({ ...donation, amount: 450 })]);
        expect(JSON.stringify(db.tables)).not.toMatch(/Relief|:450\b/);
        expect(toastError).not.toHaveBeenCalled();
    });

    it('deletes a donation from the account', async () => {
        const view = await open();
        await track(view);
        await act(() => view.result.current.deleteDonation(view.result.current.donations[0].id));
        expect(db.rows('donations')).toEqual([]);
    });

    it('starts the next year and keeps the last one', async () => {
        const view = await open();
        await track(view);
        await act(() => view.result.current.startNewYear());
        expect(db.rows('zakat_years').map(year => year.is_current).sort()).toEqual([false, true]);
        expect((await open()).result.current).toMatchObject({
            currentZakatYear: { hawl_start: '2027-01-01', hawl_end: '2028-01-01', calculated_amount: 0 }, hawlSettings: { hawl_start_date: '2027-01-01' },
        });
    });

    it('shows donations from before encryption, newest first with the new ones', async () => {
        db.tables = structuredClone(SAVED);
        const view = await open();
        expect(view.result.current.summary).toMatchObject({ totalDonated: 312.75, remaining: expect.closeTo(948.58) });
        await act(async () => { await view.result.current.addDonation({ ...donation, donation_date: '2026-03-01' }); });
        expect((await open()).result.current.donations.map(({ amount }) => amount)).toEqual([300, 312.75]);
    });

    it.each(['upsert zakat_years', 'select user_profiles'])('says that a change was not saved (%s fails)', async (step) => {
        const view = await open();
        db.failing.add(step);
        await act(() => view.result.current.setHawlSettings('2026-01-01', 'gregorian'));
        expect(toastError).toHaveBeenCalledWith(expect.stringContaining('not saved'));
        expect(JSON.stringify(db.tables)).not.toMatch(READABLE);
    });

    it('moves nothing to the account while it cannot be loaded, so that no second year is made', async () => {
        state.user = null;
        state.vault = { status: 'needs_setup', persistenceMode: null };
        await track(await open());
        state.user = ME;
        state.vault = { status: 'unlocked', persistenceMode: 'managed' };
        db.failing.add('select zakat_years');
        await open();
        expect(cloudRows()).toBe(0);
        expect(localStorage.getItem('zakat-donations')).not.toBeNull();

        db.failing.clear();
        state.vault = { status: 'unavailable', persistenceMode: null };
        await open();
        expect(cloudRows()).toBe(0);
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
        expect(db.rows('donations')).toEqual([expect.objectContaining({ user_id: ME.id, amount: 0 })]);
        expect(JSON.stringify(db.tables)).not.toMatch(READABLE);
        expect(localStorage.getItem('zakat-donations')).toBeNull();
        expect(result.current.summary).toMatchObject({ totalDonated: 300, remaining: 700 });
    });
});

describe('a guest who signs in and has not chosen yet', () => {
    it('keeps their donations here until they choose their account', async () => {
        await track(await open());
        state.user = ME;
        await open();
        expect(cloudRows()).toBe(0);
        expect(localStorage.getItem('zakat-donations')).not.toBeNull();

        state.vault = { status: 'unlocked', persistenceMode: 'managed' };
        expect((await open()).result.current.summary).toMatchObject({ totalDonated: 300, remaining: 700 });
        expect(db.rows('donations')).toHaveLength(1);
    });
});

describe('the currency of amounts', () => {
    const signIn = () => {
        state.user = ME;
        state.vault = { status: 'unlocked', persistenceMode: 'managed' };
    };
    const pounds = { ...donation, amount: 200, currency: 'GBP' };

    it.each(['a guest', 'an account'])('stays with the year and each donation after the person changes country (%s)', async (who) => {
        if (who === 'an account') signIn();
        const view = await open();
        await act(() => view.result.current.setCalculatedAmount(1000));
        await act(async () => { await view.result.current.addDonation({ ...donation, currency: 'USD' }); });
        state.currency = 'GBP';
        const { result } = await open();
        expect(result.current.summary).toMatchObject({ currency: 'USD', totalDonated: 300, remaining: 700 });
        expect(result.current.summary!.donations).toMatchObject([{ amount: 300, currency: 'USD' }]);

        // A new amount in pounds leaves the dollars out
        await act(() => result.current.setCalculatedAmount(1000));
        await act(async () => { await result.current.addDonation(pounds); });
        await act(() => result.current.setHawlSettings('2026-01-01', 'gregorian'));
        const { summary, donations } = (await open()).result.current;
        expect(summary).toMatchObject({ currency: 'GBP', totalDonated: 200, remaining: 800, percentComplete: 20 });
        expect(summary!.donations).toHaveLength(2);

        const dollars = donations.find(({ currency }) => currency === 'USD')!;
        const again = await open();
        await act(() => again.result.current.updateDonation(dollars.id, { amount: 230, currency: 'GBP' }));
        expect((await open()).result.current.summary).toMatchObject({ totalDonated: 430 });
    });

    it('is stored encrypted, and never as a column that the database does not have', async () => {
        signIn();
        const view = await open();
        await act(() => view.result.current.setCalculatedAmount(1000, 'gregorian', 'GBP'));
        await act(async () => { await view.result.current.addDonation(pounds); });
        await act(() => view.result.current.updateDonation(view.result.current.donations[0].id, { amount: 210 }));
        for (const row of [...db.rows('zakat_years'), ...db.rows('donations')]) expect(row).not.toHaveProperty('currency');
        expect((await open()).result.current.summary).toMatchObject({ currency: 'GBP', totalDonated: 210 });
    });

    it('is dollars for everything recorded before pounds were added, also after it moves to an account', async () => {
        await track(await open()); // Recorded without a currency, in March 2026
        vi.setSystemTime(new Date('2026-12-27T12:00:00Z'));
        state.currency = 'GBP';
        expect((await open()).result.current.summary).toMatchObject({ currency: 'USD', totalDonated: 300 });
        signIn();
        expect((await open()).result.current.summary).toMatchObject({ currency: 'USD', totalDonated: 300, remaining: 700 });
        expect((await open()).result.current.summary!.donations).toMatchObject([{ currency: 'USD' }]);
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

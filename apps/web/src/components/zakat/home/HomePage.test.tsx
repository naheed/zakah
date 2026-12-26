/* Copyright (C) 2026 ZakatFlow · AGPL-3.0-or-later */
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defaultFormData } from '@zakatflow/core';
import type { SavedCalculation } from '@/hooks/useSavedCalculations';

const session = vi.hoisted(() => ({ current: {} as Record<string, unknown> }));
const state = vi.hoisted(() => ({ user: null as unknown, summary: null as unknown, accounts: [] as unknown[] }));
const fetchAccounts = vi.hoisted(() => vi.fn());
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: state.user }) }));
vi.mock('@/hooks/useNisab', () => ({ useNisab: () => ({ data: null }) }));
vi.mock('@/hooks/useZakatPersistence', () => ({ useZakatPersistence: () => session.current }));
vi.mock('@/hooks/useAssetPersistence', () => ({ useAssetPersistence: () => ({ fetchAccounts }) }));
vi.mock('@/hooks/useDonationPersistence', () => ({ useDonationPersistence: () => ({ summary: state.summary, hawlSettings: null, loading: false }) }));
vi.mock('../Footer', () => ({ Footer: () => null }));

import { HomePage } from './HomePage';

const calls = { onNext: vi.fn(), onOpenReport: vi.fn(), onOpenCurrent: vi.fn(), onStartOver: vi.fn() };
const report = (id: string, zakat_due: number) => ({
    id, name: `Report ${id}`, zakat_due, is_above_nisab: zakat_due > 0, updated_at: '2026-03-01T12:00:00Z', form_data: defaultFormData,
}) as SavedCalculation;
const Address = () => { const { pathname, search } = useLocation(); return <p data-testid="address">{pathname + search}</p>; };
const show = (reports: SavedCalculation[] = []) =>
    render(<MemoryRouter><HomePage reports={reports} isLoading={false} {...calls} /><Address /></MemoryRouter>);

/** What the design asks of every page: one filled button */
const filled = () => screen.getAllByRole('button').filter(({ className }) => /\bbg-primary\b/.test(className)).map(({ textContent }) => textContent);

const user = { user_metadata: { full_name: 'Amal Example' } };
beforeEach(() => {
    session.current = { stepIndex: 0, uploadedDocuments: [], reportReady: false, formData: defaultFormData };
    Object.assign(state, { user: null, summary: null });
    fetchAccounts.mockResolvedValue([]);
});
afterEach(() => { cleanup(); vi.clearAllMocks(); });

describe('HomePage', () => {
    it('gives a new account one way to start', async () => {
        state.user = user;
        show();
        screen.getByRole('heading', { name: 'Welcome back, Amal' });
        expect(filled()).toEqual(['Start calculating']);
        await waitFor(() => screen.getByRole('link', { name: /Add an account/ }));
    });

    it('continues an unfinished calculation, and asks before clearing it', () => {
        session.current = { ...session.current, stepIndex: 3 };
        show();
        expect(filled()).toEqual(['Continue']);
        fireEvent.click(screen.getByRole('button', { name: 'New calculation' }));
        expect(calls.onStartOver).not.toHaveBeenCalled();
        fireEvent.click(screen.getByRole('button', { name: 'Start over' }));
        expect(calls.onStartOver).toHaveBeenCalledOnce();
        expect(calls.onNext).toHaveBeenCalledOnce();
    });

    it('leads with what is left to give, and takes the amount along to Donations', () => {
        show([report('a', 1250), report('b', 900), report('c', 0), report('d', 10)]);
        screen.getByText('Left to give');
        expect(screen.getAllByText('$1,250')).toHaveLength(2);
        screen.getByText('No Zakat due');
        expect(screen.queryByText('Report d')).toBeNull();
        screen.getByText(/saved on this device only/);
        expect(filled()).toEqual(['Add a donation']);
        fireEvent.click(screen.getByRole('button', { name: 'Add a donation' }));
        expect(screen.getByTestId('address').textContent).toBe('/donations?add=1&zakatDue=1250&currency=USD');
    });

    it('offers a new calculation once everything was given', () => {
        state.summary = { zakatYear: { hawl_end: '2026-03-15', calculated_amount: 1250 }, currency: 'USD', totalDonated: 1250, daysRemaining: 0, donations: [{ amount: 1250, currency: 'USD' }] };
        show([report('a', 1250)]);
        screen.getByText('You gave all of your $1,250 Zakat.');
        screen.getByText(/You recorded 1 donation, \$1,250 in all/);
        expect(filled()).toEqual(['New calculation']);
    });

    it('counts donations towards the tracked amount until the person takes the one of a newer report', () => {
        state.summary = { zakatYear: { hawl_end: '2026-03-15', calculated_amount: 1000 }, currency: 'USD', totalDonated: 1000, daysRemaining: 0, donations: [{ amount: 1000, currency: 'USD' }] };
        show([report('a', 2000)]);
        screen.getByText('You gave all of your $1,000 Zakat.');
        expect(filled()).toEqual(['New calculation']);
        fireEvent.click(screen.getByRole('link', { name: 'Change the amount to give' }));
        expect(screen.getByTestId('address').textContent).toBe('/donations?zakatDue=2000&currency=USD');
    });

    it('keeps the currency of the tracked amount, and never adds up two currencies', () => {
        state.summary = {
            zakatYear: { hawl_end: '2026-03-15', calculated_amount: 1000 }, currency: 'GBP', totalDonated: 200, daysRemaining: 0,
            donations: [{ amount: 200, currency: 'GBP' }, { amount: 300, currency: 'USD' }],
        };
        show([report('a', 1000)]);
        screen.getByText('You gave £200 of £1,000.');
        screen.getByText(/You recorded 2 donations, £200 and \$300 in all/);
        // The same number in another currency is another amount
        screen.getByText(/Your latest report says \$1,000/);
    });

    it('does not ask again for the Zakat of a year that was closed', () => {
        state.summary = { zakatYear: { hawl_end: '2099-03-15', calculated_amount: 0 }, totalDonated: 0, daysRemaining: 300, donations: [] };
        show([report('a', 1250)]);
        screen.getByText('Your next Zakat is due on March 15, 2099');
        expect(screen.queryByText('Left to give')).toBeNull();
    });

    it('opens a saved report', () => {
        const saved = report('a', 1250);
        show([saved]);
        fireEvent.click(screen.getByRole('button', { name: /Report a/ }));
        expect(calls.onOpenReport).toHaveBeenCalledWith(saved);
    });
});

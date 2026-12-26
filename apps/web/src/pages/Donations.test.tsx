/* Copyright (C) 2026 ZakatFlow · AGPL-3.0-or-later */
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { HelmetProvider } from 'react-helmet-async';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defaultFormData } from '@zakatflow/core';
import type { Donation, DonationSummary } from '@/types/donations';

const actions = vi.hoisted(() => ({
    addDonation: vi.fn(), updateDonation: vi.fn(), deleteDonation: vi.fn(), setHawlSettings: vi.fn(),
    setCalculatedAmount: vi.fn().mockResolvedValue(undefined), startNewYear: vi.fn(),
}));
const state = vi.hoisted(() => ({ summary: null as unknown, formData: {} as object }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: null, loading: false }) }));
vi.mock('@/hooks/useNisab', () => ({ useNisab: () => ({ data: null, isLoading: false }) }));
vi.mock('@/hooks/useZakatPersistence', () => ({ useZakatPersistence: () => ({ formData: state.formData }) }));
vi.mock('@/integrations/supabase/runtimeClient', () => ({ supabase: {} }));
vi.mock('@/components/zakat/Footer', () => ({ Footer: () => null }));
vi.mock('@/hooks/useDonationPersistence', () => ({
    useDonationPersistence: () => ({ ...actions, loading: false, summary: state.summary, hawlSettings: { calendar_type: 'gregorian' } }),
}));

import Donations from './Donations';

const gift = {
    id: 'gift', zakat_year_id: 'year', amount: 300, recipient_name: 'Orchard Relief', recipient_category: 'AL_FUQARAA',
    donation_date: '2026-02-01', extracted_via_ai: false,
} as Donation;
const makeSummary = (due: number, donations: Donation[], hawl_end = '2026-03-15'): DonationSummary => {
    const totalDonated = donations.reduce((sum, { amount }) => sum + amount, 0);
    return {
        zakatYear: { id: 'year', hawl_start: '2025-03-15', hawl_end, calculated_amount: due } as DonationSummary['zakatYear'],
        totalDonated, remaining: Math.max(0, due - totalDonated), percentComplete: 0, donations, daysRemaining: 0,
    };
};
const show = (address = '/donations') => render(<HelmetProvider><MemoryRouter initialEntries={[address]}><Donations /></MemoryRouter></HelmetProvider>);

beforeEach(() => {
    vi.useFakeTimers({ now: new Date('2026-03-15T12:00:00Z'), toFake: ['Date'] });
    state.summary = null;
    state.formData = defaultFormData;
});
afterEach(() => { cleanup(); vi.clearAllMocks(); vi.useRealTimers(); });

describe('Donations', () => {
    it('sends someone without a calculation to the calculator', () => {
        show();
        screen.getByRole('button', { name: 'Work out your Zakat' });
        expect(screen.queryByRole('button', { name: 'Add a donation' })).toBeNull();
        expect(actions.setCalculatedAmount).not.toHaveBeenCalled();
    });

    it('takes the first amount from the report once, in the calendar of the calculation', async () => {
        show('/donations?zakatDue=1000');
        await waitFor(() => expect(actions.setCalculatedAmount).toHaveBeenCalledOnce());
        expect(actions.setCalculatedAmount).toHaveBeenCalledWith(1000, 'gregorian');
    });

    it('shows what is left, that it is due, and one way to add a donation', () => {
        state.summary = makeSummary(1000, [gift]);
        show();
        screen.getByText('$700');
        screen.getByText('You gave $300 of $1,000.');
        screen.getByText(/Due today/);
        expect(screen.getAllByRole('button', { name: /add/i })).toHaveLength(1);
    });

    it.each([['2026-03-01', /Due since March 1, 2026/], ['2026-04-01', /Due on April 1, 2026/]])('says when it is due (%s)', (end, text) => {
        state.summary = makeSummary(1000, [], end);
        show();
        screen.getByText(text);
    });

    it('asks before a newer calculation replaces the amount', () => {
        state.summary = makeSummary(1000, []);
        show('/donations?zakatDue=1500');
        expect(actions.setCalculatedAmount).not.toHaveBeenCalled();
        fireEvent.click(screen.getByRole('button', { name: 'Use $1,500' }));
        expect(actions.setCalculatedAmount).toHaveBeenCalledWith(1500, 'gregorian');
    });

    it('does not put the last amount on the next year by itself', () => {
        state.summary = makeSummary(0, [], '2027-03-15');
        state.formData = { ...defaultFormData, checkingAccounts: 40000 };
        show();
        screen.getByText('No amount for this year yet');
        expect(actions.setCalculatedAmount).not.toHaveBeenCalled();
    });

    it('offers the next year only when everything was given', () => {
        state.summary = makeSummary(1000, [gift]);
        const { unmount } = show();
        expect(screen.queryByRole('button', { name: 'Start the next year' })).toBeNull();
        unmount();
        state.summary = makeSummary(300, [gift]);
        show();
        screen.getByText('You gave all of your $300 Zakat.');
        fireEvent.click(screen.getByRole('button', { name: 'Start the next year' }));
        expect(actions.startNewYear).toHaveBeenCalledOnce();
    });

    it('adds a donation from the address, and puts it in the list', () => {
        state.summary = makeSummary(1000, []);
        show('/donations?add=1');
        fireEvent.change(screen.getByLabelText('Amount'), { target: { value: '250.50' } });
        fireEvent.change(screen.getByLabelText('Who received it'), { target: { value: 'Orchard Relief' } });
        fireEvent.submit(screen.getByRole('button', { name: 'Save donation' }).closest('form')!);
        expect(actions.addDonation).toHaveBeenCalledWith(expect.objectContaining({
            amount: 250.5, recipient_name: 'Orchard Relief', recipient_category: 'AL_FUQARAA', donation_date: '2026-03-15',
        }));
        expect(screen.queryByRole('dialog')).toBeNull();
    });

    it('changes a donation, and deletes one only after a second click', () => {
        state.summary = makeSummary(1000, [gift]);
        show();
        fireEvent.click(screen.getByRole('button', { name: /Orchard Relief/ }));
        fireEvent.change(screen.getByLabelText('Amount'), { target: { value: '400' } });
        fireEvent.submit(screen.getByRole('button', { name: 'Save donation' }).closest('form')!);
        expect(actions.updateDonation).toHaveBeenCalledWith('gift', expect.objectContaining({ amount: 400 }));

        fireEvent.click(screen.getByRole('button', { name: /Orchard Relief/ }));
        fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
        expect(actions.deleteDonation).not.toHaveBeenCalled();
        fireEvent.click(screen.getByRole('button', { name: 'Yes, delete it' }));
        expect(actions.deleteDonation).toHaveBeenCalledWith('gift');
    });
});

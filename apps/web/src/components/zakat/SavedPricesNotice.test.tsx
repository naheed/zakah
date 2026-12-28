/* Copyright (C) 2026 ZakatFlow · AGPL-3.0-or-later */
import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { SavedPricesNotice } from './SavedPricesNotice';

const prices = { gold: 3000, silver: 30, currency: 'USD', asOf: '2026-03-01' };
const todaysPrices = { gold: 4000, silver: 40, currency: 'USD', asOf: '2026-12-26' };

it("names the day and offers today's prices", () => {
    const onUse = vi.fn();
    render(<SavedPricesNotice prices={prices} todaysPrices={todaysPrices} onUseTodaysPrices={onUse} />);
    expect(screen.getByText(/prices from Mar 1, 2026/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button'));
    expect(onUse).toHaveBeenCalledWith(todaysPrices);
});

it('gives the saved amount when the report no longer reproduces it', () => {
    render(<SavedPricesNotice prices={prices} todaysPrices={prices} savedZakatDue={1250} onUseTodaysPrices={vi.fn()} />);
    expect(screen.getByText(/saved with \$1,250.* We have not changed your saved amount/)).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
});

it("shows nothing at today's prices, and no button when they could not be loaded", () => {
    const { container, rerender } = render(<SavedPricesNotice prices={prices} todaysPrices={prices} onUseTodaysPrices={vi.fn()} />);
    expect(container.innerHTML).toBe('');
    rerender(<SavedPricesNotice prices={{ ...prices, asOf: null }} todaysPrices={null} onUseTodaysPrices={vi.fn()} />);
    expect(screen.getByText(/approximate gold and silver prices/)).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
});

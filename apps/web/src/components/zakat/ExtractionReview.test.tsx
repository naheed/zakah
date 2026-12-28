/* Copyright (C) 2026 ZakatFlow · AGPL-3.0-or-later */
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { ExtractionReview } from './ExtractionReview';

afterEach(cleanup);

const lineItems = [
    { description: 'Checking', amount: 1000, inferredCategory: 'CASH_CHECKING', confidence: 0.95 },
    { description: 'Blurry line', amount: 50, inferredCategory: 'OTHER', confidence: 0.4 },
];

it('marks only what AI was not sure about, and passes on the corrected amounts', () => {
    const onConfirm = vi.fn();
    render(<ExtractionReview initialData={{ institutionName: 'Marigold Bank', accountType: 'CHECKING', lineItems }} onConfirm={onConfirm} onCancel={vi.fn()} />);
    screen.getByText('Total $1,050');
    expect(screen.getAllByText(/not sure about this one/)).toHaveLength(1);

    fireEvent.click(screen.getByRole('button', { name: 'Change Checking' }));
    fireEvent.change(screen.getByLabelText('Amount of Checking'), { target: { value: '1200' } });
    fireEvent.click(screen.getByRole('button', { name: 'Remove Blurry line' }));
    screen.getByText('Total $1,200');
    fireEvent.click(screen.getByRole('button', { name: 'Save these amounts' }));
    expect(onConfirm).toHaveBeenCalledWith({
        institutionName: 'Marigold Bank', accountName: '', accountType: 'CHECKING', currency: 'USD', lineItems: [{ ...lineItems[0], amount: 1200 }],
    });
});

it('asks for a date it could not find, and warns about an old statement', () => {
    const onConfirm = vi.fn();
    render(<ExtractionReview initialData={{ institutionName: 'Marigold Bank', lineItems }} onConfirm={onConfirm} onCancel={vi.fn()} />);
    screen.getByText(/We found no date/);
    fireEvent.change(screen.getByLabelText('Statement date'), { target: { value: '2020-01-31' } });
    screen.getByText(/more than 3 months old/);
    fireEvent.click(screen.getByRole('button', { name: 'Save these amounts' }));
    expect(onConfirm).toHaveBeenCalledWith(expect.objectContaining({ documentDate: '2020-01-31' }));
});

it('needs the name of the bank', () => {
    render(<ExtractionReview initialData={{ lineItems }} onConfirm={vi.fn()} onCancel={vi.fn()} />);
    expect((screen.getByRole('button', { name: 'Save these amounts' }) as HTMLButtonElement).disabled).toBe(true);
});

it('keeps the currency of a saved statement, and lets the person correct it', () => {
    const onConfirm = vi.fn();
    render(<ExtractionReview initialData={{ institutionName: 'High Street Bank', currency: 'GBP', lineItems }} onConfirm={onConfirm} onCancel={vi.fn()} />);
    screen.getByText('Total £1,050');
    expect(screen.getByLabelText('Currency').textContent).toBe('Pounds (£)');
    expect(screen.queryByRole('alert')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Save these amounts' }));
    expect(onConfirm).toHaveBeenCalledWith(expect.objectContaining({ currency: 'GBP' }));
});

it('asks for each amount in the currency of the calculation when the statement has another', () => {
    render(<ExtractionReview addTo="GBP" initialData={{ institutionName: 'First Bank', currency: 'USD', lineItems }} onConfirm={vi.fn()} onCancel={vi.fn()} />);
    expect(screen.getByRole('alert').textContent).toBe("This statement is in dollars. We don't convert amounts, so enter each one below in pounds.");
    expect(screen.getAllByLabelText(/^Amount of/)).toHaveLength(2);
    expect(screen.queryByLabelText('Currency')).toBeNull();
});

it('shows what a pension holds by the type of fund, and passes that on', () => {
    const onConfirm = vi.fn();
    const held = [{ description: 'Global shares', amount: 9000, inferredCategory: 'INVESTMENT_STOCK' }, { description: 'Cash', amount: 100, inferredCategory: 'CASH_SAVINGS' }];
    render(<ExtractionReview addTo="GBP" initialData={{ institutionName: 'Marigold Pensions', accountType: 'PENSION', documentDate: '2020-01-31', lineItems: held }} onConfirm={onConfirm} onCancel={vi.fn()} />);
    screen.getByText('Pension: shares');
    screen.getByText('Pension: bonds or cash');
    fireEvent.click(screen.getByRole('button', { name: 'Save these amounts' }));
    expect(onConfirm.mock.calls[0][0].lineItems.map((item: { inferredCategory: string }) => item.inferredCategory)).toEqual(['PENSION_EQUITY', 'PENSION_FIXED_INCOME']);
});

it('says which 529 plans to leave out', () => {
    render(<ExtractionReview initialData={{ institutionName: 'Marigold Bank', accountType: 'EDUCATION_529', lineItems }} onConfirm={vi.fn()} onCancel={vi.fn()} />);
    screen.getByText(/counts towards this account.*Leave out a custodial plan that belongs to your child/);
});

/* Copyright (C) 2026 ZakatFlow · AGPL-3.0-or-later */
import { useState } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { MemoryRouter } from 'react-router-dom';
import { defaultFormData, type UploadedDocument, type ZakatFormData } from '@zakatflow/core';

const mocks = vi.hoisted(() => ({ user: { id: 'me' } as object | null, saveStatement: vi.fn(), fetchAccountsWithItems: vi.fn(), openPlaidLink: vi.fn() }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: mocks.user }) }));
vi.mock('@/hooks/useAssetPersistence', () => ({ useAssetPersistence: () => mocks }));
const trackEvent = vi.hoisted(() => vi.fn());
vi.mock('@/lib/analytics', async original => ({ ...await original<object>(), trackEvent }));
vi.mock('@/hooks/usePlaidLink', () => ({ usePlaidLink: () => ({ openPlaidLink: mocks.openPlaidLink, isLoading: false, error: null }) }));

import { FillIn } from './FillIn';
import { addStatements } from '@/lib/statements';

const saved = {
    id: 'a', name: 'Everyday', institution_name: 'First Bank', mask: '4417', type: 'CHECKING', balance: 900, currency: 'USD', updated_at: new Date().toISOString(),
    lineItems: [{ description: 'Balance', amount: 900, inferred_category: 'CASH_CHECKING' }],
};
const linked = (accountId: string, amount: number) => ({
    fileName: '', institutionName: 'First Bank', accountName: 'Checking', accountId, accountType: 'CHECKING', summary: '', mimeType: '', currency: 'USD',
    lineItems: [{ description: 'Balance', amount, inferredCategory: 'CASH_CHECKING' }], extractedData: { checkingAccounts: amount },
});

let form: ZakatFormData;
function Calculator({ stepId, start }: { stepId?: string; start?: Partial<ZakatFormData> }) {
    const [data, setData] = useState<ZakatFormData>({ ...defaultFormData, ...start });
    const [documents, setDocuments] = useState<UploadedDocument[]>([]);
    form = data;
    return (
        <MemoryRouter>
            <FillIn data={data} uploadedDocuments={documents} stepId={stepId} openLabel="Fill in" onRemoveDocument={vi.fn()}
                onStatementsAdded={statements => {
                    const added = addStatements(data, documents, statements);
                    setData({ ...data, ...added.updates });
                    setDocuments(added.documents);
                    return added.replaced;
                }} />
        </MemoryRouter>
    );
}
function open({ accounts = [saved], ...props }: Parameters<typeof Calculator>[0] & { accounts?: object[] } = {}) {
    mocks.fetchAccountsWithItems.mockResolvedValue(accounts);
    render(<Calculator {...props} />);
    fireEvent.click(screen.getByRole('button', { name: 'Fill in' }));
}

afterEach(() => { cleanup(); vi.clearAllMocks(); mocks.user = { id: 'me' }; });

it('adds a saved account once', async () => {
    open({ stepId: 'liquid-assets' });
    fireEvent.click(await screen.findByRole('button', { name: 'Use Everyday' }));
    expect(screen.getByRole('status')).toHaveTextContent('Added $900 to Cash and bank accounts.');
    expect(form.checkingAccounts).toBe(900);
    expect(screen.getByRole('button', { name: 'Use Everyday' })).toBeDisabled();
    expect(screen.getByText('$900 · Everyday · ending in 4417')).toBeInTheDocument();
    expect(mocks.saveStatement).not.toHaveBeenCalled();
    // Only which way was used, without the bank, the account or the amount
    expect(trackEvent.mock.calls).toEqual([['FillIn', 'fill_in_source', 'saved_account']]);
});

it('fills in and saves every account of a linked bank', async () => {
    mocks.openPlaidLink.mockResolvedValue([linked('1111', 100), linked('2222', 250)]);
    open();
    fireEvent.click(screen.getByRole('button', { name: 'Link a bank or credit card' }));
    await waitFor(() => expect(mocks.saveStatement).toHaveBeenCalledTimes(2));
    expect(form.checkingAccounts).toBe(350);
    expect(mocks.saveStatement).toHaveBeenLastCalledWith(expect.objectContaining({ accountId: '2222' }), 'PLAID_API');

    fireEvent.click(screen.getByRole('button', { name: 'Link a bank or credit card' }));
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('This replaces what we had from the same account.'));
    expect(form.checkingAccounts).toBe(350);
    expect(trackEvent.mock.calls).toEqual([['FillIn', 'fill_in_source', 'plaid'], ['FillIn', 'fill_in_source', 'plaid']]);
});

it('leaves out linked accounts in another currency, says so, and still saves them', async () => {
    mocks.openPlaidLink.mockResolvedValue([linked('1111', 100), { ...linked('2222', 250), accountName: 'Travel', currency: 'GBP' }]);
    open();
    fireEvent.click(screen.getByRole('button', { name: 'Link a bank or credit card' }));
    await waitFor(() => expect(mocks.saveStatement).toHaveBeenCalledTimes(2));
    expect(form.checkingAccounts).toBe(100);
    expect(screen.getByRole('status')).toHaveTextContent("Added $100 to Cash and bank accounts. We left out Travel, in pounds, because we don't convert amounts.");
    expect(screen.queryByText(/ending in 2222/)).toBeNull();
});

it('offers only the kind of company that the page is about', () => {
    open({ stepId: 'retirement' });
    expect(screen.getByRole('button', { name: 'Link a brokerage or retirement account' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Link a bank or credit card' })).toBeNull();
});

it('asks to sign in before linking a bank, and reads statements without it', () => {
    mocks.user = null;
    open();
    expect(screen.getByRole('link', { name: 'sign in' })).toHaveAttribute('href', '/auth');
    expect(screen.queryByRole('button', { name: /^Link a/ })).toBeNull();
    expect(screen.getByRole('button', { name: 'Choose statements' })).toBeEnabled();
    expect(mocks.fetchAccountsWithItems).not.toHaveBeenCalled();
});

const UK = { madhab: 'uk_nzf', currency: 'GBP' } as Partial<ZakatFormData>;

it('offers no bank link in the UK, and adds only accounts in pounds', async () => {
    const accounts = [saved, { ...saved, id: 'b', name: 'Current', institution_name: 'High Street Bank', mask: '2020', currency: 'GBP' }];
    open({ start: UK, accounts });
    expect(screen.queryByRole('button', { name: /^Link a/ })).toBeNull();
    fireEvent.click(await screen.findByRole('button', { name: 'Use Current' }));
    expect(screen.getByRole('status')).toHaveTextContent('Added £900 to Cash and bank accounts.');
    expect(screen.queryByRole('button', { name: 'Use Everyday' })).toBeNull();
    expect(screen.getByText("Your saved accounts in dollars are not listed, because we don't convert amounts.")).toBeInTheDocument();
});

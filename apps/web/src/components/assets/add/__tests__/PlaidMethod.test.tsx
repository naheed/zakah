/*
 * Copyright (C) 2026 ZakatFlow
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU Affero General Public License as published
 * by the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 * GNU Affero General Public License for more details.
 *
 * You should have received a copy of the GNU Affero General Public License
 * along with this program.  If not, see <https://www.gnu.org/licenses/>.
 */

import { afterEach, describe, it, expect, vi } from 'vitest';
import { cleanup, render, screen, fireEvent, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import { PlaidMethod } from '../PlaidMethod';

afterEach(cleanup);

const mockOpenPlaidLink = vi.fn();
const mockUsePlaidLink = vi.fn(() => ({
    openPlaidLink: mockOpenPlaidLink,
    isLoading: false,
    error: null as string | null,
    status: 'idle'
}));

vi.mock('@/hooks/usePlaidLink', () => ({
    usePlaidLink: () => mockUsePlaidLink()
}));

const statement = { institutionName: 'First Bank' };

describe('PlaidMethod', () => {
    it('lets the person say which kind of company it is, and passes on the accounts', async () => {
        mockOpenPlaidLink.mockResolvedValue([statement]);
        const onLinked = vi.fn();
        render(<PlaidMethod mustSave onLinked={onLinked} />);
        expect(screen.getByText(/never see your bank password.*then disconnect/)).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Link a bank or credit card' })).toBeEnabled();
        fireEvent.click(screen.getByRole('button', { name: 'Link a brokerage or retirement account' }));
        await waitFor(() => expect(onLinked).toHaveBeenCalledWith([statement]));
        expect(mockOpenPlaidLink).toHaveBeenCalledWith('investments', { mustSave: true });
    });

    it('adds nothing when the window was closed, and offers only the kind of its page', async () => {
        mockOpenPlaidLink.mockResolvedValue(null);
        const onLinked = vi.fn();
        render(<PlaidMethod kind="bank" onLinked={onLinked} />);
        fireEvent.click(screen.getByRole('button'));
        await waitFor(() => expect(screen.getByRole('button')).toBeEnabled());
        expect(onLinked).not.toHaveBeenCalled();
    });

    it('displays the error', () => {
        mockUsePlaidLink.mockReturnValue({ openPlaidLink: mockOpenPlaidLink, isLoading: false, error: 'Test Error Message', status: 'error' });
        render(<PlaidMethod onLinked={() => {}} />);
        expect(screen.getByRole('alert')).toHaveTextContent('Test Error Message');
    });
});

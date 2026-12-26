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

import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import { PlaidMethod } from '../PlaidMethod';

// Mock the hooks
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

describe('PlaidMethod', () => {
    it('renders correctly', () => {
        render(<PlaidMethod onSuccess={() => { }} />);
        expect(screen.getByText(/We never see your bank password/)).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Choose your bank' })).toBeEnabled();
    });

    it('handles connect button click', async () => {
        mockOpenPlaidLink.mockResolvedValue({ success: true });
        const onSuccess = vi.fn();

        render(<PlaidMethod onSuccess={onSuccess} />);

        const button = screen.getByRole('button', { name: 'Choose your bank' });
        fireEvent.click(button);

        expect(mockOpenPlaidLink).toHaveBeenCalled();
        await waitFor(() => expect(onSuccess).toHaveBeenCalledOnce());
    });

    it('shows loading state properly', () => {
        mockUsePlaidLink.mockReturnValue({
            openPlaidLink: mockOpenPlaidLink,
                    isLoading: true,
            error: null,
            status: 'exchanging'
        });

        render(<PlaidMethod onSuccess={() => { }} />);

        expect(screen.getByText('Reading your accounts...')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /reading/i })).toBeDisabled();
    });

    it('displays error message', () => {
        mockUsePlaidLink.mockReturnValue({
            openPlaidLink: mockOpenPlaidLink,
                    isLoading: false,
            error: 'Test Error Message',
            status: 'idle'
        });

        render(<PlaidMethod onSuccess={() => { }} />);

        expect(screen.getByText('Test Error Message')).toBeInTheDocument();
    });
});

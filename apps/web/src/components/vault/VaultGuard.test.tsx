/* Copyright (C) 2026 ZakatFlow · AGPL-3.0-or-later */
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

const mocks = vi.hoisted(() => ({ user: null as object | null, initializeVault: vi.fn(), trackEvent: vi.fn() }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: mocks.user }) }));
vi.mock('@/hooks/usePrivacyVault', () => ({ usePrivacyVault: () => ({ status: 'needs_setup', initializeVault: mocks.initializeVault, unlockVault: vi.fn() }) }));
vi.mock('@/lib/analytics', async original => ({ ...await original<object>(), trackEvent: mocks.trackEvent }));

import { VaultGuard } from './VaultGuard';

afterEach(() => { cleanup(); vi.resetAllMocks(); });

const choose = (name: string) => {
    mocks.user = { id: 'me' };
    render(<VaultGuard>page</VaultGuard>);
    fireEvent.click(screen.getByRole('radio', { name }));
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
};

it.each([['In my account', 'cloud'], ['On this device only', 'local']])('counts the choice "%s" once it is made', async (name, mode) => {
    choose(name);
    await waitFor(() => expect(mocks.trackEvent.mock.calls).toEqual([['Settings', 'storage_mode_selected', mode]]));
});

it('does not count a choice that failed', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    mocks.initializeVault.mockRejectedValue(new Error('offline'));
    choose('In my account');
    await screen.findByRole('alert');
    expect(mocks.trackEvent).not.toHaveBeenCalled();
});

it('counts nothing without an account, where there is no choice', async () => {
    mocks.user = null;
    render(<VaultGuard>page</VaultGuard>);
    await waitFor(() => expect(mocks.initializeVault).toHaveBeenCalledWith('local'));
    expect(mocks.trackEvent).not.toHaveBeenCalled();
});

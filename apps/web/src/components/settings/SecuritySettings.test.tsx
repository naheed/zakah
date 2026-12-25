/* Copyright (C) 2026 ZakatFlow · AGPL-3.0-or-later */
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({ user: null as { id: string } | null, vault: {} as Record<string, unknown> }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: state.user }) }));
vi.mock('@/hooks/usePrivacyVault', () => ({ usePrivacyVault: () => state.vault }));

import { SecuritySettings } from './SecuritySettings';

const ME = { id: 'me' };
const finish = vi.fn(async () => undefined);
const initializeVault = vi.fn(async () => ({ phrase: 'twelve words', finish }));
const show = (user: typeof ME | null, persistenceMode: string | null, status = 'unlocked') => {
    state.user = user;
    state.vault = { persistenceMode, status, initializeVault };
    render(<SecuritySettings />);
};
beforeEach(() => vi.clearAllMocks());
afterEach(cleanup);

it.each([
    ['a guest', null, 'local'], ['a guest who has not chosen', null, null], ['an account that keeps data on this device', ME, 'local'],
])('offers no account phrase to %s, because it would replace or bypass their own key', (_who, user, mode) => {
    show(user, mode);
    screen.getByText('THIS DEVICE');
    expect(screen.queryByRole('button', { name: /upgrade/i })).toBeNull();
});

it.each([['sovereign', 'unlocked'], ['managed', 'unavailable']])('offers no phrase when the account is %s and %s', (mode, status) => {
    show(ME, mode, status);
    expect(screen.queryByRole('button', { name: /upgrade/i })).toBeNull();
});

it('shows the phrase, and switches only after the person says it is saved', async () => {
    show(ME, 'managed');
    fireEvent.click(screen.getByRole('button', { name: /upgrade/i }));
    fireEvent.click(screen.getByRole('button', { name: /generate phrase/i }));
    await screen.findByText('twelve words');
    expect(finish).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: /saved the phrase/i }));
    await waitFor(() => expect(finish).toHaveBeenCalledOnce());
});

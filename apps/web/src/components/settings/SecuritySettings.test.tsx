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
const startDevicePhrase = vi.fn(async () => ({ phrase: 'device words', finish }));
const show = (user: typeof ME | null, persistenceMode: string | null, status = 'unlocked', hasDevicePhrase = false) => {
    state.user = user;
    state.vault = { persistenceMode, status, initializeVault, startDevicePhrase, hasDevicePhrase };
    render(<SecuritySettings />);
};
beforeEach(() => vi.clearAllMocks());
afterEach(cleanup);

it.each([
    ['a guest', null, 'local'], ['a guest who has not chosen', null, null], ['an account that keeps data on this device', ME, 'local'],
])('offers no account phrase to %s, because it would replace or bypass their own key', (_who, user, mode) => {
    show(user, mode);
    screen.getByText('On this device only');
    expect(screen.queryByRole('button', { name: /hold the key/i })).toBeNull();
});

it.each([['sovereign', 'unlocked'], ['managed', 'unavailable']])('offers no phrase when the account is %s and %s', (mode, status) => {
    show(ME, mode, status);
    expect(screen.queryByRole('button', { name: /hold the key/i })).toBeNull();
});

it('shows the phrase, and switches only after the person says it is saved', async () => {
    show(ME, 'managed');
    fireEvent.click(screen.getByRole('button', { name: /hold the key/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Show my recovery phrase' }));
    await screen.findByText('twelve words');
    expect(finish).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'I saved the phrase' }));
    await waitFor(() => expect(finish).toHaveBeenCalledOnce());
});

it.each([
    ['a guest', null, null, 'unlocked'], ['a guest who has saved nothing yet', null, null, 'needs_setup'], ['an account that keeps data on this device', ME, 'local', 'unlocked'],
])('offers %s a phrase for this device, kept only after they say it is saved', async (_who, user, mode, status) => {
    show(user, mode, status);
    fireEvent.click(screen.getByRole('button', { name: 'Make a recovery phrase' }));
    fireEvent.click(screen.getByRole('button', { name: 'Show my recovery phrase' }));
    await screen.findByText('device words');
    expect(initializeVault).not.toHaveBeenCalled();
    expect(finish).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'I saved the phrase' }));
    await waitFor(() => expect(finish).toHaveBeenCalledOnce());
});

it('says that a new phrase replaces the one they have', () => {
    show(null, null, 'unlocked', true);
    screen.getByText(/A new one replaces it/);
    screen.getByRole('button', { name: 'Make a new recovery phrase' });
});

it.each([['a guest', null], ['an account on this device', ME]])('makes no phrase for %s while the data is locked', (_who, user) => {
    show(user, 'local', 'needs_phrase');
    expect(screen.queryByRole('button', { name: /recovery phrase/i })).toBeNull();
});

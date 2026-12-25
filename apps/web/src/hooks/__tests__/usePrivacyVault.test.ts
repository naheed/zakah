import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';

const state = vi.hoisted(() => ({ user: null as { id: string } | null, loading: false }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: state.user, loading: state.loading }) }));
vi.mock('@/lib/accountKey', () => ({
    useAccountKeyVersion: () => 0,
    loadAccountKey: vi.fn(), getAccountKey: vi.fn(), unlockAccountKey: vi.fn(), startRecoveryPhrase: vi.fn(), deleteAccountKey: vi.fn(),
}));
vi.mock('@/integrations/supabase/runtimeClient', () => ({ supabase: {} }));
vi.mock('@/lib/CryptoService', () => ({
    vault: { restoreFromCache: vi.fn(async () => false), setRawKey: vi.fn(async () => {}), openForDevice: vi.fn(async () => {}) },
    generateDEK: vi.fn(async () => ({ type: 'secret' })),
    generateRecoveryPhrase: vi.fn(() => 'test phrase'),
    wrapDEK: vi.fn(async () => 'wrapped-key'),
    getLocalWrappedDEK: vi.fn(async () => null),
    storeLocalWrappedDEK: vi.fn(async () => {}),
    getPersistenceMode: vi.fn(async () => null),
    setPersistenceMode: vi.fn(async () => {}),
    clearVault: vi.fn(),
}));

import { usePrivacyVault } from '../usePrivacyVault';
import { vault, generateRecoveryPhrase, setPersistenceMode, storeLocalWrappedDEK, getPersistenceMode, type PersistenceMode } from '@/lib/CryptoService';
import { deleteAccountKey, getAccountKey, loadAccountKey, startRecoveryPhrase, unlockAccountKey } from '@/lib/accountKey';

describe('privacy vault setup', () => {
    beforeEach(() => { vi.clearAllMocks(); state.user = null; });
    afterEach(() => vi.restoreAllMocks());

    it('does not commit keys or a storage preference when phrase generation fails', async () => {
        vi.mocked(generateRecoveryPhrase).mockImplementationOnce(() => { throw new Error('generation failed'); });
        const { result } = renderHook(() => usePrivacyVault());
        await waitFor(() => expect(result.current.status).toBe('needs_setup'));
        await act(async () => {
            await expect(result.current.initializeVault('local')).rejects.toThrow('generation failed');
        });
        expect(setPersistenceMode).not.toHaveBeenCalled();
        expect(vault.setRawKey).not.toHaveBeenCalled();
        expect(storeLocalWrappedDEK).not.toHaveBeenCalled();
        expect(result.current.status).toBe('needs_setup');
    });

    it('unlocks local storage only after storing its wrapped recovery key', async () => {
        const { result } = renderHook(() => usePrivacyVault());
        await waitFor(() => expect(result.current.status).toBe('needs_setup'));
        await act(async () => { await result.current.initializeVault('local'); });
        expect(storeLocalWrappedDEK).toHaveBeenCalledWith('wrapped-key');
        expect(setPersistenceMode).toHaveBeenCalledWith('local');
        expect(vault.setRawKey).toHaveBeenCalledOnce();
        expect(result.current.status).toBe('unlocked');
        expect(vi.mocked(storeLocalWrappedDEK).mock.invocationCallOrder[0]).toBeLessThan(
            vi.mocked(vault.setRawKey).mock.invocationCallOrder[0]
        );
    });
});
describe('the vault of a signed-in person', () => {
    const key = { type: 'secret' } as CryptoKey;
    beforeEach(() => {
        vi.clearAllMocks();
        state.user = { id: 'me' };
        vi.mocked(getPersistenceMode).mockResolvedValue(null);
        vi.spyOn(console, 'error').mockImplementation(() => {});
    });
    async function open(status: string) {
        const { result } = renderHook(() => usePrivacyVault());
        await waitFor(() => expect(result.current.status).toBe(status));
        return result;
    }

    it('opens on a second device without asking for a new setup', async () => {
        vi.mocked(loadAccountKey).mockResolvedValue({ state: 'ready', key, mode: 'managed' });
        expect((await open('unlocked')).current.persistenceMode).toBe('managed');
        expect(getAccountKey).not.toHaveBeenCalled();
    });

    it('waits until it is known who is here before it offers setup', async () => {
        vi.mocked(loadAccountKey).mockResolvedValue({ state: 'ready', key, mode: 'managed' });
        Object.assign(state, { user: null, loading: true });
        const seen: string[] = [];
        const { rerender } = renderHook(() => { seen.push(usePrivacyVault().status); });
        await act(() => new Promise(resolve => setTimeout(resolve, 10)));
        Object.assign(state, { user: { id: 'me' }, loading: false });
        rerender();
        await waitFor(() => expect(seen.at(-1)).toBe('unlocked'));
        expect(seen).not.toContain('needs_setup');
    });

    it('stays open when the session is refreshed', async () => {
        vi.mocked(loadAccountKey).mockResolvedValue({ state: 'ready', key, mode: 'managed' });
        const seen: string[] = [];
        const { rerender } = renderHook(() => { seen.push(usePrivacyVault().status); });
        await waitFor(() => expect(seen.at(-1)).toBe('unlocked'));
        seen.length = 0;
        state.user = { id: 'me' };
        rerender();
        await act(() => new Promise(resolve => setTimeout(resolve, 10)));
        expect(new Set(seen)).toEqual(new Set(['unlocked']));
    });

    it('never keeps the account key among this browser\'s own data, where it would stay after sign-out', async () => {
        vi.mocked(loadAccountKey).mockResolvedValue({ state: 'ready', key, mode: 'managed' });
        await open('unlocked');
        expect(vault.openForDevice).toHaveBeenCalled();
        expect(vault.setRawKey).not.toHaveBeenCalled();
    });

    it('does not offer setup when the server cannot be reached', async () => {
        vi.mocked(loadAccountKey).mockRejectedValue(new Error('offline'));
        await open('unavailable');
    });

    it('asks for the phrase on a new device, and stays locked when it is wrong', async () => {
        vi.mocked(loadAccountKey).mockResolvedValue({ state: 'locked', wrapped: 'w', mode: 'sovereign' });
        const result = await open('needs_phrase');
        vi.mocked(unlockAccountKey).mockRejectedValueOnce(new Error('wrong'));
        await act(async () => { await expect(result.current.unlockVault('wrong words')).rejects.toThrow('wrong'); });
        expect(result.current.status).toBe('needs_phrase');
        await act(() => result.current.unlockVault('right words'));
        expect(result.current.status).toBe('unlocked');
    });

    it('asks a new person to choose, and then saves the key in their account', async () => {
        vi.mocked(loadAccountKey).mockResolvedValue({ state: 'none' });
        const result = await open('needs_setup');
        expect(getAccountKey).not.toHaveBeenCalled();
        let setup: { phrase?: string } = {};
        await act(async () => { setup = await result.current.initializeVault('cloud'); });
        expect(setup.phrase).toBeUndefined();
        expect(getAccountKey).toHaveBeenCalledWith('me');
        expect(result.current).toMatchObject({ status: 'unlocked', persistenceMode: 'managed' });
    });

    it('stays managed until a new phrase is confirmed', async () => {
        vi.mocked(loadAccountKey).mockResolvedValue({ state: 'ready', key, mode: 'managed' });
        const saved = vi.fn(async () => {});
        vi.mocked(startRecoveryPhrase).mockResolvedValue({ phrase: 'twelve words', finish: saved });
        const result = await open('unlocked');
        let setup: { phrase?: string; finish?: () => Promise<void> } = {};
        await act(async () => { setup = await result.current.initializeVault('sovereign'); });
        expect(setup.phrase).toBe('twelve words');
        expect(result.current.persistenceMode).toBe('managed');
        expect(saved).not.toHaveBeenCalled();
        await act(() => setup.finish!());
        expect(saved).toHaveBeenCalledOnce();
        expect(result.current.persistenceMode).toBe('sovereign');
    });

    it('does not look for an account key for a person who chose this device only', async () => {
        vi.mocked(getPersistenceMode).mockResolvedValue('local' as PersistenceMode);
        await open('needs_setup');
        expect(loadAccountKey).not.toHaveBeenCalled();
    });

    it('is reset together with the account key', async () => {
        vi.mocked(loadAccountKey).mockResolvedValue({ state: 'ready', key, mode: 'managed' });
        const result = await open('unlocked');
        await act(() => result.current.resetVault());
        expect(deleteAccountKey).toHaveBeenCalledWith('me');
        expect(result.current.status).toBe('needs_setup');
    });
});

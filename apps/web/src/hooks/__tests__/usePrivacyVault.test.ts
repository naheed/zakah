import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';

vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: null }) }));
vi.mock('@/integrations/supabase/runtimeClient', () => ({ supabase: {} }));
vi.mock('@/lib/CryptoService', () => ({
    vault: { restoreFromCache: vi.fn(async () => false), setRawKey: vi.fn(async () => {}) },
    generateDEK: vi.fn(async () => ({ type: 'secret' })),
    generateRecoveryPhrase: vi.fn(() => 'test phrase'),
    wrapDEK: vi.fn(async () => 'wrapped-key'),
    unwrapDEK: vi.fn(),
    cacheDEK: vi.fn(),
    getCachedDEK: vi.fn(),
    clearCachedDEK: vi.fn(),
    getLocalWrappedDEK: vi.fn(async () => null),
    storeLocalWrappedDEK: vi.fn(async () => {}),
    getPersistenceMode: vi.fn(async () => null),
    setPersistenceMode: vi.fn(async () => {}),
    clearVault: vi.fn(),
}));

import { usePrivacyVault } from '../usePrivacyVault';
import { vault, generateRecoveryPhrase, setPersistenceMode, storeLocalWrappedDEK, cacheDEK } from '@/lib/CryptoService';

describe('privacy vault setup', () => {
    beforeEach(() => vi.clearAllMocks());
    afterEach(() => vi.restoreAllMocks());

    it('does not commit keys or a storage preference when phrase generation fails', async () => {
        vi.mocked(generateRecoveryPhrase).mockImplementationOnce(() => { throw new Error('generation failed'); });
        const { result } = renderHook(() => usePrivacyVault());
        await waitFor(() => expect(result.current.status).toBe('needs_setup'));
        await act(async () => {
            await expect(result.current.initializeVault('local')).rejects.toThrow('generation failed');
        });
        expect(setPersistenceMode).not.toHaveBeenCalled();
        expect(cacheDEK).not.toHaveBeenCalled();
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
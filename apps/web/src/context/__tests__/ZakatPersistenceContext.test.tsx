import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, renderHook, waitFor, act } from '@testing-library/react';

vi.mock('@/lib/unifiedEncryption', () => ({
    encryptData: vi.fn().mockResolvedValue('encrypted-test-data'),
    decryptData: vi.fn().mockResolvedValue(null),
    isVaultEncrypted: () => false,
    shouldUpgradeToVault: () => false,
    reEncryptWithVault: vi.fn(),
}));
vi.mock('@/lib/sessionEncryption', () => ({
    isSessionEncrypted: () => false,
    deobfuscateLegacy: () => null,
}));

import { ZakatPersistenceProvider, useZakatPersistence } from '../ZakatPersistenceContext';

// A second URL reproduces the separate module instances seen during a live update.
const updatedModulePath = '../ZakatPersistenceContext.tsx?updated-consumer';

describe('calculator context identity', () => {
    beforeEach(() => {
        cleanup();
        localStorage.clear();
    });

    it('shares the provider with a separately loaded consumer and preserves updates', async () => {
        const updatedModule: typeof import('../ZakatPersistenceContext') = await import(updatedModulePath);
        const { result } = renderHook(() => ({
            original: useZakatPersistence(),
            updated: updatedModule.useZakatPersistence(),
        }), { wrapper: ZakatPersistenceProvider });
        await waitFor(() => expect(result.current.updated.isLoaded).toBe(true));
        expect(result.current.updated).toBe(result.current.original);
        act(() => result.current.updated.updateFormData({ madhab: 'hanafi' }));
        expect(result.current.original.formData.madhab).toBe('hanafi');
    });

    it('shares the context when the provider is separately loaded', async () => {
        const updatedModule: typeof import('../ZakatPersistenceContext') = await import(updatedModulePath);
        const { result } = renderHook(() => useZakatPersistence(), {
            wrapper: updatedModule.ZakatPersistenceProvider,
        });
        await waitFor(() => expect(result.current.isLoaded).toBe(true));
        act(() => result.current.setStepIndex(2));
        expect(result.current.stepIndex).toBe(2);
    });
});

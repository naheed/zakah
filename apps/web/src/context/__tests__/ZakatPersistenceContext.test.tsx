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

import { getActiveSteps } from '@/lib/wizardSteps';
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

    it('adds a late answer from a bank to what the person changed meanwhile, and stays on their page', async () => {
        const { result } = renderHook(() => useZakatPersistence(), { wrapper: ZakatPersistenceProvider });
        await waitFor(() => expect(result.current.isLoaded).toBe(true));
        const statement = (institutionName: string, extractedData: object) => ({ institutionName, accountName: 'A', accountId: '1', fileName: '', summary: '', mimeType: '', currency: 'USD', extractedData });
        act(() => { result.current.addStatements([statement('Old', { checkingAccounts: 100 })]); });
        const { addStatements } = result.current; // What a page holds when it asks the bank

        act(() => {
            result.current.updateFormData({ checkingAccounts: 700, hasCrypto: true });
            result.current.setDocuments([]);
        });
        const page = () => getActiveSteps(result.current.formData)[result.current.stepIndex].id;
        act(() => result.current.setStepIndex(getActiveSteps(result.current.formData).findIndex(({ id }) => id === 'crypto')));

        act(() => { addStatements([statement('Bank', { savingsAccounts: 50, passiveInvestmentsValue: 5 })]); });
        expect(result.current.formData).toMatchObject({ checkingAccounts: 700, savingsAccounts: 50, passiveInvestmentsValue: 5 });
        expect(result.current.uploadedDocuments.map(({ institutionName }) => institutionName)).toEqual(['Bank']);
        expect(page()).toBe('crypto');
    });
});

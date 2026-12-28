import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';

const mocks = vi.hoisted(() => ({
    toast: vi.fn(),
    decryptVault: vi.fn(),
    decryptSession: vi.fn(),
    encrypt: vi.fn(),
    decrypt: vi.fn(),
}));
vi.mock('../useAuth', () => ({ useAuth: () => ({ user: null, loading: false }) }));
vi.mock('../use-toast', () => ({ useToast: () => ({ toast: mocks.toast }) }));
vi.mock('../useEncryptionKeys', () => ({
    useEncryptionKeys: () => ({ isReady: false, encrypt: mocks.encrypt, decrypt: mocks.decrypt }),
}));
vi.mock('../useNisab', () => ({ useNisab: () => ({ data: null }) }));
vi.mock('@/integrations/supabase/runtimeClient', () => ({ supabase: {} }));
vi.mock('@/lib/CryptoService', () => ({
    vault: { isUnlocked: true, decrypt: mocks.decryptVault },
}));
vi.mock('@/lib/sessionEncryption', () => ({
    isSessionEncrypted: (value: string) => value.startsWith('v2:'),
    decryptSession: mocks.decryptSession,
    encryptSession: vi.fn(),
}));
vi.mock('@zakatflow/core', async (importOriginal) => ({
    ...await importOriginal<typeof import('@zakatflow/core')>(),
    calculateZakat: vi.fn(),
}));

import { useSavedCalculations } from '../useSavedCalculations';

const record = {
    id: 'test-report', name: 'Test report', formData: { madhab: 'hanafi' },
    zakatDue: 100, isAboveNisab: true, yearType: 'gregorian', yearValue: 2026,
    createdAt: '2026-12-24T00:00:00Z', updatedAt: '2026-12-24T00:00:00Z',
};

describe('guest history encryption formats', () => {
    beforeEach(() => {
        localStorage.clear();
        vi.clearAllMocks();
        mocks.decryptVault.mockResolvedValue(JSON.stringify(record));
        mocks.decryptSession.mockResolvedValue(record);
    });

    it.each(['vault:encrypted-record', 'v2:encrypted-record'])(
        'loads %s without rewriting the stored record', async (encrypted) => {
            const stored = JSON.stringify([encrypted]);
            localStorage.setItem('zakat-guest-history', stored);
            const { result } = renderHook(() => useSavedCalculations());
            await waitFor(() => expect(result.current.canSave).toBe(true));
            expect(result.current.calculations).toHaveLength(1);
            expect(result.current.calculations[0]).toMatchObject({
                id: record.id, name: record.name, zakat_due: 100, form_data: record.formData,
            });
            if (encrypted.startsWith('vault:')) {
                expect(mocks.decryptVault).toHaveBeenCalledWith('encrypted-record');
                expect(mocks.decryptSession).not.toHaveBeenCalled();
            } else {
                expect(mocks.decryptSession).toHaveBeenCalledWith(encrypted);
            }
            expect(localStorage.getItem('zakat-guest-history')).toBe(stored);
        }
    );
});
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

import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { invoke, toast } = vi.hoisted(() => ({ invoke: vi.fn(), toast: { error: vi.fn(), info: vi.fn() } }));
vi.mock('@/integrations/supabase/runtimeClient', () => ({ supabase: { functions: { invoke } } }));
vi.mock('sonner', () => ({ toast }));

import { useDocumentParser } from '../useDocumentParser';

const pdf = (name: string) => new File(['%PDF-1.4'], name, { type: 'application/pdf' });
/** The shape returned by supabase/functions/parse-financial-document */
const statement = (accountType: string, lineItems: [string, number][]) => ({
    data: {
        success: true,
        accountType,
        lineItems: lineItems.map(([inferredCategory, amount]) => ({ description: 'Holding', inferredCategory, amount })),
        extractedData: {},
    },
    error: null,
});
const parse = async (...files: File[]) => {
    const { result } = renderHook(() => useDocumentParser());
    let parsed: Awaited<ReturnType<typeof result.current.parseDocuments>> = null;
    await act(async () => { parsed = await result.current.parseDocuments(files); });
    return parsed;
};

describe('useDocumentParser', () => {
    beforeEach(() => vi.clearAllMocks());

    it('sends the fields the server requires, and not the file name', async () => {
        invoke.mockResolvedValue(statement('CHECKING', [['CASH_CHECKING', 1]]));
        await parse(pdf('chase.pdf'));
        expect(invoke).toHaveBeenCalledWith('parse-financial-document', {
            body: { documentBase64: btoa('%PDF-1.4'), documentType: 'financial statement', mimeType: 'application/pdf', extractionType: 'financial_statement' },
        });
    });

    it('adds up every statement, including HSAs, REITs and staked crypto', async () => {
        invoke
            .mockResolvedValueOnce(statement('BROKERAGE', [['INVESTMENT_STOCK', 100], ['INVESTMENT_REIT', 20], ['CASH_SAVINGS', 3]]))
            .mockResolvedValueOnce(statement('HSA', [['INVESTMENT_STOCK', 50]]))
            .mockResolvedValueOnce(statement('CRYPTO_WALLET', [['CRYPTO_STAKED', 7]]));
        expect(await parse(pdf('a.pdf'), pdf('b.pdf'), pdf('c.pdf'))).toEqual({
            passiveInvestmentsValue: 100, reitsValue: 20, savingsAccounts: 3, hsaBalance: 50, stakedAssets: 7,
        });
    });

    it('keeps bonds apart from stocks and adds them up across statements', async () => {
        invoke
            .mockResolvedValueOnce(statement('BROKERAGE', [['INVESTMENT_STOCK', 100], ['INVESTMENT_BOND', 30]]))
            .mockResolvedValueOnce(statement('BROKERAGE', [['INVESTMENT_BOND', 12]]));
        expect(await parse(pdf('a.pdf'), pdf('b.pdf'))).toEqual({ passiveInvestmentsValue: 100, investmentFunds: { fixed_income: 42 } });
    });

    it('does not report success when no statement could be read', async () => {
        invoke.mockResolvedValue({ data: null, error: new Error('400') });
        expect(await parse(pdf('a.pdf'))).toBeNull();
        expect(toast.error).toHaveBeenCalled();
    });

    it('keeps the statements that worked when another fails', async () => {
        invoke.mockResolvedValueOnce({ data: { error: 'Unreadable' }, error: null }).mockResolvedValueOnce(statement('SAVINGS', [['CASH_SAVINGS', 9]]));
        expect(await parse(pdf('a.pdf'), pdf('b.pdf'))).toEqual({ savingsAccounts: 9 });
        expect(toast.error).toHaveBeenCalledTimes(1);
    });
});

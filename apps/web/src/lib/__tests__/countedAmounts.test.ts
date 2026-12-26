import { describe, expect, it } from 'vitest';
import { defaultFormData } from '@zakatflow/core';
import { getCountedAmount, isFieldUsed } from '../countedAmounts';

describe('which amounts a method uses', () => {
    // The mortgage is more than the amounts we try, so it must not hide them
    const data = { ...defaultFormData, madhab: 'hanafi' as const, monthlyMortgage: 1_000 };

    it.each(['checkingAccounts', 'savingsAccounts', 'cashOnHand'] as const)('%s counts, also with a large debt and nothing else', (field) => {
        expect(isFieldUsed(data, field)).toBe(true);
        expect(getCountedAmount(data, field, 5_000)).toBe(5_000);
    });
});

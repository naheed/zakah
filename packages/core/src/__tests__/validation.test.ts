/* Copyright (C) 2026 ZakatFlow · AGPL-3.0-or-later */
import { describe, expect, it } from 'vitest';
import { calculateZakat, defaultFormData, readFormData, type ZakatFormData } from '../index';

const zakat = (data: Partial<ZakatFormData>) => calculateZakat({ ...defaultFormData, madhab: 'maliki', cashOnHand: 50_000, ...data });

describe('a number that cannot be right', () => {
    it.each([
        ['a negative amount', { savingsAccounts: -1_000 }, 'savingsAccounts', {}],
        ['a negative debt', { creditCardBalance: -1_000 }, 'creditCardBalance', {}],
        ['an amount that is not a number', { savingsAccounts: NaN }, 'savingsAccounts', {}],
        ['an endless amount', { savingsAccounts: Infinity }, 'savingsAccounts', {}],
        ['a text', { savingsAccounts: '1000' as unknown as number }, 'savingsAccounts', {}],
        ['a tax rate below 0', { fourOhOneKVestedBalance: 50_000, estimatedTaxRate: -1 }, 'estimatedTaxRate', { fourOhOneKVestedBalance: 50_000 }],
        ['a tax rate above 100%', { fourOhOneKVestedBalance: 50_000, estimatedTaxRate: 25 }, 'estimatedTaxRate', { fourOhOneKVestedBalance: 50_000 }],
        ['a purification above 100%', { dividends: 1_000, dividendPurificationPercent: 200 }, 'dividendPurificationPercent', { dividends: 1_000 }],
        ['a negative amount in a fund', { pensionFunds: { gold: 500, equity: -1 } }, 'pensionFunds', { pensionFunds: { gold: 500 } }],
        ['a list that is not one', { investmentFunds: null as never }, 'investmentFunds', {}],
    ])('%s counts as its default, and the result names it', (_, wrong, field, without) => {
        const { invalidFields, ...result } = zakat(wrong as Partial<ZakatFormData>);
        expect(invalidFields).toEqual([field]);
        expect(result).toEqual(zakat(without));
    });

    it('is not named when everything is right', () => {
        expect(zakat({ estimatedTaxRate: 1, dividendPurificationPercent: 100, retirementWithdrawalLimit: 0 })).not.toHaveProperty('invalidFields');
    });
});

describe('readFormData', () => {
    const form = { cashOnHand: 5, madhab: 'hanafi', nisabStandard: 'gold', hasCrypto: true, country: 'US', pensionFunds: { gold: 1 }, countryAccounts: { 'uk.isa': 2 }, badDebtYears: 2 };

    it('keeps a valid form, and leaves out what it does not know', () => {
        expect(readFormData({ ...form, somethingNew: { a: 1 } })).toEqual(form);
        expect(readFormData(JSON.parse(JSON.stringify(defaultFormData)))).toEqual(defaultFormData);
    });

    it.each([
        [null], [[]], ['text'], [{ cashOnHand: '5' }], [{ cashOnHand: -5 }], [{ cashOnHand: { toString: 1 } }], [{ hasCrypto: 1 }], [{ madhab: 'constructor' }],
        [{ nisabStandard: 'copper' }], [{ currency: 5 }], [{ estimatedTaxRate: 2 }], [{ pensionFunds: { stones: 1 } }], [{ pensionFunds: [1] }], [{ householdMembers: 'me' }],
    ])('refuses %j', (input) => {
        expect(() => readFormData(input)).toThrow();
    });
});

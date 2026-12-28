/* Copyright (C) 2026 ZakatFlow · AGPL-3.0-or-later */
import { describe, expect, it } from 'vitest';
import { calculateZakat, defaultFormData, formatCurrency, GOLD_PRICE_PER_OUNCE } from '@zakatflow/core';
import { getMetalPrices, getSubtotalNote, hasAmounts, toDollars } from '../region';

const row = { gold_price: 3000, silver_price: 40, meta: { gbp: { gold_price: 2400, silver_price: 32 } } };

describe('prices by currency', () => {
    it('gives dollars, pounds, and marks fallback prices', () => {
        expect(getMetalPrices(row, 'USD')).toEqual({ gold: 3000, silver: 40, isLive: true });
        expect(getMetalPrices(row, 'GBP')).toEqual({ gold: 2400, silver: 32, isLive: true });
        expect(getMetalPrices(null, 'USD')).toMatchObject({ gold: GOLD_PRICE_PER_OUNCE, isLive: false });
    });

    it('never uses a dollar price for pounds', () => {
        const old = getMetalPrices({ gold_price: 3000, silver_price: 40, meta: null }, 'GBP');
        expect(old.isLive).toBe(false);
        expect(old.gold).not.toBe(3000);
    });

    it('converts usage totals to dollars', () => {
        expect(toDollars(800, row, 'GBP')).toBe(1000);
        expect(toDollars(800, row, 'USD')).toBe(800);
    });
});

describe('hasAmounts', () => {
    it('ignores settings and sees pensions', () => {
        expect(hasAmounts(defaultFormData)).toBe(false);
        expect(hasAmounts({ ...defaultFormData, cashOnHand: 5 })).toBe(true);
        expect(hasAmounts({ ...defaultFormData, pensionFunds: { equity: 5 } })).toBe(true);
        expect(hasAmounts({ ...defaultFormData, investmentFunds: { fixed_income: 5 } })).toBe(true);
    });
});

describe('getSubtotalNote', () => {
    const data = { ...defaultFormData, currency: 'GBP', pensionFunds: { equity: 60000, shariah: 10000 } };
    const note = (madhab: 'hanafi' | 'uk_nzf') => getSubtotalNote(calculateZakat({ ...data, madhab }), data, amount => formatCurrency(amount, 'GBP'));

    it('names the amount left out, only when something is left out', () => {
        expect(note('hanafi')).toContain('£70,000');
        expect(note('uk_nzf')).toBeNull();
    });

    it('names each thing that is left out', () => {
        const say = (updates: object) => {
            const form = { ...defaultFormData, ...updates };
            return getSubtotalNote(calculateZakat(form), form, amount => formatCurrency(amount, form.currency));
        };
        expect(say({ madhab: 'uk_nzf', educationSavings: 40_000 })).toBe('This is a subtotal. It leaves out $40,000 in your 529 college savings plan, because the chosen method has no rule for it.');
        expect(say({ madhab: 'uk_nzf', educationSavings: 40_000, currency: 'GBP', pensionFunds: { equity: 5 } })).not.toContain('pension');
        expect(say({ madhab: 'hanafi', educationSavings: 40_000, currency: 'GBP', pensionFunds: { equity: 5 } })).not.toContain('529');
    });
});

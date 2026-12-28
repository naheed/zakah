/* Copyright (C) 2026 ZakatFlow · AGPL-3.0-or-later */
import { expect, it } from 'vitest';
import { defaultFormData } from '@zakatflow/core';
import { hasSameAnswers, priceSourceOf, readReportPrices } from '../reportPrices';

const form = { ...defaultFormData, checkingAccounts: 600 };

it('compares answers, not the order or absence of fields', () => {
    const { age: _age, ...withoutAge } = form;
    expect(hasSameAnswers(form, Object.fromEntries(Object.entries(withoutAge).reverse()) as typeof form)).toBe(true);
    expect(hasSameAnswers({ ...form, pensionFunds: { equity: 1, bonds: 2 } } as never, { ...form, pensionFunds: { bonds: 2, equity: 1 } } as never)).toBe(true);
    expect(hasSameAnswers(form, { ...form, checkingAccounts: 601 })).toBe(false);
    expect(hasSameAnswers(form, { ...form, madhab: 'hanafi' })).toBe(false);
});

it("uses the report's own prices, or else the day it was last saved", () => {
    const prices = { gold: 3000, silver: 30, currency: 'USD', asOf: '2026-03-01' };
    expect(priceSourceOf({ prices, updated_at: '2026-05-01T00:00:00Z' })).toBe(prices);
    expect(priceSourceOf({ updated_at: '2026-03-02T23:30:00Z' })).toEqual({ day: '2026-03-02' });
    expect(priceSourceOf({})).toBeUndefined();
});

it('reads the prices in a report link, and ignores missing or unusable ones', () => {
    const prices = { gold: 4000, silver: 40, asOf: '2026-12-28', currency: 'USD' };
    expect(readReportPrices({ ...prices, extra: 1 })).toEqual(prices);
    for (const bad of [undefined, null, 'x', { ...prices, gold: 0 }, { ...prices, silver: '40' }, { ...prices, asOf: null }, { ...prices, asOf: '2026-99-99' }, { ...prices, currency: 1 }]) {
        expect(readReportPrices(bad)).toBeUndefined();
    }
});

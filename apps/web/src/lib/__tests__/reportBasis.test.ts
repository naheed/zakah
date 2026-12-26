/* Copyright (C) 2026 ZakatFlow · AGPL-3.0-or-later */
import { expect, it } from 'vitest';
import { describeReportBasis } from '../reportBasis';

const prices = { gold: 4000, silver: 50.5, currency: 'USD', asOf: '2026-12-26' };

it('names the method and the prices of a report', () => {
    expect(describeReportBasis({ madhab: 'hanafi' }, prices)).toBe('Method: Hanafi. Gold $4,000.00 and silver $50.50 per ounce on December 26, 2026.');
    expect(describeReportBasis({ madhab: 'uk_nzf' }, { ...prices, currency: 'GBP' })).toContain('Gold £4,000.00');
});

it('says when the prices were approximate, and leaves them out when they are not known', () => {
    expect(describeReportBasis({ madhab: 'hanafi' }, { ...prices, asOf: null })).toMatch(/per ounce, approximate\.$/);
    expect(describeReportBasis({ madhab: 'hanafi' })).toBe('Method: Hanafi.');
});

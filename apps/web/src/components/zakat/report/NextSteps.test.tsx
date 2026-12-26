import { describe, expect, it } from 'vitest';
import { formatHijri, parseDay, toDay } from '@zakatflow/core';
import { getNextZakatDate } from './NextSteps';

describe('the next Zakat date', () => {
    const today = parseDay('2026-12-26');

    it('is a year later by the solar calendar', () => {
        expect(toDay(getNextZakatDate('solar', today))).toBe('2027-12-26');
    });

    it('is the same day of the next Hijri year by the lunar calendar', () => {
        const next = getNextZakatDate('lunar', today);
        const [day, year] = [formatHijri(today), formatHijri(next)].map(text => text.replace(/\d{4}/, ''));
        expect(year).toBe(day);
        const days = Math.round((next.getTime() - today.getTime()) / 86_400_000);
        expect([353, 354, 355, 356]).toContain(days);
    });
});

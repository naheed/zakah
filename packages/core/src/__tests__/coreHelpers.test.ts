import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
    ASSET_CATEGORIES, DEFAULT_CONFIG, DifferenceEngine, MADHAB_RULES, ZAKAT_PRESETS,
    calculateEnhancedAssetBreakdown, calculateTotalAssets, calculateZakat, defaultFormData, formatCount, formatHijri, formatLargeNumber,
    fromHijri, getAssetRuleExplanations, getCategoryById, getDaysInHijriMonth, loadMethodologyConfig, mergeConfig, parseMathExpression,
    addYears, parseDay, toDay, toHijri, validateConfig, type ZakatFormData, type ZakatMethodologyConfig,
} from '../index';
import { MADHABS } from './methodologyRulebook';

const withConfig = (id: string, edit: (config: ZakatMethodologyConfig) => void) => {
    const config = structuredClone(ZAKAT_PRESETS[id]);
    edit(config);
    return config;
};
const form = (overrides: Partial<ZakatFormData>): ZakatFormData => ({ ...defaultFormData, ...overrides });

describe('settings no built-in methodology uses', () => {
    const itemized = (data: ZakatFormData, config: ZakatMethodologyConfig, key: 'crypto' | 'retirement' | 'debtOwedToYou') =>
        calculateEnhancedAssetBreakdown(data, 0, config)[key].zakatableAmount;

    it('never counts a negative amount when tax and penalty pass 100%', () => {
        const data = form({ traditionalIRABalance: 1000, estimatedTaxRate: 0.95 });
        expect(calculateTotalAssets(data, ZAKAT_PRESETS.maliki)).toBe(0);
    });

    it('counts staking rewards at the rewards rate', () => {
        for (const vested_only of [true, false]) {
            const config = withConfig('hanafi', c => { c.assets.crypto.staking = { ...c.assets.crypto.staking, vested_only, rewards_rate: 0.5 }; });
            const data = form({ hasCrypto: true, stakedRewardsVested: 1000 });
            expect(calculateTotalAssets(data, config)).toBe(500);
            expect(itemized(data, config, 'crypto')).toBe(500);
        }
    });

    it('counts Roth earnings in full when they do not follow the traditional rule', () => {
        const config = withConfig('bradford', c => { c.assets.retirement.roth_earnings_follow_traditional = false; });
        const data = form({ rothIRAEarnings: 1000 });
        expect(calculateTotalAssets(data, config)).toBe(1000);
        expect(itemized(data, config, 'retirement')).toBe(1000);
    });

    it('counts recovered debts at the yearly rate when they are not assessed on recovery', () => {
        const config = withConfig('hanafi', c => {
            c.assets.debts_owed_to_user = { ...c.assets.debts_owed_to_user, bad_debt_on_recovery: false, bad_debt_rate: 0.4 };
        });
        const data = form({ hasDebtOwedToYou: true, badDebtRecovered: 1000 });
        expect(calculateTotalAssets(data, config)).toBe(400);
        expect(itemized(data, config, 'debtOwedToYou')).toBe(400);
    });

    it('lets debts reduce rental income taxed at its own rate', () => {
        const data = form({ madhab: 'qaradawi', hasRealEstate: true, rentalPropertyIncome: 20000, unpaidBills: 5000 });
        expect(calculateZakat(data, 20, 2000).zakatDue).toBeCloseTo(2000);
    });
});

describe('loading a methodology', () => {
    afterEach(() => vi.restoreAllMocks());

    it.each(Object.entries(ZAKAT_PRESETS))('accepts the built-in %s methodology', (_, config) => {
        expect(validateConfig(config)).toEqual({ isValid: true, errors: [] });
        expect(loadMethodologyConfig(config)).toMatchObject({ isFallback: false, errors: [], config: { meta: { id: config.meta.id } } });
    });

    it('falls back to the default and says what is wrong', () => {
        vi.spyOn(console, 'warn').mockImplementation(() => undefined);
        const broken = { ...ZAKAT_PRESETS.hanafi, thresholds: { ...ZAKAT_PRESETS.hanafi.thresholds, zakat_rate: 'a lot' } };
        const result = loadMethodologyConfig(broken);
        expect(result.isFallback).toBe(true);
        expect(result.config).toBe(DEFAULT_CONFIG);
        expect(result.errors.join()).toContain('thresholds.zakat_rate');
        expect(validateConfig(broken).errors).toEqual(result.errors);
    });

    it('merges overrides over a base without changing the base', () => {
        const before = structuredClone(ZAKAT_PRESETS.hanafi);
        const merged = mergeConfig(ZAKAT_PRESETS.hanafi, { liabilities: ZAKAT_PRESETS.shafii.liabilities });
        expect(merged.liabilities).toEqual(ZAKAT_PRESETS.shafii.liabilities);
        expect(merged.assets).toEqual(before.assets);
        expect(ZAKAT_PRESETS.hanafi).toEqual(before);
    });
});

describe('describing a methodology', () => {
    it.each(MADHABS)('takes the name and rate of %s from its preset', (madhab) => {
        const { meta, assets: { investments: { passive_investments: passive } } } = ZAKAT_PRESETS[madhab];
        expect(MADHAB_RULES[madhab]).toEqual({
            name: madhab, displayName: meta.name, description: meta.description,
            passiveInvestmentRate: ['income_only', 'upon_sale'].includes(passive.treatment) ? 0 : passive.rate,
        });
    });

    it('says what a methodology leaves out of a category, instead of 100%', () => {
        expect(getAssetRuleExplanations('bradford')).toMatchObject({
            crypto: { ruling: 'Mixed', sub: 'Digital Currency & Tokens (Liquidity Pools Exempt)' },
            realEstate: { ruling: 'Mixed', sub: 'Trade Goods & Inventory (Undeveloped Land Exempt)' },
        });
        expect(getAssetRuleExplanations('maliki').debtOwedToYou).toEqual({ ruling: 'Mixed', sub: 'Strong/Collectible Debts (Loans Not Yet Repaid Exempt)' });
        expect(getAssetRuleExplanations('uk_nzf').business).toEqual({ ruling: 'Mixed', sub: 'Cash, Receivables & Inventory (Service Receivables Exempt)' });
        for (const category of ['liquidAssets', 'crypto', 'realEstate', 'business', 'debtOwedToYou', 'trusts', 'illiquidAssets'] as const) {
            expect(getAssetRuleExplanations('hanafi')[category].ruling, category).toBe('100%');
        }
    });

    it.each([
        [{}, 'Exempt'],
        [{ isOver59Half: true }, '30%'],
        [{ age: 62 }, '30%'],
        [{ isOver59Half: true, isFirstRetirementAccessYear: true }, 'Accessible'],
    ])('tells a Bradford user with %o that retirement savings are: %s', (person, ruling) => {
        expect(getAssetRuleExplanations('bradford', form(person)).retirement.ruling).toBe(ruling);
    });

    it('finds no differences between a methodology and itself, and the right ones between two', () => {
        const differing = (a: string, b: string) => DifferenceEngine.compare(ZAKAT_PRESETS[a], ZAKAT_PRESETS[b])
            .filter(({ isDifferent }) => isDifferent).map(({ category }) => category);
        for (const madhab of MADHABS) expect(differing(madhab, madhab)).toEqual([]);
        expect(differing('bradford', 'hanafi')).toEqual(['Retirement', 'Investments', 'Debt']);
        expect(differing('hanafi', 'shafii')).toEqual(['Jewelry', 'Investments', 'Debt']);
        for (const { verdictA, verdictB, isDifferent } of DifferenceEngine.compare(ZAKAT_PRESETS.amja, ZAKAT_PRESETS.tahir_anwar)) {
            expect(verdictA !== verdictB).toBe(isDifferent);
        }
    });

    it('has one entry per upload category', () => {
        const ids = ASSET_CATEGORIES.map(({ id }) => id);
        expect(new Set(ids).size).toBe(ids.length);
        for (const id of ids) expect(getCategoryById(id)?.id).toBe(id);
    });
});

describe('typed amounts', () => {
    it.each([
        ['1000', 1000], ['1000 + 500', 1500], ['2 * (300 + 50)', 700], ['100 / 4', 25], ['12.5', 12.5], ['', 0], ['abc', 0], ['1 +', 0], ['   ', 0], ['"a" || "b"', 0], ['5 / 0', 0], ['0 / 0', 0],
        ['10 - 4 - 3', 3], ['100 / 10 / 2', 5], ['2 + 3 * 4', 14], ['5 * -2', -10], ['5 - -2', 7], ['-(1 + 2)', -3], ['.5', 0.5], ['5.', 5], ['((2))', 2],
        ['1.2.3', 0], ['.', 0], ['1 000', 0], ['2(3)', 0], ['(1', 0], ['1)', 0], ['()', 0], ['2 */ 3', 0], ['sqrt(4)', 0], ['constructor', 0], ['(', 0],
    ])('reads %j as %d', (text, value) => expect(parseMathExpression(text)).toBe(value));

    it('reads very deep brackets as 0 instead of failing', () => expect(parseMathExpression('('.repeat(100_000))).toBe(0));
});

describe('Hijri dates', () => {
    it.each([
        ['2024-07-07', 1, 0, 1446], ['2025-03-01', 1, 8, 1446], ['2026-06-16', 1, 0, 1448],
    ])('%s', (iso, day, month, year) => {
        const date = new Date(`${iso}T12:00:00`);
        expect(toHijri(date)).toEqual({ day, month, year });
    });

    it('converts back to within two days, for every month of 30 years', () => {
        for (let year = 1430; year < 1460; year++) {
            for (let month = 0; month < 12; month++) {
                const back = fromHijri(10, month, year);
                back.setHours(12);
                const hijri = toHijri(back);
                expect(hijri).toMatchObject({ month, year });
                expect(Math.abs(hijri.day - 10)).toBeLessThanOrEqual(2);
            }
        }
    });

    it('rejects impossible dates', () => {
        expect(() => fromHijri(1, 12, 1446)).toThrow();
        expect(() => fromHijri(31, 0, 1446)).toThrow();
        expect(() => fromHijri(0, 0, 1446)).toThrow();
        expect(() => fromHijri(1, -1, 1446)).toThrow();
        // The first and last day of a month are possible
        expect(toHijri(fromHijri(1, 8, 1446))).toMatchObject({ year: 1446 });
        expect(toHijri(fromHijri(30, 8, 1446))).toMatchObject({ year: 1446 });
    });

    it('has years of 354 or 355 days, with 11 leap years in every 30', () => {
        const lengths = Array.from({ length: 30 }, (_, i) =>
            Array.from({ length: 12 }, (_, month) => getDaysInHijriMonth(month, 1441 + i)).reduce((a, b) => a + b));
        expect(lengths.filter(days => days === 355)).toHaveLength(11);
        expect(lengths.filter(days => days === 354)).toHaveLength(19);
    });

    it('writes the month name and era once', () => {
        expect(formatHijri(new Date('2025-03-01T12:00:00'))).toMatch(/^Ramadan 1, 1446 AH$/);
    });
});

describe.each(['America/Los_Angeles', 'America/New_York', 'UTC', 'Asia/Karachi', 'Pacific/Auckland'])('stored days in %s', (zone) => {
    beforeEach(() => { vi.stubEnv('TZ', zone); });
    afterEach(() => { vi.useRealTimers(); vi.unstubAllEnvs(); });

    it('are the same day when they are shown', async () => {
        vi.resetModules(); // The formatter is kept, with the zone it was made in
        const { formatHijri } = await import('../dateUtils');
        expect(parseDay('2026-03-15').toLocaleDateString('en-US')).toBe('3/15/2026');
        expect(formatHijri('2025-03-01')).toBe('Ramadan 1, 1446 AH');
        for (let i = 0; i < 400; i++) {
            const day = new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10);
            expect(toDay(parseDay(day))).toBe(day);
        }
        // A moment in time keeps its time
        expect(parseDay('2026-03-15T20:00:00Z').getTime()).toBe(Date.UTC(2026, 2, 15, 20));
    });

    it('call it today until midnight where the person is', () => {
        vi.useFakeTimers({ toFake: ['Date'] });
        for (const hour of [0, 12, 23]) {
            vi.setSystemTime(new Date(2026, 2, 15, hour, 30));
            expect(toDay()).toBe('2026-03-15');
        }
    });

    it('move a whole year, also across the clock change and a leap day', () => {
        expect(addYears('2026-03-08', 1)).toBe('2027-03-08');
        expect(addYears('2026-03-09', 1)).toBe('2027-03-09');
        expect(addYears('2026-11-01', -1)).toBe('2025-11-01');
        expect(addYears('2028-02-29', 1)).toBe('2029-03-01');
    });

    it('keep the Hijri date that was picked', () => {
        for (let month = 0; month < 12; month++) {
            for (const day of [1, 15, 29]) {
                expect(toHijri(parseDay(toDay(fromHijri(day, month, 1447))))).toEqual({ day, month, year: 1447 });
            }
        }
    });
});

describe('short numbers', () => {
    it.each([[950, '$950'], [1_000, '$1K+'], [1_000_000, '$1.0M+'], [1_000_000_000, '$1.0B+'], [45000, '$45K+'], [1_200_000, '$1.2M+'], [3_400_000_000, '$3.4B+']])('%d as %s', (value, text) => {
        expect(formatLargeNumber(value)).toBe(text);
    });
    it.each([[950, '950'], [1_000, '1.0K+'], [1_000_000, '1.0M+'], [4500, '4.5K+'], [1_200_000, '1.2M+']])('count %d as %s', (value, text) => expect(formatCount(value)).toBe(text));
});

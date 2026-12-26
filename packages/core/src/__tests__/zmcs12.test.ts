import { describe, expect, it } from 'vitest';
import {
    FUND_TYPES, ZAKAT_PRESETS, calculateZakat, defaultFormData, validateConfig,
    type FundType, type Madhab, type ZakatFormData, type ZakatMethodologyConfig,
} from '../index';

/** The methodologies that predate v1.2.0. uk_nzf uses its fields, and has its own tests. */
const PRESETS = (Object.keys(ZAKAT_PRESETS) as Madhab[]).filter((id) => id !== 'uk_nzf');
const SHARES: Record<FundType, number> = { equity: 0.27, shariah: 0.26, property: 0.15, mixed: 0.5, fixed_income: 1, gold: 0.9 };

/** A made-up methodology that uses every field added in v1.2.0. */
function fundConfig(): ZakatMethodologyConfig {
    const config = structuredClone(ZAKAT_PRESETS.hanafi);
    config.assets.retirement = {
        ...config.assets.retirement, zakatability: 'underlying_assets', fund_rates: SHARES, unspecified_fund_rate: 0.4,
    };
    config.assets.investments.fund_rates = { fixed_income: 1, gold: 1 };
    config.assets.investments.passive_investments = { rate: 0.25, treatment: 'underlying_assets' };
    config.assets.business.service_receivables_rate = 0;
    return config;
}

function run(data: Partial<ZakatFormData>, config?: ZakatMethodologyConfig) {
    const result = calculateZakat({ ...defaultFormData, ...data }, 40, 3600, config);
    const { liabilities, exempt, ...groups } = result.enhancedBreakdown;
    expect(Object.values(groups).reduce((sum, group) => sum + group.zakatableAmount, 0)).toBeCloseTo(result.totalAssets, 6);
    return result;
}

describe('a methodology with the v1.2.0 fields', () => {
    it.each(FUND_TYPES)('counts its share of a %s pension at any age, tax and withdrawal rule', (type) => {
        for (const access of [{}, { isOver59Half: true }, { estimatedTaxRate: 0.4 }, { retirementWithdrawalAllowed: false }]) {
            const result = run({ pensionFunds: { [type]: 10_000 }, ...access }, fundConfig());
            expect(result.totalAssets).toBeCloseTo(10_000 * SHARES[type], 6);
            expect(result.unassessedAssets).toBeUndefined();
        }
    });

    it('adds pensions of different types', () => {
        expect(run({ pensionFunds: { equity: 10_000, fixed_income: 1_000 } }, fundConfig()).totalAssets).toBeCloseTo(3_700, 6);
    });

    it('uses the unspecified rate for a type without one, and for US accounts', () => {
        const config = fundConfig();
        config.assets.retirement.fund_rates = { equity: 0.27 };
        expect(run({ pensionFunds: { mixed: 10_000 } }, config).totalAssets).toBeCloseTo(4_000, 6);
        expect(run({ fourOhOneKVestedBalance: 10_000 }, config).totalAssets).toBeCloseTo(4_000, 6);
        expect(run({ traditionalIRABalance: 10_000, isOver59Half: true, isFirstRetirementAccessYear: true }, config).totalAssets).toBeCloseTo(4_000, 6);
    });

    it('counts investment funds by type, and the rest as passive investments', () => {
        expect(run({ investmentFunds: { gold: 10_000 } }, fundConfig()).totalAssets).toBeCloseTo(10_000, 6);
        expect(run({ investmentFunds: { equity: 10_000 } }, fundConfig()).totalAssets).toBeCloseTo(2_500, 6);
    });

    it('can count service receivables differently from other receivables', () => {
        const data = { hasBusiness: true, businessCashAndReceivables: 5_000, businessServiceReceivables: 3_000 };
        expect(run(data, fundConfig()).totalAssets).toBe(5_000);
        expect(run({ ...data, hasBusiness: false }, fundConfig()).totalAssets).toBe(0);
    });

    it('is valid, and must say what to do with an unknown fund type', () => {
        const config = fundConfig();
        expect(validateConfig(config)).toEqual({ isValid: true, errors: [] });
        delete config.assets.retirement.unspecified_fund_rate;
        expect(validateConfig(config).errors.join()).toContain('assets.retirement.unspecified_fund_rate');
    });
});

describe.each(PRESETS)('%s, which has none of them', (madhab) => {
    it('treats every investment fund as a passive investment', () => {
        const passive = run({ madhab, passiveInvestmentsValue: 10_000 }).totalAssets;
        for (const type of FUND_TYPES) expect(run({ madhab, investmentFunds: { [type]: 10_000 } }).totalAssets).toBeCloseTo(passive, 6);
    });

    it('treats service receivables as other receivables', () => {
        expect(run({ madhab, hasBusiness: true, businessServiceReceivables: 3_000 }).totalAssets)
            .toBe(run({ madhab, hasBusiness: true, businessCashAndReceivables: 3_000 }).totalAssets);
    });

    it('leaves a pension entered by fund type out, and says so', () => {
        const result = run({ madhab, checkingAccounts: 50_000, pensionFunds: { equity: 10_000 } });
        expect(result.totalAssets).toBe(50_000);
        expect(result.unassessedAssets).toEqual([{ name: 'Equity Pension', value: 10_000 }]);
        expect(run({ madhab, checkingAccounts: 50_000 })).not.toHaveProperty('unassessedAssets');
    });
});

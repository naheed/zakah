import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
    ZAKAT_PRESETS, ZakatMethodologySchema, calculateTotalAssets, calculateZakat, defaultFormData, validateConfig,
    type ZakatFormData, type ZakatMethodologyConfig,
} from '../index';
import { ALL_CATEGORIES_ON, ASSET_FIELDS, LIABILITY_FIELDS } from './methodologyRulebook';

/**
 * The design rule of ZakatFlow: a methodology is a config, and the engine only carries it out.
 * To change a ruling, change a preset. If no field expresses it, add one to the schema, with
 * its meaning when left out in RULE_DEFAULTS.
 */

/** Rules a methodology can state, but that change nothing yet, because the calculator never asks for the amount. */
const NOT_CALCULATED: Record<string, string> = {
    'assets.precious_metals.jewelry.conditions': 'explains the ruling',
    'assets.crypto.staking.vested_only': 'only vested rewards are asked for',
    'assets.real_estate.primary_residence.zakatable': 'the value of a home is never asked for',
    'assets.real_estate.rental_property.zakatable': 'the value of a rental property is never asked for',
    'assets.business.fixed_assets_rate': 'equipment is never asked for',
    'assets.education_savings.zakatability': 'the balance of a 529 plan is never asked for',
    'thresholds.nisab.year_rule': 'the calculator explains it, and the person decides if their hawl started again',
    'assets.real_estate.undecided.zakatable': 'the calculator explains which box a property belongs in',
    'liabilities.personal_debt.surplus_assets_first': 'the calculator asks for it before the debts are entered',
    'liabilities.personal_debt.loans_only_in_hardship': 'the person decides if it applies, and the result says so',
    'liabilities.personal_debt.exclude_loan_interest': 'the calculator asks for payments without the interest',
    'liabilities.commercial_debt': 'business debts are not asked for separately',
};

type Leaf = { path: string; values: unknown[] };
/** `guidance` only explains a rule, so it is left out here. Another test checks that it changes nothing. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function leaves(schema: any, path: string[] = [], isOptional = false): Leaf[] {
    const { type, innerType, entries } = schema.def;
    if (innerType) return leaves(innerType, path, isOptional || type === 'optional');
    if (type === 'object') return Object.entries(schema.shape).filter(([key]) => key !== 'guidance').flatMap(([key, child]) => leaves(child, [...path, key]));
    if (type === 'string') return [];
    const values = type === 'boolean' ? [true, false] : type === 'enum' ? [...Object.values(entries), ...(isOptional ? [undefined] : [])] : type === 'number' ? [0, 0.5, 1, 45, 70] : [];
    return [{ path: path.join('.'), values }];
}
const RULES = (['thresholds', 'assets', 'liabilities'] as const).flatMap(section => leaves(ZakatMethodologySchema.shape[section], [section]));

function withRule(config: ZakatMethodologyConfig, path: string, value: unknown) {
    const copy = structuredClone(config);
    const keys = path.split('.');
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const parent = keys.slice(0, -1).reduce((node: any, key) => node[key] ??= {}, copy);
    parent[keys.at(-1)!] = value;
    return copy;
}

const FULL = {
    ...defaultFormData, ...ALL_CATEGORIES_ON, dividendPurificationPercent: 10, age: 50, employerSeparationAge: 45, badDebtYears: 3,
    fourOhOneKUnvestedMatch: 900, clatValue: 900, businessServiceReceivables: 900,
    ...Object.fromEntries([...ASSET_FIELDS, ...LIABILITY_FIELDS].map((field, i) => [field, 1_000 + i])),
    investmentFunds: { equity: 900, shariah: 900, property: 900, mixed: 900, fixed_income: 900, gold: 900 },
    pensionFunds: { equity: 900, shariah: 900, property: 900, mixed: 900, fixed_income: 900, gold: 900 },
} as ZakatFormData;
const FORMS: ZakatFormData[] = [
    FULL,
    { ...FULL, age: 65, isFirstRetirementAccessYear: true, calendarType: 'solar', nisabStandard: 'gold' },
    { ...FULL, age: 65, irrevocableTrustAccessible: false, nisabStandard: '' as never },
    { ...defaultFormData, hasRealEstate: true, rentalPropertyIncome: 40_000, unpaidBills: 5_000 },
    { ...defaultFormData, cashOnHand: 1_000, activeInvestments: 90_000, unpaidBills: 5_000 },
    { ...defaultFormData, hasPreciousMetals: true, goldInvestmentValue: 5_000 },
];
/** Some rules only matter next to another choice, such as a flat tax rate. */
const CONFIGS = [ZAKAT_PRESETS.bradford, ZAKAT_PRESETS.hanafi, ZAKAT_PRESETS.uk_nzf, ZAKAT_PRESETS.qaradawi].flatMap(config => [
    config,
    withRule(withRule(config, 'assets.retirement.tax_rate_source', 'flat_rate'), 'liabilities.personal_debt.types', undefined),
    withRule(withRule(config, 'assets.retirement.roth_earnings_follow_traditional', false), 'assets.debts_owed_to_user.bad_debt_on_recovery', false),
]);

const outcome = (form: ZakatFormData, config: ZakatMethodologyConfig) => {
    const { totalAssets, totalLiabilities, nisab, zakatDue } = calculateZakat(form, 40, 3600, config);
    return [totalAssets, totalLiabilities, nisab, zakatDue].map(value => value.toFixed(4)).join();
};
const changesAResult = ({ path, values }: Leaf) => CONFIGS.some(config => FORMS.some(form =>
    new Set(values.map(value => outcome(form, withRule(config, path, value)))).size > 1));

describe('every rule in the schema', () => {
    it.each(RULES.filter(({ path }) => !(path in NOT_CALCULATED)))('$path changes a result', (rule) => {
        expect(changesAResult(rule)).toBe(true);
    });

    it.each(Object.keys(NOT_CALCULATED))('%s is still only documentation', (path) => {
        const rule = RULES.find(rule => rule.path === path);
        expect(rule).toBeDefined();
        expect(changesAResult(rule!)).toBe(false);
    });
});

describe('guidance', () => {
    const errors = (guidance: unknown) => validateConfig(withRule(ZAKAT_PRESETS.hanafi, 'assets.cash.guidance', guidance)).errors;
    const why = 'A reason.';

    it('needs a source, unless it is our own reading', () => {
        expect(errors(undefined)).toEqual([]);
        expect(errors({ why, basis: 'our_reading' })).toEqual([]);
        expect(errors({ why, basis: 'published', sources: [{ title: 'A book' }] })).toEqual([]);
        for (const sources of [undefined, []]) expect(errors({ why, basis: 'published', sources })).toEqual([expect.stringMatching(/^assets\.cash\.guidance\.sources: .*at least one source/)]);
        expect(errors({ why: ' ', basis: 'our_reading' })).toHaveLength(1);
        expect(errors({ why })).toHaveLength(1);
        expect(errors({ why, basis: 'published', sources: [{ title: 'A page', url: 'javascript:alert(1)' }] })).toHaveLength(1);
    });

    it.each(Object.entries(ZAKAT_PRESETS))('changes no result of %s', (_id, config) => {
        const without = JSON.parse(JSON.stringify(config, (key, value) => key === 'guidance' ? undefined : value));
        for (const form of FORMS) expect(outcome(form, without)).toBe(outcome(form, config));
    });
});

describe('the engine', () => {
    const FILES = ['calculators/assets.ts', 'calculators/liabilities.ts', 'zakatCalculations.ts', 'madhahRules.ts'];
    const read = (file: string) => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8')
        .replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '');

    it.each(FILES)('%s has no check for one methodology', (file) => {
        const ids = Object.entries(ZAKAT_PRESETS).flatMap(([id, { meta }]) => [id, meta.id]);
        expect(ids.filter(id => new RegExp(`['"\`]${id}['"\`]`).test(read(file)))).toEqual([]);
    });

    it.each(FILES)('%s has no rate or age of its own', (file) => {
        expect((read(file).match(/\b\d+\.\d+\b/g) ?? []).filter(number => number !== '1.0')).toEqual([]);
    });

    it('adds up to the itemized report, whatever the rules are', () => {
        for (const { path, values } of RULES) for (const value of values) {
            const config = withRule(ZAKAT_PRESETS.bradford, path, value);
            const { totalAssets, totalLiabilities, enhancedBreakdown: { exempt: _exempt, liabilities, ...assets } } = calculateZakat(FULL, 40, 3600, config);
            expect(Object.values(assets).reduce((sum, { items }) => sum + items.reduce((s, item) => s + item.zakatableAmount!, 0), 0), path).toBeCloseTo(totalAssets, 6);
            expect(liabilities.items.reduce((sum, item) => sum + item.value, 0), path).toBeCloseTo(totalLiabilities, 6);
        }
    });
});

describe('rules the engine used to hold (v1.3.0)', () => {
    const form = (data: Partial<ZakatFormData>): ZakatFormData => ({ ...defaultFormData, ...data });
    const total = (data: Partial<ZakatFormData>, path: string, value: unknown, config = ZAKAT_PRESETS.hanafi) => {
        const changed = withRule(config, path, value);
        expect(validateConfig(changed).errors).toEqual([]);
        return calculateTotalAssets(form(data), changed);
    };

    it('ends the penalty and the tax on Roth earnings at the ages in the config', () => {
        const at57 = { age: 57, traditionalIRABalance: 1_000 };
        expect(total(at57, 'assets.retirement.penalty_free_age', 59.5, ZAKAT_PRESETS.maliki)).toBeCloseTo(650, 6);
        expect(total(at57, 'assets.retirement.penalty_free_age', 55, ZAKAT_PRESETS.maliki)).toBeCloseTo(750, 6);
        const roth = { age: 65, rothIRAEarnings: 1_000 };
        expect(total(roth, 'assets.retirement.roth_earnings_tax_free_age', 59.5, ZAKAT_PRESETS.maliki)).toBeCloseTo(1_000, 6);
        expect(total(roth, 'assets.retirement.roth_earnings_tax_free_age', 70, ZAKAT_PRESETS.maliki)).toBeCloseTo(750, 6);
    });

    it('uses the flat tax rate in the config', () => {
        const flat = withRule(ZAKAT_PRESETS.maliki, 'assets.retirement.tax_rate_source', 'flat_rate');
        expect(total({ age: 65, traditionalIRABalance: 1_000 }, 'assets.retirement.flat_tax_rate', 0.2, flat)).toBeCloseTo(800, 6);
        expect(calculateTotalAssets(form({ age: 65, traditionalIRABalance: 1_000 }), flat)).toBeCloseTo(700, 6);
    });

    it.each([
        ['assets.retirement.distributions_rate', { iraWithdrawals: 500, esaWithdrawals: 300, hsaBalance: 200 }],
        ['assets.retirement.hsa_rate', { hsaBalance: 1_000 }],
        ['assets.retirement.unvested_match_rate', { fourOhOneKUnvestedMatch: 1_000 }],
        ['assets.investments.dividends.rate', { dividends: 1_000 }],
        ['assets.debts_owed_to_user.bad_debt_recovery_rate', { hasDebtOwedToYou: true, badDebtRecovered: 1_000 }],
        ['assets.trusts.inaccessible_irrevocable_rate', { hasTrusts: true, irrevocableTrustValue: 1_000 }],
        ['assets.trusts.clat_rate', { clatValue: 1_000 }],
    ] as const)('counts the share in %s, and lists it once', (path, data) => {
        expect(total(data, path, 0.4)).toBeCloseTo(400, 6);
        const { exempt } = calculateZakat(form(data), 40, 3600, withRule(ZAKAT_PRESETS.hanafi, path, 0.4)).enhancedBreakdown;
        expect(exempt.items).toEqual([]);
    });

    it('counts the same share of a repaid debt for earlier years', () => {
        const data = form({ cashOnHand: 100_000, hasDebtOwedToYou: true, badDebtRecovered: 10_000, badDebtYears: 2 });
        const halved = withRule(ZAKAT_PRESETS.shafii, 'assets.debts_owed_to_user.bad_debt_recovery_rate', 0.5);
        expect(calculateZakat(data, 40, 3600, halved).pastYears).toEqual({ years: 1, zakat: expect.closeTo((5_000 - 125) * 0.025, 6) });
    });

    it('leaves out what a config excludes, in the total and in the report', () => {
        expect(total({ cashOnHand: 1_000 }, 'assets.cash.zakatable', false)).toBe(0);
        expect(total({ iraWithdrawals: 1_000, hsaBalance: 1_000 }, 'assets.retirement.distributions_always_zakatable', false)).toBe(0);
        expect(total({ passiveInvestmentsValue: 1_000 }, 'assets.investments.passive_investments.treatment', 'income_only')).toBe(0);
    });

    it('caps debts at the cash or the counted assets', () => {
        const data = form({ cashOnHand: 1_000, activeInvestments: 90_000, unpaidBills: 3_000, creditCardBalance: 1_000 });
        const capped = calculateZakat(data, 40, 3600, withRule(ZAKAT_PRESETS.hanafi, 'liabilities.personal_debt.cap', 'total_cash'));
        expect(capped.totalLiabilities).toBeCloseTo(1_000, 6);
        expect(capped.enhancedBreakdown.liabilities.items.map(({ name, value }) => [name, Math.round(value)])).toEqual([['Credit Card', 250], ['Unpaid Bills', 750]]);
        const small = calculateZakat({ ...data, activeInvestments: 0 }, 40, 3600, withRule(ZAKAT_PRESETS.hanafi, 'liabilities.personal_debt.cap', 'total_assets'));
        expect(small.totalLiabilities).toBeCloseTo(1_000, 6);
    });

    it('can let debts reduce rent that has its own rate', () => {
        const data = form({ hasRealEstate: true, rentalPropertyIncome: 40_000, cashOnHand: 2_000, unpaidBills: 7_000 });
        const due = (value: boolean) => calculateZakat(data, 40, 3600, withRule(ZAKAT_PRESETS.qaradawi, 'assets.real_estate.rental_property.income_rate_after_debts', value)).zakatDue;
        expect(due(false)).toBeCloseTo(4_000, 6);
        expect(due(true)).toBeCloseTo(3_500, 6);
    });
});

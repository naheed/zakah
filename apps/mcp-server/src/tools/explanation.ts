/* Copyright (C) 2026 ZakatFlow · AGPL-3.0-or-later */
import { z } from 'zod';
import { countryOf, formatMoney } from '../currency.js';
import {
    calculateRateOverrides, getAccounts, getEducationCountry, getIncomeTaxRate, getRetirementAge, isFirstAccessAssessment, ZAKAT_PRESETS,
    type AssetItem, type Country, type ZakatCalculationResult, type ZakatFormData,
} from '@zakatflow/core';
import { retirementAccessNote, type FinancialInput } from './financial_input.js';

export const breakdownSchema = z.object({
    reconciled: z.boolean(),
    items: z.array(z.object({
        id: z.string(), label: z.string(), gross: z.number(), counted: z.number(),
    })),
    deductions: z.number(),
    rate: z.number().nullable(),
    rateOverrides: z.array(z.object({
        label: z.string(), amount: z.number(), rate: z.number(),
    })).optional(),
    assumptions: z.array(z.string()),
    unassessed: z.array(z.object({ id: z.string(), label: z.string(), value: z.number() })).optional()
        .describe("Amounts this method has no rule for. They are left out of every total, so the estimate is a subtotal."),
});

export const differenceSchema = z.object({
    from: z.string(),
    to: z.string(),
    kind: z.enum(['assets', 'deductions', 'threshold', 'rate', 'combined']),
    itemIds: z.array(z.string()),
    netChange: z.number(),
    zakatChange: z.number(),
});

export type Breakdown = z.infer<typeof breakdownSchema>;
type Difference = z.infer<typeof differenceSchema>;

// Core exports labeled items without IDs. Map only recognized keys to the stable MCP
// field names. If a label changes, withhold attribution rather than guessing.
const ASSET_IDS = new Map<string, keyof FinancialInput>([
    ['Checking Accounts', 'cash'], ['Gold Investment', 'gold_value'],
    ['Gold Jewelry', 'gold_jewelry'], ['Silver Investment', 'silver_value'],
    ['Silver Jewelry', 'silver_jewelry'], ['Bitcoin/Ethereum', 'crypto'],
    ['Trading Altcoins', 'crypto_trading'], ['Staked Assets', 'staked_assets'],
    ['Staking Rewards', 'staked_rewards'], ['Liquidity Pools', 'liquidity_pool'],
    ['Active Investments', 'active_trading'], ['Passive Investments', 'stocks'],
    ['Bond Funds', 'bonds'],
    ['Dividends', 'dividends'], ['REITs (Equity)', 'reits'],
    ['Roth IRA Contributions', 'roth_ira_contributions'], ['Roth IRA Earnings', 'roth_ira_earnings'],
    ['401(k) Vested', 'four_oh_one_k'], ['Traditional IRA', 'traditional_ira'],
    ['HSA Balance', 'hsa_balance'], ['529 Plan', 'plan_529_balance'], ['Revocable Trust', 'revocable_trust'],
    ['Irrevocable Trust (Accessible)', 'irrevocable_trust'], ['Irrevocable Trust', 'irrevocable_trust'],
    ['Property for Sale (Flipping)', 'real_estate_for_sale'], ['Land Banking / Appreciation', 'land_banking'],
    ['Rental Income', 'rental_income'], ['Cash & Receivables', 'business_cash'],
    ['Inventory', 'business_inventory'], ['Service Receivables', 'business_service_receivables'],
    ['Equity Pension', 'pension_equity'], ['Shariah Pension', 'pension_shariah'], ['Property Pension', 'pension_property'],
    ['Mixed Assets Pension', 'pension_mixed'], ['Bond Pension', 'pension_fixed_income'], ['Collectible Loans', 'good_debt_owed'],
    ['Recovered Bad Debt', 'bad_debt_recovered'], ['Illiquid Assets', 'illiquid_assets'],
    ['Livestock', 'livestock'],
]);
const LABELS: Partial<Record<keyof FinancialInput, string>> = {
    cash: 'Cash', stocks: 'Passive stocks', gold_jewelry: 'Gold jewelry', silver_jewelry: 'Silver jewelry',
    crypto: 'Cryptocurrency', retirement_total: 'Retirement balance', active_trading: 'Active trading', bonds: 'Bonds and bond funds',
    pension_equity: 'Pension in share funds', pension_shariah: 'Pension in Shariah funds', pension_property: 'Pension in property funds',
    pension_mixed: 'Pension in mixed funds', pension_fixed_income: 'Pension in bond funds', business_service_receivables: 'Business receivables for services',
    loans: 'Debts due now', unpaid_bills: 'Unpaid bills', monthly_mortgage: 'Mortgage payment',
    student_loans: 'Student loan payments', plan_529_balance: '529 plan', property_tax: 'Property tax', living_expenses: 'Living expenses',
};
/** The name in results of the account that retirement_total stands for. */
function findCombinedName(country: Country): string | undefined {
    const [account] = getAccounts(country, 'locked', 'fund_pension');
    return account?.kind === 'fund_pension' ? 'Equity Pension' : account?.name;
}
const ASSET_NAMES = new Map([...ASSET_IDS].map(([name, id]) => [id, name]));
/** One name per category, so entered and counted amounts always read the same. */
export const categoryLabel = (id: keyof FinancialInput) => LABELS[id] ?? ASSET_NAMES.get(id) ?? id;
const cents = (value: number) => Math.round(value * 100);

const BELOW_NISAB = ' Earlier years stop counting once the wealth left after each year\'s Zakat is below the nisab.';

/** Some methods count a repaid debt for every year it was owed. Says what was added, or that the years are missing. */
export function pastYearsNote(input: FinancialInput, data: ZakatFormData, { pastYears, isAboveNisab }: ZakatCalculationResult): string | null {
    const { meta, assets } = ZAKAT_PRESETS[data.madhab];
    const earlierYears = (input.bad_debt_years ?? 1) - 1;
    if (pastYears) {
        const { years, zakat } = pastYears;
        const amount = formatMoney(cents(zakat) / 100, input.currency, { fixed: true });
        return `${meta.name}: Zakat due includes ${amount} for ${years === 1 ? '1 earlier year' : `${years} earlier years`} that the repaid debt was owed.${years < earlierYears ? BELOW_NISAB : ''}`;
    }
    if (isAboveNisab && input.bad_debt_recovered && earlierYears > 0 && assets.debts_owed_to_user.bad_debt_past_years) {
        return `${meta.name}: The repaid debt was counted for one year.${BELOW_NISAB}`;
    }
    return isAboveNisab && input.bad_debt_recovered && !input.bad_debt_years && assets.debts_owed_to_user.bad_debt_past_years
        ? `${meta.name}: The repaid debt was counted for one year. Zakat is also due for each earlier year it was owed.`
        : null;
}

/** How a method counted a 529 plan, and what is our own reading or an estimate in it. */
export function educationNote(input: FinancialInput, data: ZakatFormData): string | null {
    const { meta, assets: { education_savings: rule } } = ZAKAT_PRESETS[data.madhab];
    if (!input.plan_529_balance || !rule) return null;
    const say = (text: string) => `${meta.name}: ${text}`;
    if (rule.zakatability === 'deferred_upon_access') return say('Money in a 529 plan does not count until it is withdrawn.');
    if (rule.zakatability === 'full') return say(rule.guidance?.our_reading ?? 'The full balance of the 529 plan counts.');
    if (input.plan_529_growth === undefined) {
        return say('The full balance of the 529 plan was counted, because its growth was not given. Tax and the penalty on the growth would lower it.');
    }
    if (!input.plan_529_growth) return null;
    const percent = (rate: number) => `${Math.round(rate * 100)}%`;
    const penalty = getEducationCountry(data)?.education_savings?.law.growth_penalty_rate ?? 0;
    return say(`An estimated ${percent(getIncomeTaxRate(data.estimatedTaxRate, ZAKAT_PRESETS[data.madhab]))} income tax and the ${percent(penalty)} penalty were taken off the growth in the 529 plan.`);
}

const nameToIdFor = (input: Pick<FinancialInput, 'retirement_total' | 'currency'>) => {
    // One combined balance is in the country's main account, under that account's name.
    const combined = input.retirement_total ? findCombinedName(countryOf(input.currency)) : undefined;
    return (name: string) => name === combined ? 'retirement_total' : ASSET_IDS.get(name);
};

/** The amounts that the method has no rule for */
export function findUnassessed(input: Pick<FinancialInput, 'retirement_total' | 'currency'>, result: ZakatCalculationResult): NonNullable<Breakdown['unassessed']> {
    const nameToId = nameToIdFor(input);
    return (result.unassessedAssets ?? []).map(({ name, value }) => {
        const id = nameToId(name);
        return { id: id ?? name, label: id ? categoryLabel(id) : name, value };
    });
}

/** Project actual core amounts. Never use the PDF's illustrative liability entries for deductions. */
export function explainResult(
    input: FinancialInput, data: ZakatFormData, result: ZakatCalculationResult,
): Breakdown {
    const items: Breakdown['items'] = [];
    let complete = true;
    const nameToId = nameToIdFor(input);
    const append = (asset: AssetItem, exempt = false) => {
        const id = nameToId(asset.name);
        const counted = exempt ? 0 : asset.zakatableAmount;
        if (!id || counted === undefined || items.some(item => item.id === id)) {
            complete = false;
            return;
        }
        items.push({ id, label: categoryLabel(id), gross: asset.value, counted });
    };
    const { liabilities: _liabilities, exempt, ...categories } = result.enhancedBreakdown;
    for (const category of Object.values(categories)) {
        for (const asset of category.items) append(asset);
    }
    for (const asset of exempt.items) append(asset, true);

    const counted = items.reduce((sum, item) => sum + item.counted, 0);
    const reconciled = complete && cents(counted) === cents(result.totalAssets)
        && cents(Math.max(0, counted - result.totalLiabilities)) === cents(result.netZakatableWealth);
    const unassessed = findUnassessed(input, result);
    const preset = ZAKAT_PRESETS[data.madhab];
    const overrides = calculateRateOverrides(data, preset);
    const assumptions: string[] = [];
    const leftOut = unassessedNote(preset.meta.name, { unassessed }, input.currency);
    if (leftOut) assumptions.push(leftOut);
    if (retirementAccessNote(input, [data.madhab])) assumptions.push('Retirement calculation assumes you are under 59½.');
    if (input.gold_grams && input.gold_karat === undefined) assumptions.push('Gold by weight is valued as pure (24 karat).');
    const isFirstAccess = isFirstAccessAssessment(data, preset);
    if (input.first_retirement_access_year && isFirstAccess && result.enhancedBreakdown.retirement.total > 0) {
        assumptions.push('First year of penalty-free retirement access.');
    }
    const pastYears = pastYearsNote(input, data, result);
    if (pastYears) assumptions.push(pastYears);
    const education = educationNote(input, data);
    if (education) assumptions.push(education);
    const deductsTax = preset.assets.retirement.zakatability === 'net_accessible' || isFirstAccess;
    if (data.rothIRAEarnings && deductsTax && getRetirementAge(data) >= 59.5) {
        assumptions.push('Roth earnings are counted without income tax, which assumes your first Roth IRA is at least 5 years old. If it is newer, you would owe tax on them.');
    }
    return {
        reconciled,
        items: reconciled ? items : [],
        deductions: result.totalLiabilities,
        rate: overrides.length ? null : result.zakatRate,
        ...(overrides.length ? { rateOverrides: overrides } : {}),
        assumptions,
        ...(unassessed.length ? { unassessed } : {}),
    };
}

/** Says that an estimate is only a subtotal, and what it leaves out. */
export function unassessedNote(name: string, { unassessed }: Pick<Breakdown, 'unassessed'>, currency?: string): string | null {
    if (!unassessed?.length) return null;
    const list = unassessed.map(({ label, value }) => `${label} (${formatMoney(value, currency)})`).join(', ');
    return `${name}: This is a subtotal, not the full Zakat. It leaves out ${list}, because this method has no rule for it.`;
}

type Row = { methodologyId: string } & Partial<Pick<ZakatCalculationResult,
    'netZakatableWealth' | 'zakatDue' | 'isAboveNisab'> & { breakdown: Breakdown }>;

/** Each pair is reported once in requested order. All changes are signed, to minus from. */
export function explainDifferences(rows: Row[]): Difference[] {
    const differences: Difference[] = [];
    for (const [index, from] of rows.entries()) {
        for (const to of rows.slice(index + 1)) {
            const a = from.breakdown, b = to.breakdown;
            if (!a || !b || from.netZakatableWealth === undefined || to.netZakatableWealth === undefined ||
                from.zakatDue === undefined || to.zakatDue === undefined) continue;

            const netChange = (cents(to.netZakatableWealth) - cents(from.netZakatableWealth)) / 100;
            const zakatChange = (cents(to.zakatDue) - cents(from.zakatDue)) / 100;
            const threshold = from.isAboveNisab !== to.isAboveNisab;
            if (!netChange && !zakatChange && !threshold) continue;

            const comparable = a.reconciled && b.reconciled && a.items.length === b.items.length
                && a.items.every(item => b.items.some(other => item.id === other.id && item.gross === other.gross));
            const itemIds = comparable ? a.items.filter(item =>
                b.items.some(other => other.id === item.id && cents(other.counted) !== cents(item.counted))
            ).map(item => item.id) : [];

            const reasons: Difference['kind'][] = [];
            if (itemIds.length) reasons.push('assets');
            if (cents(a.deductions) !== cents(b.deductions)) reasons.push('deductions');
            if (threshold) reasons.push('threshold');
            if (a.rate !== b.rate || JSON.stringify(a.rateOverrides) !== JSON.stringify(b.rateOverrides)) {
                reasons.push('rate');
            }
            differences.push({
                from: from.methodologyId, to: to.methodologyId, netChange, zakatChange, itemIds,
                kind: comparable && reasons.length === 1 && itemIds.length <= 1 ? reasons[0] : 'combined',
            });
        }
    }
    return differences;
}

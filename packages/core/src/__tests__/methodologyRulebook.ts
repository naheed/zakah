import type { FundType, Madhab, ZakatFormData } from '../zakatTypes';

/**
 * What each methodology does with each form field, written out by hand.
 *
 * This is the tests' independent answer key, so do not import a preset here: an oracle that
 * reads the config agrees with it even when the config is wrong. A change to a preset should
 * fail the rulebook tests until someone updates the ruling here too.
 */

export const MADHABS = ['bradford', 'hanafi', 'shafii', 'maliki', 'hanbali', 'amja', 'tahir_anwar', 'qaradawi', 'uk_nzf', 'nzf_australia'] as const satisfies readonly Madhab[];

type NumericKeys = { [K in keyof ZakatFormData]-?: ZakatFormData[K] extends number ? K : never }[keyof ZakatFormData];
type PerMadhab = Record<Madhab, number>;

const row = (...values: [number, number, number, number, number, number, number, number, number, number]): PerMadhab =>
    Object.fromEntries(MADHABS.map((madhab, i) => [madhab, values[i]])) as PerMadhab;
const everyone = (value: number) => row(value, value, value, value, value, value, value, value, value, value);

//                          bradford hanafi shafii maliki hanbali amja tahir qaradawi uk_nzf nzf_au
const JEWELRY = row(1.0, 1.0, 0.0, 0.0, 0.0, 0.0, 1.0, 0.0, 1.0, 1.0);
// Hanafi & NZF: 25% estimate. Bradford, Hanbali & Al-Qaradawi: 30% estimate. Maliki: once, when sold
const LONG_TERM_STOCK = row(0.3, 0.25, 1.0, 0.0, 0.3, 0.0, 1.0, 0.3, 0.25, 0.0);
// Hanafi & Hanbali: rental Equity REITs and property funds are exempt on building principal (dividends count as cash). NZF: 15% direct property fund proxy
const RENTAL_REITS = row(0.3, 0.0, 1.0, 0.0, 0.0, 0.0, 1.0, 0.3, 0.15, 0.0);
// Maliki: one year's Zakat, once the loan is repaid
const LOANS_OWED_TO_YOU = row(1.0, 1.0, 1.0, 0.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0);
// Bradford and Maliki: zakat once, when the land is sold
const LAND_BANKING = row(0.0, 1.0, 1.0, 0.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0);
// Bradford: only what the pool pays out, or its sale proceeds
const LIQUIDITY_POOL = row(0.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0);
// Hanafi, Shafi'i and Tahir Anwar: the full balance. Others: 25% tax, plus the 10% early withdrawal penalty under 59½. UK: 27% at any age, with no tax or penalty. NZF Australia: nothing while it is locked, then the full balance
const RETIREMENT_UNDER = row(0.0, 1.0, 1.0, 0.65, 0.65, 0.65, 1.0, 0.65, 0.27, 0.0);
// Bradford: only what is withdrawn. NZF and NZF Australia: we found no guidance, so it is left out as a subtotal. The growth isn't known here, so the others count all of it
const EDUCATION_SAVINGS = row(0.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 0.0, 0.0);
const RETIREMENT_OVER = row(0.3, 1.0, 1.0, 0.75, 0.75, 0.75, 1.0, 0.75, 0.27, 1.0);

/** Share of each asset that counts as zakatable wealth: [under 59½, over 59½]. */
export const ASSET_SHARES = {
    checkingAccounts: [everyone(1), everyone(1)],
    savingsAccounts: [everyone(1), everyone(1)],
    cashOnHand: [everyone(1), everyone(1)],
    digitalWallets: [everyone(1), everyone(1)],
    foreignCurrency: [everyone(1), everyone(1)],
    goldInvestmentValue: [everyone(1), everyone(1)],
    silverInvestmentValue: [everyone(1), everyone(1)],
    goldJewelryValue: [JEWELRY, JEWELRY],
    silverJewelryValue: [JEWELRY, JEWELRY],
    cryptoCurrency: [everyone(1), everyone(1)],
    cryptoTrading: [everyone(1), everyone(1)],
    stakedAssets: [everyone(1), everyone(1)],
    stakedRewardsVested: [everyone(1), everyone(1)],
    liquidityPoolValue: [LIQUIDITY_POOL, LIQUIDITY_POOL],
    activeInvestments: [everyone(1), everyone(1)],
    passiveInvestmentsValue: [LONG_TERM_STOCK, LONG_TERM_STOCK],
    reitsValue: [RENTAL_REITS, RENTAL_REITS],
    dividends: [everyone(1), everyone(1)],
    rothIRAContributions: [row(0.3, 1, 1, 1, 1, 1, 1, 1, 0.27, 1), row(0.3, 1, 1, 1, 1, 1, 1, 1, 0.27, 1)],
    // No income tax is due on them from 59½: 26 U.S.C. § 408A(d)
    rothIRAEarnings: [RETIREMENT_UNDER, row(0.3, 1, 1, 1, 1, 1, 1, 1, 0.27, 1)],
    traditionalIRABalance: [RETIREMENT_UNDER, RETIREMENT_OVER],
    fourOhOneKVestedBalance: [RETIREMENT_UNDER, RETIREMENT_OVER],
    iraWithdrawals: [everyone(1), everyone(1)],
    esaWithdrawals: [everyone(1), everyone(1)],
    fiveTwentyNineWithdrawals: [everyone(1), everyone(1)],
    hsaBalance: [everyone(1), everyone(1)],
    educationSavings: [EDUCATION_SAVINGS, EDUCATION_SAVINGS],
    revocableTrustValue: [everyone(1), everyone(1)],
    irrevocableTrustValue: [everyone(1), everyone(1)],
    realEstateForSale: [everyone(1), everyone(1)],
    landBankingValue: [LAND_BANKING, LAND_BANKING],
    rentalPropertyIncome: [everyone(1), everyone(1)],
    businessCashAndReceivables: [everyone(1), everyone(1)],
    businessInventory: [everyone(1), everyone(1)],
    illiquidAssetsValue: [everyone(1), everyone(1)],
    livestockValue: [everyone(1), everyone(1)],
    goodDebtOwedToYou: [LOANS_OWED_TO_YOU, LOANS_OWED_TO_YOU],
    badDebtRecovered: [everyone(1), everyone(1)],
} satisfies Partial<Record<NumericKeys, [PerMadhab, PerMadhab]>>;

/** Share of each long-term fund that counts. Bonds are a debt owed to you, and a gold fund is gold. */
export const FUND_SHARES: Record<FundType, PerMadhab> = {
    equity: LONG_TERM_STOCK,
    shariah: LONG_TERM_STOCK,
    property: RENTAL_REITS,
    mixed: LONG_TERM_STOCK,
    fixed_income: everyone(1),
    gold: everyone(1),
};

/** How many times the entered amount is deducted. Monthly costs can count 12 times. */
const DEDUCTED_ONCE = row(1, 1, 0, 1, 1, 1, 1, 1, 1, 1);
export const LIABILITY_MULTIPLIERS = {
    //                     bradford hanafi shafii maliki hanbali amja tahir qaradawi uk_nzf nzf_au
    // Hanafi, Maliki, Hanbali, Al-Qaradawi, NZF: only debts already owed, not future living expenses
    monthlyLivingExpenses: row(1, 0, 0, 0, 0, 1, 1, 0, 0, 0),
    monthlyMortgage: row(1, 12, 0, 12, 12, 1, 1, 12, 12, 1),
    studentLoansDue: row(1, 12, 0, 12, 12, 1, 1, 12, 12, 0),
    insuranceExpenses: DEDUCTED_ONCE,
    creditCardBalance: DEDUCTED_ONCE,
    unpaidBills: DEDUCTED_ONCE,
    propertyTax: DEDUCTED_ONCE,
    lateTaxPayments: DEDUCTED_ONCE,
} satisfies Partial<Record<NumericKeys, PerMadhab>>;

/** Recorded, but never part of zakatable wealth. */
export const NEVER_COUNTED = ['interestEarned', 'fourOhOneKUnvestedMatch', 'clatValue'] as const satisfies readonly NumericKeys[];
/** Numbers that are settings, not amounts of money. */
export const NOT_MONEY = ['age', 'estimatedTaxRate', 'dividendPurificationPercent', 'retirementWithdrawalLimit'] as const satisfies readonly NumericKeys[];

/** Amounts in these fields are ignored until their category is switched on. */
export const CATEGORY_FLAGS = {
    hasPreciousMetals: ['goldInvestmentValue', 'silverInvestmentValue', 'goldJewelryValue', 'silverJewelryValue'],
    hasCrypto: ['cryptoCurrency', 'cryptoTrading', 'stakedAssets', 'stakedRewardsVested', 'liquidityPoolValue'],
    hasTrusts: ['revocableTrustValue', 'irrevocableTrustValue'],
    hasRealEstate: ['realEstateForSale', 'landBankingValue', 'rentalPropertyIncome'],
    hasBusiness: ['businessCashAndReceivables', 'businessInventory'],
    hasIlliquidAssets: ['illiquidAssetsValue', 'livestockValue'],
    hasDebtOwedToYou: ['goodDebtOwedToYou', 'badDebtRecovered'],
    hasTaxPayments: ['propertyTax', 'lateTaxPayments'],
} as const satisfies Partial<Record<keyof ZakatFormData, readonly NumericKeys[]>>;

export const DEFAULT_NISAB: Record<Madhab, 'gold' | 'silver'> = {
    bradford: 'silver', hanafi: 'silver', shafii: 'gold', maliki: 'gold',
    hanbali: 'silver', amja: 'gold', tahir_anwar: 'silver', qaradawi: 'gold', uk_nzf: 'silver', nzf_australia: 'silver',
};
/** Nisab weights in grams, as [gold, silver]. Hanafi scholars convert 20 mithqal and 200 dirhams to heavier modern weights. */
export const NISAB_GRAMS: Record<Madhab, readonly [gold: number, silver: number]> = {
    bradford: [85, 595], hanafi: [87.48, 612.36], shafii: [85, 595], maliki: [85, 595],
    hanbali: [85, 595], amja: [85, 595], tahir_anwar: [87.48, 612.36], qaradawi: [85, 595],
    // NZF publishes the same weights as the Hanafi ones
    uk_nzf: [87.48, 612.36], nzf_australia: [85, 595],
};
/** Zakat rate for a solar year. Bradford and AMJA each publish their own. */
export const SOLAR_RATES: PerMadhab = row(0.02578, 0.02577, 0.02577, 0.02577, 0.02577, 0.02575, 0.02577, 0.02577, 0.02577, 0.02577);
/** Rate on net rental income; everything else uses the calendar's rate. */
export const RENTAL_RATE: Partial<Record<Madhab, number>> = { qaradawi: 0.1 };

export type AssetField = keyof typeof ASSET_SHARES;
export type LiabilityField = keyof typeof LIABILITY_MULTIPLIERS;
export const ASSET_FIELDS = Object.keys(ASSET_SHARES) as AssetField[];
export const LIABILITY_FIELDS = Object.keys(LIABILITY_MULTIPLIERS) as LiabilityField[];

export const ALL_CATEGORIES_ON: Partial<ZakatFormData> = {
    ...Object.fromEntries(Object.keys(CATEGORY_FLAGS).map((flag) => [flag, true])),
    irrevocableTrustAccessible: true,
};

/** Methods where someone with only gold uses the gold nisab, although the default is silver. */
export const GOLD_ALONE_USES_GOLD: readonly Madhab[] = ['hanafi', 'uk_nzf'];

/** Works out the answer from the rulebook, without the engine. */
export function expectedZakat(
    madhab: Madhab,
    amounts: Partial<Record<AssetField | LiabilityField, number>>,
    { over59Half = false, solar = false, nisab = 0 }: { over59Half?: boolean; solar?: boolean; nisab?: number } = {},
) {
    const assets = ASSET_FIELDS.reduce((sum, f) => sum + (amounts[f] ?? 0) * ASSET_SHARES[f][over59Half ? 1 : 0][madhab], 0);
    const liabilities = LIABILITY_FIELDS.reduce((sum, f) => sum + (amounts[f] ?? 0) * LIABILITY_MULTIPLIERS[f][madhab], 0);
    const net = Math.max(0, assets - liabilities);
    const rate = solar ? SOLAR_RATES[madhab] : 0.025;
    const rentalRate = RENTAL_RATE[madhab];
    const rental = rentalRate ? amounts.rentalPropertyIncome ?? 0 : 0;
    const zakatDue = net < nisab ? 0 : Math.max(0, net - rental) * rate + rental * (rentalRate ?? 0);
    return { assets, liabilities, net, zakatDue };
}

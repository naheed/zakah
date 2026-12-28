/*
 * Copyright (C) 2026 ZakatFlow
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU Affero General Public License as published
 * by the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 * GNU Affero General Public License for more details.
 *
 * You should have received a copy of the GNU Affero General Public License
 * along with this program.  If not, see <https://www.gnu.org/licenses/>.
 */

/**
 * Account Import Mapper
 * 
 * Maps line items from imported accounts to ZakatFormData fields.
 * Uses unified category IDs from assetCategories.ts.
 */

import { formatCurrency, type ZakatFormData } from '@zakatflow/core';
import { AssetLineItem, AccountType } from '@/types/assets';
import type { ExtractionLineItem } from '@/hooks/useDocumentParsingV2';
import { getAmount, setAmount, type AmountField } from '@/lib/formAmounts';

/**
 * Maps Plaid account subtype strings to our internal AccountType enum.
 * Plaid subtypes: https://plaid.com/docs/api/accounts/#account-type-schema
 */
export function plaidSubtypeToAccountType(
    plaidType: string | null,
    plaidSubtype: string | null
): AccountType {
    const subtype = (plaidSubtype || '').toLowerCase().trim();
    const type = (plaidType || '').toLowerCase().trim();

    // Retirement containers
    if (['401k', 'roth 401k', '403b', '457b', 'pension', 'profit sharing plan',
         'keogh', 'defined benefit', 'defined contribution'].includes(subtype)) {
        return 'RETIREMENT_401K';
    }
    if (['ira', 'sep ira', 'simple ira', 'rollover ira'].includes(subtype)) {
        return 'RETIREMENT_IRA';
    }
    if (['roth', 'roth ira'].includes(subtype)) {
        return 'ROTH_IRA';
    }
    if (['hsa'].includes(subtype)) {
        return 'HSA';
    }
    if (subtype === '529') return 'EDUCATION_529';

    // Depository
    if (['checking'].includes(subtype)) return 'CHECKING';
    if (['savings', 'money market', 'cd', 'cash management'].includes(subtype)) return 'SAVINGS';

    // Investment
    if (['brokerage', 'stock plan', 'non-taxable brokerage account'].includes(subtype) ||
        (type === 'investment' && !subtype)) {
        return 'BROKERAGE';
    }

    // Crypto
    if (['crypto exchange'].includes(subtype)) return 'CRYPTO_WALLET';

    // Fallback by Plaid top-level type
    if (type === 'depository') return 'CHECKING';
    if (type === 'investment') return 'BROKERAGE';

    return 'OTHER';
}

/**
 * Account-type override map for Zakat field routing.
 * When an account container is a retirement, HSA or 529 type, ALL holdings inside
 * roll up to a single wizard field regardless of individual asset class.
 * Shared between Plaid and PDF extraction flows.
 */
export const ACCOUNT_TYPE_ZAKAT_FIELD_OVERRIDE: Partial<Record<AccountType, AmountField>> = {
    'RETIREMENT_401K': 'fourOhOneKVestedBalance',
    'RETIREMENT_IRA': 'traditionalIRABalance',
    'ROTH_IRA': 'rothIRAContributions',
    'HSA': 'hsaBalance',
    'EDUCATION_529': 'educationSavings',
    'CHECKING': 'checkingAccounts',
    'SAVINGS': 'savingsAccounts',
};

/** The category of an account that Plaid reports as money owed. Its balance is a debt, not cash. */
export const LINKED_DEBT_CATEGORY: Record<string, string> = {
    credit: 'LIABILITY_CREDIT_CARD',
    loan: 'LIABILITY_LOAN',
};

/** What a pension can hold, for the methods that count it by the type of fund */
export const PENSION_CATEGORIES = {
    PENSION_EQUITY: 'pensionFunds.equity',
    PENSION_SHARIAH: 'pensionFunds.shariah',
    PENSION_MIXED: 'pensionFunds.mixed',
    PENSION_PROPERTY: 'pensionFunds.property',
    PENSION_FIXED_INCOME: 'pensionFunds.fixed_income',
} as const satisfies Record<string, AmountField>;

/** The type of fund of something held in a pension. What is not clear counts as shares, as the page for pensions says. */
export function getPensionCategory(category: string): string {
    const id = category.toUpperCase();
    if (id in PENSION_CATEGORIES || id.startsWith('LIABILITY')) return id;
    const field = CATEGORY_TO_FIELDS[id];
    if (field === 'investmentFunds.fixed_income' || id.startsWith('CASH') || field === 'savingsAccounts' || field === 'checkingAccounts') return 'PENSION_FIXED_INCOME';
    return field === 'reitsValue' ? 'PENSION_PROPERTY' : 'PENSION_EQUITY';
}

/** All of the money in these accounts counts as that one kind, whatever it is invested in. */
export const SINGLE_FIELD_ACCOUNTS: AccountType[] = ['RETIREMENT_401K', 'RETIREMENT_IRA', 'ROTH_IRA', 'HSA', 'EDUCATION_529'];

/**
 * Question context types used in the wizard
 */
export type QuestionContext =
    | 'liquid-assets'
    | 'investments'
    | 'retirement'
    | 'crypto'
    | 'precious-metals'
    | 'real-estate'
    | 'business'
    | 'trusts'
    | 'debts';

/**
 * Unified mapping from category IDs to ZakatFormData fields.
 * Category IDs match those in src/lib/assetCategories.ts and the Gemini prompt.
 */
const CATEGORY_TO_FIELDS: Record<string, AmountField | null> = {
    // Unified category IDs (primary)
    'CASH_CHECKING': 'checkingAccounts',
    'CASH_SAVINGS': 'savingsAccounts',
    'CASH_ON_HAND': 'cashOnHand',
    'CASH_DIGITAL_WALLET': 'digitalWallets',
    'INVESTMENT_STOCK': 'passiveInvestmentsValue',
    'INVESTMENT_MUTUAL_FUND': 'passiveInvestmentsValue',
    'INVESTMENT_BOND': 'investmentFunds.fixed_income',
    'INVESTMENT_ACTIVE': 'activeInvestments',
    'INVESTMENT_REIT': 'reitsValue',
    'INCOME_DIVIDEND': 'dividends',
    'RETIREMENT_401K': 'fourOhOneKVestedBalance',
    'RETIREMENT_IRA': 'traditionalIRABalance',
    'RETIREMENT_ROTH': 'rothIRAContributions',
    'RETIREMENT_HSA': 'hsaBalance',
    'EDUCATION_529': 'educationSavings',
    ...PENSION_CATEGORIES,
    'CRYPTO': 'cryptoCurrency',
    'CRYPTO_STAKED': 'stakedAssets',
    'COMMODITY_GOLD': 'goldInvestmentValue',
    'COMMODITY_SILVER': 'silverInvestmentValue',
    'LIABILITY_CREDIT_CARD': 'creditCardBalance',
    // Statements show the whole balance, but the form asks for one month's payment, which some
    // methodologies then multiply by 12. The person has to enter that payment themselves.
    'LIABILITY_LOAN': null,
    'OTHER': 'cashOnHand',

    // Legacy category IDs (backward compat with old extractions)
    'INVESTMENT_EQUITY': 'passiveInvestmentsValue',
    'INVESTMENT_FIXED_INCOME': 'investmentFunds.fixed_income',
    'INCOME_INTEREST': null,
    'EXPENSE_UTILITY': null,
    'EXPENSE_GROCERY': null,
    'EXPENSE_TRANSPORT': null,
    'EXPENSE_INSURANCE': null,

    // Legacy shorthand categories (from Plaid or old imports)
    'CHECKING': 'checkingAccounts',
    'SAVINGS': 'savingsAccounts',
    'CASH': 'cashOnHand',
    'MONEY_MARKET': 'savingsAccounts',
    'CD': 'savingsAccounts',
    'LIQUID': 'checkingAccounts',
    'STOCKS': 'passiveInvestmentsValue',
    'EQUITY': 'passiveInvestmentsValue',
    'ETF': 'passiveInvestmentsValue',
    'MUTUAL_FUNDS': 'passiveInvestmentsValue',
    'INDEX_FUNDS': 'passiveInvestmentsValue',
    'BONDS': 'investmentFunds.fixed_income',
    'FIXED_INCOME': 'investmentFunds.fixed_income',
    'DIVIDENDS': 'dividends',
    'ACTIVE_TRADING': 'activeInvestments',
    'OPTIONS': 'activeInvestments',
    'PROXY_30': 'passiveInvestmentsValue',
    'PROXY_100': 'activeInvestments',
    'RETIREMENT': 'fourOhOneKVestedBalance',
    '401K': 'fourOhOneKVestedBalance',
    'IRA': 'traditionalIRABalance',
    'ROTH_IRA': 'rothIRAContributions',
    'PENSION': 'fourOhOneKVestedBalance',
    'CRYPTOCURRENCY': 'cryptoCurrency',
    'BITCOIN': 'cryptoCurrency',
    'ETHEREUM': 'cryptoCurrency',
    'STAKING': 'stakedAssets',
    'NFT': 'cryptoTrading',
    'GOLD': 'goldInvestmentValue',
    'SILVER': 'silverInvestmentValue',
    'METALS': 'goldInvestmentValue',
    'GOLD_FULL': 'goldInvestmentValue',
    'SILVER_FULL': 'silverInvestmentValue',
    'BUSINESS': 'businessCashAndReceivables',
    'INVENTORY': 'businessInventory',
    'RECEIVABLES': 'goodDebtOwedToYou',
    'CREDIT_CARD': 'creditCardBalance',
    'DEBT': 'unpaidBills',
    'LOAN': null,
    'EXPENSE': 'monthlyLivingExpenses',
    'LIABILITY': 'unpaidBills',
    'EXEMPT': null,
    'DEDUCTIBLE': null,

    // Account types, which accounts added by hand use as their category
    'BROKERAGE': 'passiveInvestmentsValue',
    'CRYPTO_WALLET': 'cryptoCurrency',
    'HSA': 'hsaBalance',
    '529': 'educationSavings',
};
// Categories missing from this list, such as TRUST and REAL_ESTATE, are reported by importNotice.
// A property's value could be a home, a rental or land for sale, and only some of those count.

/**
 * Question context to relevant categories mapping
 */
const CONTEXT_TO_CATEGORIES: Record<QuestionContext, string[]> = {
    'liquid-assets': [
        'CASH_CHECKING', 'CASH_SAVINGS', 'CASH_ON_HAND', 'CASH_DIGITAL_WALLET',
        'CHECKING', 'SAVINGS', 'CASH', 'MONEY_MARKET', 'CD', 'LIQUID',
        'BROKERAGE_CASH', 'SWEEP', 'CASH_SWEEP',
    ],
    'investments': [
        'INVESTMENT_STOCK', 'INVESTMENT_MUTUAL_FUND', 'INVESTMENT_BOND', 'INVESTMENT_ACTIVE',
        'INVESTMENT_REIT', 'INCOME_DIVIDEND', 'INVESTMENT_EQUITY', 'INVESTMENT_FIXED_INCOME',
        'STOCKS', 'EQUITY', 'ETF', 'MUTUAL_FUNDS', 'INDEX_FUNDS', 'BONDS',
        'FIXED_INCOME', 'DIVIDENDS', 'ACTIVE_TRADING', 'OPTIONS', 'PROXY_30', 'PROXY_100',
        'BROKERAGE', 'SECURITIES',
        'RETIREMENT_401K', 'RETIREMENT_IRA', 'RETIREMENT_ROTH', 'RETIREMENT_HSA',
        'RETIREMENT', '401K', 'IRA', 'ROTH_IRA', 'PENSION', 'HSA', '529', 'EDUCATION_529',
    ],
    'retirement': [
        ...Object.keys(PENSION_CATEGORIES),
        'RETIREMENT_401K', 'RETIREMENT_IRA', 'RETIREMENT_ROTH', 'RETIREMENT_HSA',
        'RETIREMENT', '401K', 'IRA', 'ROTH_IRA', 'PENSION', 'HSA', '529', 'EDUCATION_529', '403B', '457',
        'INVESTMENT_STOCK', 'INVESTMENT_MUTUAL_FUND', 'INVESTMENT_BOND',
        'STOCKS', 'EQUITY', 'ETF', 'MUTUAL_FUNDS', 'INDEX_FUNDS', 'BONDS', 'FIXED_INCOME',
        'BROKERAGE', 'SECURITIES',
    ],
    'crypto': [
        'CRYPTO', 'CRYPTO_STAKED', 'CRYPTO_WALLET',
        'CRYPTOCURRENCY', 'BITCOIN', 'ETHEREUM', 'STAKING', 'NFT',
        'DEFI', 'WALLET', 'ALTCOIN', 'TOKEN',
    ],
    'precious-metals': [
        'COMMODITY_GOLD', 'COMMODITY_SILVER',
        'GOLD', 'SILVER', 'METALS', 'GOLD_FULL', 'SILVER_FULL',
        'BULLION', 'COINS', 'PLATINUM', 'PALLADIUM',
    ],
    'real-estate': [
        'REAL_ESTATE', 'PROPERTY', 'RENTAL', 'REIT', 'MORTGAGE_ASSET',
        'INVESTMENT_REIT',
    ],
    'business': [
        'BUSINESS', 'INVENTORY', 'RECEIVABLES', 'REVENUE', 'COMMERCIAL',
    ],
    'trusts': [
        'TRUST', 'TRUSTEE', 'BENEFICIARY', 'ESTATE',
    ],
    'debts': [
        'LIABILITY_CREDIT_CARD', 'LIABILITY_LOAN',
        'CREDIT_CARD', 'DEBT', 'LOAN', 'LIABILITY', 'EXPENSE',
        'MORTGAGE', 'AUTO_LOAN', 'STUDENT_LOAN', 'PERSONAL_LOAN', 'HOME_EQUITY',
        'BALANCE', 'OWED', 'PAYABLE', 'CREDIT_LINE',
    ],
};

/**
 * Check if an account is relevant for a given question context
 */
export function isAccountRelevantForContext(
    lineItems: AssetLineItem[],
    context: QuestionContext
): boolean {
    const relevantCategories = CONTEXT_TO_CATEGORIES[context] || [];
    return lineItems.some(item => {
        const category = (item.zakat_category || item.inferred_category || '').toUpperCase();
        return relevantCategories.includes(category);
    });
}

/**
 * Filter accounts to those relevant for a given context
 */
export function filterRelevantAccounts<T extends {
    id: string;
    updated_at?: string;
    created_at?: string;
    lineItems?: AssetLineItem[];
}>(
    accounts: T[],
    context: QuestionContext,
    maxAgeMonths: number = 6
): T[] {
    const cutoffDate = new Date();
    cutoffDate.setMonth(cutoffDate.getMonth() - maxAgeMonths);

    return accounts.filter(account => {
        const accountDate = new Date(account.updated_at || account.created_at || 0);
        if (accountDate < cutoffDate) return false;

        if (account.lineItems && account.lineItems.length > 0) {
            return isAccountRelevantForContext(account.lineItems, context);
        }

        return true;
    });
}

type ImportedItem = { category: string; amount: number; description?: string };

/** Exempt items used to be saved as OTHER, which counts as cash, so the original category wins. */
const savedItem = (item: AssetLineItem): ImportedItem => ({
    category: (item.inferred_category?.toUpperCase() === 'EXEMPT' && 'EXEMPT') || item.zakat_category || item.inferred_category || 'OTHER',
    amount: item.amount,
    description: item.description,
});
const extractedItem = (item: ExtractionLineItem): ImportedItem => ({
    category: item.inferredCategory || 'OTHER',
    amount: item.amount,
    description: item.description,
});

/**
 * The form field for a category: null when it is left out on purpose, undefined when the category
 * is unknown. Everything held inside a retirement account, HSA or 529 plan counts towards that account,
 * whatever it is invested in.
 */
function fieldFor(category: string, accountType?: string): AmountField | null | undefined {
    const id = category.toUpperCase();
    if (id === 'EXEMPT' || id === 'DEDUCTIBLE') return null;
    if (accountType === 'PENSION') return CATEGORY_TO_FIELDS[getPensionCategory(id)];
    const container = SINGLE_FIELD_ACCOUNTS.includes(accountType as AccountType)
        ? ACCOUNT_TYPE_ZAKAT_FIELD_OVERRIDE[accountType as AccountType]
        : undefined;
    return (!id.startsWith('LIABILITY') && container) || CATEGORY_TO_FIELDS[id];
}

/** Sum categorized amounts into form fields. */
function sumIntoFields(items: ImportedItem[], accountType?: string): Partial<ZakatFormData> {
    return items.reduce<Partial<ZakatFormData>>((updates, { category, amount }) => {
        const field = fieldFor(category, accountType);
        return field ? { ...updates, ...setAmount(updates, field, getAmount(updates, field) + amount) } : updates;
    }, {});
}

/** Form fields filled by the line items of a saved account. */
export function mapLineItemsToFormData(lineItems: AssetLineItem[], accountType?: string): Partial<ZakatFormData> {
    return sumIntoFields(lineItems.map(savedItem), accountType);
}

/** Form fields filled by the line items the AI read from a statement. */
export function mapExtractionToFormData(lineItems: ExtractionLineItem[], accountType?: string): Partial<ZakatFormData> {
    return sumIntoFields(lineItems.map(extractedItem), accountType);
}

const LOAN_BALANCE_NOTICE = "Loan balances aren't added for you. Enter your monthly payment in the debts step.";

/** What the person still has to enter themselves, or undefined if nothing was left out unexpectedly. */
function importNotice(items: ImportedItem[], currency: string, accountType?: string): string | undefined {
    const unknown = items.filter(({ category, amount }) => amount && fieldFor(category, accountType) === undefined);
    const notices = [
        ...(unknown.length
            ? [`Not added: ${unknown.map(({ description, category, amount }) => `${description || category} (${formatCurrency(amount, currency)})`).join(', ')}. Enter it in the step it belongs to.`]
            : []),
        ...(items.some(({ category }) => ['LIABILITY_LOAN', 'LOAN'].includes(category.toUpperCase())) ? [LOAN_BALANCE_NOTICE] : []),
    ];
    return notices.join(' ') || undefined;
}

export const extractionNotice = (lineItems: ExtractionLineItem[], currency: string, accountType?: string) =>
    importNotice(lineItems.map(extractedItem), currency, accountType);

export const savedAccountNotice = (lineItems: AssetLineItem[], currency: string, accountType?: string) =>
    importNotice(lineItems.map(savedItem), currency, accountType);

/**
 * Get all form fields that would be updated by an account's line items
 */
export function getAffectedFormFields(lineItems: AssetLineItem[]): string[] {
    const fields = new Set<string>();

    for (const item of lineItems) {
        const category = (item.zakat_category || item.inferred_category || 'OTHER').toUpperCase();
        const fieldName = CATEGORY_TO_FIELDS[category];
        if (fieldName) {
            fields.add(fieldName);
        }
    }

    return Array.from(fields);
}

/**
 * Get human-readable labels for affected question areas
 */
export function getAffectedQuestionLabels(lineItems: AssetLineItem[]): string[] {
    const fields = getAffectedFormFields(lineItems);
    const labels = new Set<string>();

    for (const field of fields) {
        if (['checkingAccounts', 'savingsAccounts', 'cashOnHand', 'digitalWallets'].includes(field)) {
            labels.add('Liquid Assets');
        } else if (['passiveInvestmentsValue', 'activeInvestments', 'dividends', 'reitsValue'].includes(field) || field.startsWith('investmentFunds.')) {
            labels.add('Investments');
        } else if (['fourOhOneKVestedBalance', 'traditionalIRABalance', 'rothIRAContributions', 'hsaBalance', 'educationSavings'].includes(field) || field.startsWith('pensionFunds.')) {
            labels.add('Retirement');
        } else if (['cryptoCurrency', 'cryptoTrading', 'stakedAssets'].includes(field)) {
            labels.add('Crypto');
        } else if (['goldInvestmentValue', 'goldJewelryValue', 'silverInvestmentValue', 'silverJewelryValue'].includes(field)) {
            labels.add('Precious Metals');
        } else if (['creditCardBalance', 'studentLoansDue', 'unpaidBills'].includes(field)) {
            labels.add('Debts');
        }
    }

    return Array.from(labels);
}

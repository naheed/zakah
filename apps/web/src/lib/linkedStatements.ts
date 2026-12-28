/* Copyright (C) 2026 ZakatFlow · AGPL-3.0-or-later */
/** Turns what a linked bank returned into statements, so that they are added and saved in the same way. */
import { toDay } from '@zakatflow/core';
import type { AccountType } from '@/types/assets';
import { LINKED_DEBT_CATEGORY, mapExtractionToFormData, plaidSubtypeToAccountType } from '@/lib/accountImportMapper';
import type { NewStatement } from '@/lib/statements';

/** Account payload returned by plaid-exchange-token */
export interface PlaidAccountPayload {
    account_id: string;
    name: string;
    official_name: string | null;
    type: string;
    subtype: string | null;
    mask: string | null;
    balance_current: number | null;
    balance_available: number | null;
    balance_iso_currency_code: string;
    is_active_trader: boolean;
}

/** Holding payload returned by plaid-exchange-token */
export interface PlaidHoldingPayload {
    account_id: string;
    security_id: string;
    name: string | null;
    ticker_symbol: string | null;
    security_type: string | null;
    quantity: number;
    cost_basis: number | null;
    institution_price: number;
    institution_value: number;
    iso_currency_code: string | null;
    institution_price_as_of: string | null;
}

/**
 * Plaid reports bond funds and gold funds only as funds, and they count differently from shares.
 * A name that does not settle it stays a share fund, which the person can change.
 */
function fundCategoryFromName(name: string, isETF: boolean): string | undefined {
    const isMixed = /\b(stocks?|equity|equities|balanced|allocation|sukuk)\b/i.test(name);
    if (!isMixed && /\b(bonds?|treasur(y|ies)|t-bills?|fixed income|gilts?)\b/i.test(name)) return 'INVESTMENT_BOND';
    // Many gold mutual funds hold mining shares, so only an ETF that names the metal itself counts
    if (isETF && /\b(trust|physical|(mini)?shares)\b/i.test(name) && !/\b(miners?|mining|producers|equity|leveraged|short|covered|[23]x)\b/i.test(name)) {
        if (/\bgold\b/i.test(name)) return 'COMMODITY_GOLD';
        if (/\bsilver\b/i.test(name)) return 'COMMODITY_SILVER';
    }
    return undefined;
}

/**
 * Map a Plaid security_type to an inferred category for zakat_category mapping.
 */
export function plaidSecurityToCategory(securityType: string | null, name?: string | null): string {
    const t = (securityType || '').toLowerCase();
    if (['etf', 'mutual fund'].includes(t)) {
        const category = fundCategoryFromName(name ?? '', t === 'etf');
        if (category) return category;
    }
    if (['equity', 'stock'].includes(t)) return 'INVESTMENT_STOCK';
    if (['mutual fund'].includes(t)) return 'INVESTMENT_MUTUAL_FUND';
    if (['etf'].includes(t)) return 'INVESTMENT_STOCK';
    if (['fixed income', 'bond'].includes(t)) return 'INVESTMENT_BOND';
    if (['derivative', 'option'].includes(t)) return 'INVESTMENT_ACTIVE';
    if (['cryptocurrency'].includes(t)) return 'CRYPTO';
    if (['cash'].includes(t)) return 'CASH_SAVINGS';
    return 'OTHER';
}

/** The category of a linked account that came without holdings, so only its balance is known. */
function balanceCategory(plaidType: string, accountType: AccountType): string {
    if (LINKED_DEBT_CATEGORY[plaidType]) return LINKED_DEBT_CATEGORY[plaidType];
    if (accountType === 'CHECKING') return 'CASH_CHECKING';
    if (accountType === 'SAVINGS') return 'CASH_SAVINGS';
    return accountType;
}

/** The category of everything held in an account that counts as one kind. */
const ACCOUNT_CATEGORY: Partial<Record<AccountType, string>> = {
    RETIREMENT_401K: 'RETIREMENT_401K', RETIREMENT_IRA: 'RETIREMENT_IRA', ROTH_IRA: 'RETIREMENT_ROTH', HSA: 'RETIREMENT_HSA',
    EDUCATION_529: 'EDUCATION_529',
};

/** One statement for each account, with today's balance or holdings. */
export function toStatements(accounts: PlaidAccountPayload[], holdings: PlaidHoldingPayload[], institutionName = 'Connected bank'): NewStatement[] {
    return accounts.map(account => {
        const accountType = plaidSubtypeToAccountType(account.type, account.subtype);
        const accountName = account.official_name || account.name || 'Account';
        const wholeAccount = ACCOUNT_CATEGORY[accountType];
        const held = holdings.filter(holding => holding.account_id === account.account_id);
        const lineItems = held.length > 0
            ? held.map(holding => ({
                description: holding.name || holding.ticker_symbol || 'Unknown holding',
                amount: holding.institution_value,
                inferredCategory: wholeAccount ?? plaidSecurityToCategory(holding.security_type, holding.name),
            }))
            : (account.balance_current ?? 0) > 0
                ? [{ description: `${accountName} balance`, amount: account.balance_current!, inferredCategory: wholeAccount ?? balanceCategory(account.type, accountType) }]
                : [];
        return {
            fileName: accountName, institutionName, accountName, accountId: account.mask || undefined, accountType,
            currency: account.balance_iso_currency_code || 'USD', documentDate: toDay(), summary: '', mimeType: '', lineItems, extractedData: mapExtractionToFormData(lineItems, accountType),
        };
    });
}

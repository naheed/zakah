/*
 * Copyright (C) 2026 ZakatFlow
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU Affero General Public License as published
 * by the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 *
 * Saves what Plaid returned, encrypted with the account's key. Only ids stay readable, for joins.
 *
 * Also bridges Plaid data into the asset_accounts/snapshots/line_items pipeline
 * for Zakat calculations.
 *
 * @see docs/PLAID_USER_KEY_ENCRYPTION.md
 */

import { supabase } from '@/integrations/supabase/runtimeClient';
import { toDay } from '@zakatflow/core';
import { AccountType } from '@/types/assets';
import { plaidSubtypeToAccountType, LINKED_DEBT_CATEGORY } from '@/lib/accountImportMapper';
import { insertLineItems } from '@/hooks/useAssetPersistence';
import { sealRow } from '../../supabase/functions/_shared/savedData';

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

/**
 * Persist Plaid accounts and holdings to the database.
 *
 * Also creates asset_accounts, asset_snapshots, and asset_line_items for
 * the Zakat calculation pipeline when portfolioId is provided.
 */
export async function persistPlaidData(
    plaidItemId: string,
    accounts: PlaidAccountPayload[],
    holdings: PlaidHoldingPayload[],
    key: CryptoKey,
    portfolioId?: string | null,
    institution?: { name?: string; institution_id?: string } | null
): Promise<{ success: boolean; error?: string }> {
    const accountIdToPlaidAccountId: Record<string, string> = {};
    const accountIdToAccountType: Record<string, AccountType> = {};

    try {
        const { error: itemError } = await supabase
            .from('plaid_items')
            .update(await sealRow('plaid_items', { institution_id: institution?.institution_id ?? null, institution_name: institution?.name ?? null }, key))
            .eq('id', plaidItemId);
        if (itemError) return { success: false, error: itemError.message };

        for (const account of accounts) {
            const accountType = plaidSubtypeToAccountType(account.type, account.subtype);
            accountIdToAccountType[account.account_id] = accountType;

            const { data: row, error } = await supabase
                .from('plaid_accounts')
                .insert(await sealRow('plaid_accounts', {
                    plaid_item_id: plaidItemId,
                    account_id: account.account_id,
                    name: account.name,
                    official_name: account.official_name,
                    type: account.type,
                    subtype: account.subtype,
                    mask: account.mask,
                    balance_current: account.balance_current,
                    balance_available: account.balance_available,
                    balance_iso_currency_code: account.balance_iso_currency_code,
                    is_active_trader: account.is_active_trader,
                    last_synced_at: new Date().toISOString(),
                }, key))
                .select('id')
                .single();

            if (error) {
                console.error('[plaidEncryptedPersistence] Insert plaid_accounts failed:', error);
                return { success: false, error: error.message };
            }
            if (row?.id) {
                accountIdToPlaidAccountId[account.account_id] = row.id;
            }

            // Bridge to asset pipeline if portfolioId is available
            if (portfolioId) {
                const displayName = account.official_name || account.name || 'Plaid Account';
                const instName = institution?.name || 'Connected Bank';

                const { data: assetAccount, error: assetError } = await supabase
                    .from('asset_accounts')
                    .insert(await sealRow('asset_accounts', {
                        portfolio_id: portfolioId,
                        institution_name: instName,
                        type: accountType as string,
                        name: displayName,
                        mask: account.mask || null,
                    }, key))
                    .select('id')
                    .single();

                if (assetError) {
                    console.error('[plaidEncryptedPersistence] Create asset_account failed:', assetError);
                } else if (assetAccount?.id) {
                    // Link plaid_account -> asset_account
                    await supabase
                        .from('plaid_accounts')
                        .update({ asset_account_id: assetAccount.id })
                        .eq('id', row?.id);

                    // Create snapshot for this account
                    const accountHoldings = holdings.filter(h => h.account_id === account.account_id);
                    const isRetirementOverride = ['RETIREMENT_401K', 'RETIREMENT_IRA', 'ROTH_IRA', 'HSA'].includes(accountType);

                    // For depository accounts with no holdings, use balance as the single line item
                    const lineItems = accountHoldings.length > 0
                        ? accountHoldings.map(h => {
                            const inferredCategory = isRetirementOverride
                                ? `RETIREMENT_${accountType === 'ROTH_IRA' ? 'ROTH' : accountType === 'RETIREMENT_IRA' ? 'IRA' : accountType === 'HSA' ? 'HSA' : '401K'}`
                                : plaidSecurityToCategory(h.security_type, h.name);
                            return {
                                description: h.name || h.ticker_symbol || 'Unknown Holding',
                                amount: h.institution_value,
                                inferredCategory,
                            };
                        })
                        : (account.balance_current != null && account.balance_current > 0)
                            ? [{
                                description: `${displayName} Balance`,
                                amount: account.balance_current,
                                inferredCategory: isRetirementOverride
                                    ? `RETIREMENT_${accountType === 'ROTH_IRA' ? 'ROTH' : accountType === 'RETIREMENT_IRA' ? 'IRA' : accountType === 'HSA' ? 'HSA' : '401K'}`
                                    : balanceCategory(account.type, accountType),
                            }]
                            : [];

                    if (lineItems.length > 0) {
                        const totalValue = lineItems.reduce((sum, li) => sum + li.amount, 0);
                        const statementDate = toDay();

                        const { data: snapshot, error: snapError } = await supabase
                            .from('asset_snapshots')
                            .insert(await sealRow('asset_snapshots', {
                                account_id: assetAccount.id,
                                statement_date: statementDate,
                                total_value: totalValue,
                                method: 'PLAID_API',
                                status: 'CONFIRMED',
                            }, key))
                            .select('id')
                            .single();

                        if (snapError) {
                            console.error('[plaidEncryptedPersistence] Create snapshot failed:', snapError);
                        } else if (snapshot?.id) {
                            const { error: liError } = await insertLineItems(snapshot.id, lineItems, key);
                            if (liError) {
                                console.error('[plaidEncryptedPersistence] Insert line items failed:', liError);
                            }
                        }
                    }
                }
            }
        }

        // Persist holdings
        for (const holding of holdings) {
            const plaidAccountId = accountIdToPlaidAccountId[holding.account_id];
            if (!plaidAccountId) {
                console.warn('[plaidEncryptedPersistence] No plaid_account_id for holding account_id', holding.account_id);
                continue;
            }

            const { error: holdError } = await supabase.from('plaid_holdings').insert(await sealRow('plaid_holdings', {
                plaid_account_id: plaidAccountId,
                security_id: holding.security_id,
                name: holding.name,
                ticker_symbol: holding.ticker_symbol,
                security_type: holding.security_type,
                quantity: holding.quantity,
                cost_basis: holding.cost_basis,
                institution_price: holding.institution_price,
                institution_value: holding.institution_value,
                iso_currency_code: holding.iso_currency_code,
                price_as_of: holding.institution_price_as_of,
            }, key));

            if (holdError) {
                console.error('[plaidEncryptedPersistence] Insert plaid_holdings failed:', holdError);
            }
        }

        return { success: true };
    } catch (err) {
        const message = err instanceof Error ? err.message : 'Unknown error';
        console.error('[plaidEncryptedPersistence] Error:', message);
        return { success: false, error: message };
    }
}

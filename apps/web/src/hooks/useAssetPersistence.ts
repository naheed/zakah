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

import { useState, useCallback } from 'react';
import { toDay } from '@zakatflow/core';
import { supabase } from '@/integrations/supabase/runtimeClient';
import { useAuth } from '@/hooks/useAuth';
import { LockedError, getAccountKey, useAccountKeyVersion } from '@/lib/accountKey';
import { getPersistenceMode } from '@/lib/CryptoService';
import { readRows } from '@/lib/savedRows';
import { LINKED_DEBT_CATEGORY, plaidSubtypeToAccountType } from '@/lib/accountImportMapper';
import { sealRow } from '../../supabase/functions/_shared/savedData';
import {
    AssetPortfolio,
    AssetAccount,
    AssetSnapshot,
    AssetLineItem,
    AccountType,
    ZakatCategory
} from '@/types/assets';
import type { NewStatement } from '@/lib/statements';
import { ExtractionLineItem } from '@/hooks/useDocumentParsingV2';

/**
 * Maps extraction or Plaid legacy category IDs to Structural Asset Categories.
 * Preserves the true semantic identity (AssetCategory['id']) rather than mutating
 * into mathematical rules at import time.
 */
export function mapToAssetCategory(inferredCategory: string): string {
    const cat = inferredCategory.toUpperCase();

    // Map legacy Plaid / AI extraction strings to the new structural ZMCS categories.
    // If the category is already a valid ZMCS structural class (e.g. INVESTMENT_STOCK from V2),
    // we preserve it and pass it through.
    const LEGACY_MAPPING_FALLBACKS: Record<string, string> = {
        // Plaid & Legacy Core System Mappings -> ZMCS Structural Classes
        'CHECKING': 'CASH_CHECKING',
        'DEPOSITORY_CHECKING': 'CASH_CHECKING',
        'SAVINGS': 'CASH_SAVINGS',
        'DEPOSITORY_SAVINGS': 'CASH_SAVINGS',
        'MONEY_MARKET': 'CASH_SAVINGS',
        'CASH': 'CASH_ON_HAND',

        'EQUITY': 'INVESTMENT_STOCK',
        'STOCK': 'INVESTMENT_STOCK',
        'ETF': 'INVESTMENT_STOCK',
        'MUTUAL_FUND': 'INVESTMENT_MUTUAL_FUND',
        'MUTUAL_FUNDS': 'INVESTMENT_MUTUAL_FUND',

        'BOND': 'INVESTMENT_BOND',
        'FIXED_INCOME': 'INVESTMENT_BOND',

        '401K': 'RETIREMENT_401K',
        'RETIREMENT': 'RETIREMENT_401K',
        'IRA': 'RETIREMENT_IRA',
        'ROTH_IRA': 'RETIREMENT_ROTH',
        'TRADITIONAL_IRA': 'RETIREMENT_IRA',

        'CRYPTOCURRENCY': 'CRYPTO',
        'DIGITAL_CURRENCY': 'CRYPTO',

        'CREDIT_CARD_DEBT': 'LIABILITY_CREDIT_CARD',
        'CREDIT_CARD': 'LIABILITY_CREDIT_CARD',
        'LIABILITY': 'LIABILITY_LOAN',
        'LOAN': 'LIABILITY_LOAN',
        'DEBT': 'LIABILITY_LOAN',
        'STUDENT_LOAN': 'LIABILITY_LOAN',
        'MORTGAGE': 'LIABILITY_LOAN',

        // Explicitly strip the old mathematical rules if they were somehow submitted
        'PROXY_30': 'INVESTMENT_STOCK',
        'PROXY_100': 'INVESTMENT_ACTIVE',
        'LIQUID': 'CASH_ON_HAND',
    };

    return LEGACY_MAPPING_FALLBACKS[cat] ?? cat;
}

// Infer account type from wizard step
export function inferAccountTypeFromStep(stepId: string): AccountType {
    switch (stepId) {
        case 'liquid-assets':
            return 'CHECKING';
        case 'investments':
            return 'BROKERAGE';
        case 'retirement':
            return 'RETIREMENT_401K';
        case 'crypto':
            return 'CRYPTO_WALLET';
        case 'trusts':
            return 'TRUST';
        case 'precious-metals':
            return 'METALS';
        case 'business':
            return 'BUSINESS';
        case 'real-estate':
            return 'REAL_ESTATE';
        default:
            return 'OTHER';
    }
}

/** Shown to a person who chose "This Device Only". */
export const DEVICE_ONLY = 'You chose to keep your data on this device only, so accounts are not saved. To save them, change this in Settings.';

interface PersistResult {
    success: boolean;
    accountId?: string;
    snapshotId?: string;
    skipped?: boolean;
    error?: string;
}

/** Encrypts a statement's items. */
async function insertLineItems(
    snapshotId: string, items: { description: string; amount: number; inferredCategory: string }[], key: CryptoKey,
) {
    const rows = await Promise.all(items.map(item => sealRow('asset_line_items', {
        snapshot_id: snapshotId,
        description: item.description || 'Unknown Asset',
        amount: item.amount || 0,
        raw_category: item.inferredCategory || 'OTHER',
        inferred_category: item.inferredCategory || 'OTHER',
        zakat_category: mapToAssetCategory(item.inferredCategory),
    }, key)));
    return supabase.from('asset_line_items').insert(rows);
}

/** Dates are encrypted, so the browser sorts. Of two for the same date, the one saved last holds the corrections. */
const newestFirst = <T extends { statement_date: string; created_at: string | null }>(snapshots: T[]) =>
    [...snapshots].sort((a, b) => b.statement_date.localeCompare(a.statement_date) || (b.created_at ?? '').localeCompare(a.created_at ?? ''));

/** Statements saved before pounds were added have no currency. They were shown in dollars. */
const withCurrency = <T extends object>(snapshot: T): T & { currency: string } => ({ currency: 'USD', ...snapshot });

const listItems = (items: { description: string; amount: number; category: string | null }[]) =>
    JSON.stringify(items.map(({ description, amount, category }) => [description, amount, category]).sort());

export type AccountWithItems = AssetAccount & { lineItems: AssetLineItem[] };

/** The person's portfolios, oldest first. Many people have more than one, because the site used to add them by mistake. */
async function portfolioIds(userId: string): Promise<string[]> {
    const { data, error } = await supabase.from('portfolios').select('id').eq('user_id', userId).order('created_at');
    // Not the same as having none: that would add another portfolio
    if (error) throw new Error(error.message);
    return data.map(portfolio => portfolio.id);
}

/** The portfolio that new accounts go into. */
export async function getOrCreatePortfolio(userId: string): Promise<string> {
    const [oldest] = await portfolioIds(userId);
    if (oldest) return oldest;
    const { data, error } = await supabase.from('portfolios').insert({ user_id: userId, currency: 'USD' }).select('id').single();
    if (error) throw new Error(error.message);
    return data.id;
}

/** The accounts in all of the person's portfolios, last changed first. */
async function readAccounts(userId: string) {
    const accounts = await readRows('asset_accounts', 'portfolio_id', await portfolioIds(userId), userId);
    return accounts.sort((a, b) => (b.updated_at ?? '').localeCompare(a.updated_at ?? ''));
}

export function useAssetPersistence() {
    const { user } = useAuth();
    // Gives the functions below a new identity once the data can be opened, so that pages load it again
    const keyVersion = useAccountKeyVersion();
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    // Find account by institution AND account name/mask
    const findAccount = useCallback(async (
        userId: string,
        institutionName: string,
        accountName?: string,
        mask?: string
    ) => {
        const normalize = (text?: string | null) => (text || '').toLowerCase().trim();

        const institution = normalize(institutionName);
        const candidates = (await readAccounts(userId)).filter(account => {
            const existing = normalize(account.institution_name);
            return existing.includes(institution) || institution.includes(existing);
        });

        // The number decides. Two accounts can share a name, such as "Checking", so a name counts only
        // when one of the two has no number. Anything less certain becomes a new account.
        const match = (mask && candidates.find(account => account.mask === mask))
            || (accountName && candidates.find(account =>
                normalize(account.name) === normalize(accountName) && !(mask && account.mask)));
        return match || null;
    }, []);

    // Create a new account
    const createAccount = useCallback(async (
        portfolioId: string,
        institutionName: string,
        accountType: AccountType,
        key: CryptoKey,
        name?: string,
        mask?: string
    ): Promise<string | null> => {
        const { data, error } = await supabase
            .from('asset_accounts')
            .insert(await sealRow('asset_accounts', {
                portfolio_id: portfolioId,
                institution_name: institutionName,
                type: accountType as string,
                name: name || `${institutionName} Account`,
                mask: mask || null,
            }, key))
            .select('id')
            .single();

        if (error) {
            console.error('Error creating account:', error);
            return null;
        }
        return data?.id || null;
    }, []);

    /** The snapshots of these accounts, newest first. */
    const loadSnapshots = useCallback(async (userId: string, accountIds: string[]) => {
        return newestFirst(await readRows('asset_snapshots', 'account_id', accountIds, userId)).map(withCurrency);
    }, []);

    // Create snapshot with line items
    const createSnapshot = useCallback(async (
        accountId: string,
        statementDate: string,
        lineItems: ExtractionLineItem[],
        key: CryptoKey,
        currency: string,
        method: 'MANUAL' | 'PDF_PARSE' | 'PLAID_API' = 'PDF_PARSE'
    ): Promise<string | null> => {
        const { data: snapshot, error: snapshotError } = await supabase
            .from('asset_snapshots')
            .insert(await sealRow('asset_snapshots', {
                account_id: accountId,
                statement_date: statementDate,
                total_value: lineItems.reduce((sum, item) => sum + item.amount, 0),
                currency,
                method: method,
                status: 'CONFIRMED',
            }, key))
            .select('id')
            .single();

        if (snapshotError || !snapshot) {
            console.error('Error creating snapshot:', snapshotError);
            return null;
        }

        const { error: lineItemsError } = await insertLineItems(snapshot.id, lineItems, key);
        if (lineItemsError) console.error('Error creating line items:', lineItemsError);

        return snapshot.id;
    }, []);

    // Main function: Persist extraction result to V2 tables
    const persistExtraction = useCallback(async (
        institutionName: string,
        statementDate: string | undefined,
        lineItems: ExtractionLineItem[],
        currency: string,
        stepId?: string,
        accountName?: string,
        accountId?: string,
        confirmedAccountType?: string,
        method: 'PDF_PARSE' | 'PLAID_API' = 'PDF_PARSE'
    ): Promise<PersistResult> => {
        if (!user) {
            return { success: false, error: 'User not authenticated' };
        }

        setLoading(true);
        setError(null);

        try {
            if (await getPersistenceMode() === 'local') throw new Error(DEVICE_ONLY);
            // Before anything is stored, so that nothing is saved in readable form when the key can't be reached
            const key = await getAccountKey(user.id);
            const portfolioId = await getOrCreatePortfolio(user.id);

            const existing = await findAccount(user.id, institutionName, accountName, accountId);
            let dbAccountId = existing?.id ?? '';
            if (existing) {
                // The person just confirmed the kind of account, so it corrects one that was saved wrongly
                const type = confirmedAccountType && confirmedAccountType !== 'OTHER' ? confirmedAccountType : existing.type;
                const mask = existing.mask || accountId || null;
                if (type !== existing.type || mask !== (existing.mask || null)) {
                    const { institution_name, name } = existing;
                    const { error } = await supabase.from('asset_accounts')
                        .update(await sealRow('asset_accounts', { institution_name, name, mask, type }, key)).eq('id', existing.id);
                    if (error) throw new Error(error.message);
                }
            } else {
                const accountType = (confirmedAccountType as AccountType) || (stepId ? inferAccountTypeFromStep(stepId) : 'OTHER');
                const displayName = accountName || `${institutionName} Account`;
                const newAccountId = await createAccount(portfolioId, institutionName, accountType, key, displayName, accountId);
                if (!newAccountId) {
                    throw new Error('Failed to create account');
                }
                dbAccountId = newAccountId;
            }

            const date = statementDate || toDay();
            // A correction is saved as a newer version of the same statement
            const saved = (await loadSnapshots(user.id, [dbAccountId])).find(snapshot => snapshot.statement_date === date);
            const isDuplicate = !!saved && saved.currency === currency && listItems((await readRows('asset_line_items', 'snapshot_id', [saved.id], user.id))
                .map(item => ({ ...item, category: item.inferred_category }))) === listItems(lineItems
                .map(item => ({ description: item.description || 'Unknown Asset', amount: item.amount || 0, category: item.inferredCategory || 'OTHER' })));

            if (isDuplicate) {
                setLoading(false);
                return {
                    success: true,
                    accountId: dbAccountId,
                    skipped: true
                };
            }

            const snapshotId = await createSnapshot(dbAccountId, date, lineItems, key, currency, method);
            if (!snapshotId) {
                throw new Error('Failed to create snapshot');
            }

            setLoading(false);
            return {
                success: true,
                accountId: dbAccountId,
                snapshotId,
                skipped: false,
            };

        } catch (err) {
            const errorMessage = err instanceof Error ? err.message : 'Unknown error';
            setError(errorMessage);
            setLoading(false);
            return { success: false, error: errorMessage };
        }
    }, [user, findAccount, createAccount, loadSnapshots, createSnapshot]);

    const saveStatement = useCallback((doc: NewStatement, method?: 'PDF_PARSE' | 'PLAID_API') => persistExtraction(
        doc.institutionName, doc.documentDate, doc.lineItems ?? [], doc.currency, undefined, doc.accountName, doc.accountId, doc.accountType, method,
    ), [persistExtraction]);

    /** The person's accounts, each with its newest snapshot. */
    const loadAccounts = useCallback(async (userId: string) => {
        const accounts = await readAccounts(userId);
        const snapshots = await loadSnapshots(userId, accounts.map(account => account.id));
        return accounts.map(account => {
            const latest = snapshots.find(snapshot => snapshot.account_id === account.id);
            return {
                account: { ...account, type: account.type as AccountType, mask: account.mask || '', balance: latest?.total_value || 0, currency: latest?.currency, statement_date: latest?.statement_date } as AssetAccount,
                snapshotId: latest?.id,
            };
        });
    }, [loadSnapshots]);

    const loadLineItems = useCallback(async (userId: string, snapshotIds: string[]) => {
        return (await readRows('asset_line_items', 'snapshot_id', snapshotIds, userId))
            .map(item => ({ ...item, zakat_category: item.zakat_category as ZakatCategory })) as AssetLineItem[];
    }, []);

    /** Loads for the signed-in person. While the data is locked, the page asks for the phrase, so there is no error to report. */
    const load = useCallback(async <T,>(what: string, read: (userId: string) => Promise<T[]>): Promise<T[]> => {
        void keyVersion;
        if (!user) return [];
        try {
            return await read(user.id);
        } catch (error) {
            if (!(error instanceof LockedError)) console.error(`Error fetching ${what}:`, error);
            setError(error instanceof Error ? error.message : `Could not load ${what}`);
            return [];
        }
    }, [user, keyVersion]);

    const fetchAccounts = useCallback(
        () => load('accounts', async userId => (await loadAccounts(userId)).map(({ account }) => account)),
        [load, loadAccounts]);

    /** Accounts with the items of their newest statement. */
    const fetchAccountsWithItems = useCallback(() => load<AccountWithItems>('accounts', async userId => {
        const accounts = await loadAccounts(userId);
        const items = await loadLineItems(userId, accounts.flatMap(({ snapshotId }) => snapshotId ?? []));
        // Linked credit cards and loans used to be saved as OTHER, which counts as cash, and 529 plans as BROKERAGE
        const unclear = accounts.flatMap(({ account }) => ['OTHER', 'BROKERAGE'].includes(account.type) ? account.id : []);
        const linked = await readRows('plaid_accounts', 'asset_account_id', unclear, userId);
        return accounts.map(({ account, snapshotId }) => {
            const source = linked.find(row => row.asset_account_id === account.id);
            const debt = LINKED_DEBT_CATEGORY[source?.type ?? ''] as ZakatCategory | undefined;
            const is529 = !!source && plaidSubtypeToAccountType(source.type, source.subtype) === 'EDUCATION_529';
            const lineItems = items.filter(item => item.snapshot_id === snapshotId);
            return { ...account, type: is529 ? 'EDUCATION_529' : account.type, lineItems: debt ? lineItems.map(item => ({ ...item, inferred_category: debt, zakat_category: debt })) : lineItems };
        });
    }), [load, loadAccounts, loadLineItems]);

    const fetchSnapshots = useCallback(
        (accountId: string) => load<AssetSnapshot>('snapshots', async userId => await loadSnapshots(userId, [accountId]) as AssetSnapshot[]),
        [load, loadSnapshots]);

    const fetchLineItems = useCallback(
        (snapshotId: string) => load('line items', userId => loadLineItems(userId, [snapshotId])),
        [load, loadLineItems]);

    // Delete an account
    const deleteAccount = useCallback(async (accountId: string): Promise<boolean> => {
        const { error } = await supabase
            .from('asset_accounts')
            .delete()
            .eq('id', accountId);

        if (error) {
            console.error('Error deleting account:', error);
            return false;
        }
        return true;
    }, []);

    return {
        loading,
        error,
        persistExtraction,
        saveStatement,
        fetchAccounts,
        fetchAccountsWithItems,
        fetchSnapshots,
        fetchLineItems,
        deleteAccount,
    };
}

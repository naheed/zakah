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

export type AccountType =
    | 'CHECKING'
    | 'SAVINGS'
    | 'BROKERAGE'
    | 'RETIREMENT_401K'
    | 'RETIREMENT_IRA'
    | 'ROTH_IRA'
    | 'PENSION' // Counted by the type of fund it holds
    | 'CRYPTO_WALLET'
    | 'REAL_ESTATE'
    | 'TRUST'
    | 'METALS'
    | 'BUSINESS'
    | 'HSA'
    | 'EDUCATION_529'
    | 'OTHER';

export type ExtractionMethod = 'MANUAL' | 'PDF_PARSE' | 'PLAID_API' | 'COINBASE_API';

// Deprecated mathematical legacy types — mapped to raw asset category string IDs instead.
export type ZakatCategory = string;

export interface AssetPortfolio {
    id: string;
    user_id: string;
    created_at: string;
    updated_at: string;
    currency: string;
}

export interface AssetAccount {
    id: string;
    portfolio_id: string;
    name: string; // "Adv Plus Banking"
    institution_name: string; // "Bank of America"
    mask: string; // "...1918"
    type: AccountType;
    metadata?: Record<string, unknown>;
    balance?: number; // Computed from latest snapshot
    currency?: string; // Of the balance
    statement_date?: string; // Of the latest snapshot
    created_at: string;
    updated_at: string;
}

export interface AssetSnapshot {
    id: string;
    account_id: string;
    statement_date: string; // The date of the actual financial statement
    created_at: string; // When it was imported
    method: ExtractionMethod;
    source_document_path?: string; // Path to PDF in Supabase Storage
    total_value: number; // Verification sum
    currency: string; // Of the total and of every line item
    status: 'DRAFT' | 'CONFIRMED';
}

export interface AssetLineItem {
    id: string;
    snapshot_id: string;
    description: string; // "Apple Inc (AAPL)"
    amount: number;

    // Classification
    raw_category: string; // AI's guess: "EQUITY"
    inferred_category: string; // Internal: "STOCK_LONG_TERM"

    // Zakat Logic
    zakat_category: ZakatCategory;
    zakat_rule_override?: number; // E.g., 0.25 for 25% proxy
}

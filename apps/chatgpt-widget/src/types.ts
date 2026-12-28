/*
 * Copyright (C) 2026 ZakatFlow
 *
 * AGPL-3.0-or-later
 */

/**
 * Shared types for the ChatGPT widget package.
 * These match the structuredContent shapes returned by the MCP server tools.
 */

/** Result from the calculate_zakat tool */
export interface ZakatResult {
    zakatDue: number;
    totalAssets: number;
    totalLiabilities: number;
    netZakatableWealth: number;
    nisab: number;
    isAboveNisab: boolean;
    methodology: string;
    methodologyId: string;
    nisabDetails?: NisabDetails;
    breakdown?: Breakdown;
    review?: Review;
    reportLink: string;
    change?: Change;
}

/** Single methodology comparison entry */
export interface MethodologyEntry {
    methodologyId: string;
    nisabDetails?: NisabDetails;
    breakdown?: Breakdown;
    methodologyName: string;
    description?: string;
    zakatDue?: number;
    totalAssets?: number;
    totalLiabilities?: number;
    netZakatableWealth?: number;
    nisab?: number;
    isAboveNisab?: boolean;
    keyRules?: {
        passiveInvestmentRate: number;
        liabilityMethod: string;
        nisabStandard: string;
    };
    error?: string;
}

/** Result from the compare_madhabs tool */
export interface ComparisonResult {
    type: 'comparison';
    comparisons: MethodologyEntry[];
    differences?: Difference[];
    review?: Review;
}

/** Individual asset added during an interactive session */
export interface SessionAsset {
    type: 'cash' | 'gold' | 'silver' | 'stocks' | 'retirement' | 'loans';
    amount: number;
}

/** Progress state for an interactive calculation session */
export interface SessionProgress {
    type: 'session_progress';
    sessionId: string;
    assets: SessionAsset[];
    runningZakat?: number;
    methodology: string;
    nextHint?: string;
    revision?: number;
    balances?: Record<SessionAsset['type'],number>;
    reviewedCategories?: SessionAsset['type'][];
    skippedCategories?: SessionAsset['type'][];
    /** Amounts beyond the six categories. */
    details?: (Pick<Review['inputs'][number], 'label' | 'kind' | 'value' | 'unit'> & { field: string })[];
    /** Amounts that the method has no rule for. The subtotal leaves them out. */
    unassessed?: {id: string; label: string; value: number}[];
    /** True while anything is unanswered, skipped or left out. */
    provisional?: boolean;
    /** Amounts left out of the subtotal, by calculate_zakat field, because they may already be in a balance. */
    handoff?: { amounts: Record<string, number> };
    expiresAt?: string;
    calculationInput?: unknown;
    change?: Change;
}

/** How a corrected result differs from the one it replaces. The server writes the sentences for every client. */
export interface Change {
    /** False when the earlier estimate could not be reproduced. There is no difference to show then. */
    verified: boolean;
    previousZakatDue?: number;
    zakatChange?: number;
    changed: string[];
    notes: string[];
}

export interface NisabDetails {
    standard: 'gold' | 'silver';
    gramsRequired: number;
    nisabValue: number;
    freshness: 'current' | 'stale' | 'fallback';
    basis: 'default' | 'override';
    asOf: string | null;
}

export interface Breakdown {
    reconciled: boolean;
    items: {id: string; label: string; gross: number; counted: number}[];
    deductions: number;
    rate: number | null;
    rateOverrides?: {label: string; amount: number; rate: number}[];
    assumptions: string[];
    /** Amounts the method has no rule for. They are left out of the total. */
    unassessed?: {id: string; label: string; value: number}[];
}

export const isMonthly = (unit: string) => unit.endsWith('_per_month');

export interface Difference {
    from: string;
    to: string;
    kind: 'assets' | 'deductions' | 'threshold' | 'rate' | 'combined';
    itemIds: string[];
    netChange: number;
    zakatChange: number;
}

/** What the tool was sent, before defaults and weighting. It never means the user confirmed an amount. */
export interface Review {
    version: 1;
    methodologyBasis?: 'requested' | 'default';
    /** Join id to Breakdown.items for the counted amount. An unlisted input was not sent. */
    inputs: {
        id: string;
        label: string;
        kind: 'asset' | 'deduction';
        value: number;
        /** The currency in lowercase, such as 'usd' or 'gbp_per_month', or 'grams' */
        unit: string;
        provenance?: 'unknown';
    }[];
    qualifiers: {id: 'over_59_half' | 'first_retirement_access_year'; value: boolean; basis: 'entered' | 'assumed'}[];
}

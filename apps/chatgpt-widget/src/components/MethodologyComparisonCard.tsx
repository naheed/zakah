/*
 * Copyright (C) 2026 ZakatFlow
 *
 * AGPL-3.0-or-later
 */

import type { ComparisonResult, MethodologyEntry } from '../types';

interface Props {
    result: ComparisonResult;
}

/**
 * Host-aware methodology comparison card showing side-by-side results
 * and key calculation rules across Islamic jurisprudence methodologies.
 */
export function MethodologyComparisonCard({ result }: Props) {
    const fmt = (v: number) =>
        new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(v);

    const fmtPct = (v: number) => `${(v * 100).toFixed(0)}%`;

    const validEntries = result.comparisons.filter((e) => !e.error && typeof e.zakatDue === 'number');
    const minZakat = validEntries.length > 0 ? Math.min(...validEntries.map((e) => e.zakatDue)) : 0;
    const maxZakat = validEntries.length > 0 ? Math.max(...validEntries.map((e) => e.zakatDue)) : 0;

    return (
        <div className="zf-card animate-fade-in">
            {/* Header (no duplicate logo per OpenAI UI guidelines) */}
            <div className="mb-3">
                <h2 className="text-base font-semibold" style={{ color: 'var(--zf-text)' }}>
                    Methodology Comparison
                </h2>
                <p className="text-xs" style={{ color: 'var(--zf-text-muted)' }}>
                    {result.comparisons.length} schools of thought
                </p>
            </div>

            {/* Range summary */}
            {validEntries.length >= 2 && (
                <div className="zf-surface flex items-center gap-2 mb-3 px-3 py-2 text-xs" style={{ color: 'var(--zf-text-muted)' }}>
                    <span>Range:</span>
                    <span className="font-semibold tabular-nums" style={{ color: 'var(--zf-text)' }}>{fmt(minZakat)}</span>
                    <span>→</span>
                    <span className="font-semibold tabular-nums" style={{ color: 'var(--zf-text)' }}>{fmt(maxZakat)}</span>
                </div>
            )}

            {/* Comparison Entries */}
            <div className="space-y-2.5">
                {result.comparisons.map((entry: MethodologyEntry) => {
                    const isLowest = validEntries.length > 0 && entry.zakatDue === minZakat && !entry.error;
                    const barWidth = maxZakat > 0 ? Math.min(100, Math.max(0, (entry.zakatDue / maxZakat) * 100)) : 0;

                    return (
                        <div
                            key={entry.methodologyId}
                            className="rounded-lg p-3"
                            style={{
                                border: `1px solid ${isLowest ? 'var(--zf-accent-border)' : 'var(--zf-border)'}`,
                                background: isLowest ? 'var(--zf-accent-soft)' : 'transparent',
                            }}
                        >
                            {entry.error ? (
                                <div className="text-sm" style={{ color: 'var(--zf-danger-text)' }}>{entry.error}</div>
                            ) : (
                                <>
                                    <div className="flex justify-between items-center gap-2 mb-2">
                                        <div className="flex items-center gap-1.5 flex-wrap">
                                            <span className="font-medium text-sm" style={{ color: 'var(--zf-text)' }}>
                                                {entry.methodologyName}
                                            </span>
                                            {isLowest && validEntries.length >= 2 && (
                                                <span className="zf-badge zf-badge--success">
                                                    Lowest
                                                </span>
                                            )}
                                        </div>
                                        <span className="text-base font-bold tabular-nums" style={{ color: 'var(--zf-text)' }}>
                                            {fmt(entry.zakatDue)}
                                        </span>
                                    </div>

                                    {/* Relative bar */}
                                    <div className="zf-track h-1.5 mb-2">
                                        <div
                                            className="h-full rounded-full transition-all duration-500 ease-out"
                                            style={{
                                                width: `${barWidth}%`,
                                                background: isLowest ? 'var(--zf-accent)' : 'var(--zf-bar-muted)',
                                            }}
                                        />
                                    </div>

                                    {/* Key Rules */}
                                    {entry.keyRules && (
                                        <div className="flex gap-1.5 flex-wrap">
                                            <span className="zf-rule-tag">
                                                Stocks {fmtPct(entry.keyRules.passiveInvestmentRate)}
                                            </span>
                                            <span className="zf-rule-tag">
                                                {entry.keyRules.liabilityMethod.replace(/_/g, ' ')}
                                            </span>
                                            <span className="zf-rule-tag">
                                                {entry.keyRules.nisabStandard} nisab
                                            </span>
                                        </div>
                                    )}
                                </>
                            )}
                        </div>
                    );
                })}
            </div>

            {/* Disclaimer */}
            <p className="zf-disclaimer">
                ZakatFlow provides calculations, not fatwas. Consult a qualified scholar.
            </p>
        </div>
    );
}

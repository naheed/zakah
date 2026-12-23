/*
 * Copyright (C) 2026 ZakatFlow
 *
 * AGPL-3.0-or-later
 */

import type { MouseEvent } from 'react';
import type { ZakatResult } from '../types';

interface Props {
    result: ZakatResult;
    onOpenExternal?: (url: string) => Promise<boolean>;
}

/**
 * Host-aware Zakat calculation result card.
 * Displays the calculated Zakat amount, methodology badge, nisab progress bar,
 * breakdown, and an external report link CTA.
 */
export function ZakatResultCard({ result, onOpenExternal }: Props) {
    const fmt = (v: number) =>
        new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(v);

    const nisabPercent = result.nisab > 0
        ? Math.min(100, Math.max(0, (result.netZakatableWealth / result.nisab) * 100))
        : 0;

    const breakdownRows: [string, number][] = [
        ['Total Assets', result.totalAssets],
        ['Deductible Liabilities', result.totalLiabilities],
        ['Net Zakatable Wealth', result.netZakatableWealth],
        ['Nisab Threshold', result.nisab],
    ];

    const handleReportClick = async (event: MouseEvent<HTMLAnchorElement>) => {
        if (!onOpenExternal || !result.reportLink) return;
        event.preventDefault();
        const handled = await onOpenExternal(result.reportLink);
        if (!handled) {
            window.open(result.reportLink, '_blank', 'noopener,noreferrer');
        }
    };

    return (
        <div className="zf-card animate-fade-in">
            {/* Header (no duplicate logo per OpenAI UI guidelines) */}
            <div className="flex justify-between items-center gap-2 mb-4">
                <h2 className="text-base font-semibold" style={{ color: 'var(--zf-text)' }}>
                    Zakat Calculation
                </h2>
                <span className={`zf-badge ${result.isAboveNisab ? 'zf-badge--success' : 'zf-badge--warning'}`}>
                    {result.isAboveNisab ? result.methodology : 'Below Nisab'}
                </span>
            </div>

            {/* Hero Amount */}
            <div className="zf-surface text-center py-4 px-3 mb-4">
                <p className="text-xs uppercase tracking-wider mb-1" style={{ color: 'var(--zf-text-muted)' }}>
                    Zakat Due
                </p>
                <div className="text-3xl font-bold tabular-nums" style={{ color: 'var(--zf-text)' }}>
                    {fmt(result.zakatDue)}
                </div>
                <p className="text-xs mt-1" style={{ color: 'var(--zf-text-muted)' }}>
                    {result.isAboveNisab ? '2.5% of net zakatable wealth' : 'Below Nisab threshold — no Zakat due'}
                </p>
            </div>

            {/* Nisab Progress Bar */}
            <div className="mb-4">
                <div className="flex justify-between text-xs mb-1" style={{ color: 'var(--zf-text-muted)' }}>
                    <span>Nisab threshold</span>
                    <span>{Math.round(nisabPercent)}%</span>
                </div>
                <div className="zf-track h-2">
                    <div
                        className="h-full rounded-full transition-all duration-500 ease-out"
                        style={{
                            width: `${nisabPercent}%`,
                            background: result.isAboveNisab ? 'var(--zf-accent)' : '#d97706',
                        }}
                    />
                </div>
            </div>

            {/* Breakdown */}
            <div className="pt-3 mb-4 space-y-2" style={{ borderTop: '1px solid var(--zf-border)' }}>
                {breakdownRows.map(([label, value]) => (
                    <div key={label} className="flex justify-between text-sm">
                        <span style={{ color: 'var(--zf-text-muted)' }}>{label}</span>
                        <span
                            className={`tabular-nums ${label === 'Net Zakatable Wealth' ? 'font-semibold' : 'font-medium'}`}
                            style={{ color: 'var(--zf-text)' }}
                        >
                            {fmt(value)}
                        </span>
                    </div>
                ))}
            </div>

            {/* Primary CTA */}
            {result.reportLink && (
                <a
                    href={result.reportLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={handleReportClick}
                    className="zf-cta"
                >
                    <span>View Full Report on ZakatFlow.org</span>
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" />
                    </svg>
                </a>
            )}

            {/* Disclaimer */}
            <p className="zf-disclaimer">
                ZakatFlow provides calculations, not fatwas. Consult a qualified scholar.
            </p>
        </div>
    );
}

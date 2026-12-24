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

import { money } from '../format';

export function ZakatResultCard({ result, onOpenExternal }: Props) {
    const remaining = result.nisab - result.netZakatableWealth;
    const gap = remaining < 0.01 ? 'Less than $0.01' : money(remaining);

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
            <div className="zf-pair">
                <h2>Estimated Zakat</h2>
                <span className="zf-muted">{result.methodology}</span>
            </div>
            <p className="text-3xl font-semibold tracking-tight my-2">{money(result.zakatDue)}</p>
            <p className="zf-muted">
                {result.isAboveNisab ? 'Nisab met' : gap + ' below nisab'} · Threshold {money(result.nisab)}
            </p>
            <dl className="zf-surface p-3 my-3 space-y-2 text-sm">
                <div className="zf-pair"><dt>Assets counted before deductions</dt><dd>{money(result.totalAssets)}</dd></div>
                <div className="zf-pair"><dt>Deductible liabilities</dt><dd>{result.totalLiabilities > 0 && '−'}{money(result.totalLiabilities)}</dd></div>
                <div className="zf-pair font-semibold"><dt>Net zakatable wealth</dt><dd>{money(result.netZakatableWealth)}</dd></div>
            </dl>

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

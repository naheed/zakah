/*
 * Copyright (C) 2026 ZakatFlow
 *
 * AGPL-3.0-or-later
 */

import type { SessionProgress, SessionAsset } from '../types';

interface Props {
    session: SessionProgress;
}

const ASSET_LABELS: Record<string, string> = {
    cash: 'Cash & Checking',
    gold: 'Gold Investments',
    silver: 'Silver',
    stocks: 'Stocks & Funds',
    retirement: 'Retirement Accounts',
    loans: 'Liabilities',
};

/**
 * Host-aware session progress card for step-by-step Zakat calculation sessions.
 */
export function SessionProgressCard({ session }: Props) {
    const fmt = (v: number) =>
        new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(v);

    const totalAssets = session.assets
        .filter((a) => a.type !== 'loans')
        .reduce((sum, a) => sum + a.amount, 0);

    const totalLiabilities = session.assets
        .filter((a) => a.type === 'loans')
        .reduce((sum, a) => sum + a.amount, 0);

    const progressSteps: SessionAsset['type'][] = ['cash', 'gold', 'stocks', 'retirement', 'loans'];
    const completedTypes = new Set(session.assets.map((a) => a.type));
    const completedCount = progressSteps.filter((s) => completedTypes.has(s)).length;

    return (
        <div className="zf-card animate-fade-in">
            {/* Header */}
            <div className="flex items-center justify-between gap-2 mb-3">
                <div>
                    <h2 className="text-base font-semibold" style={{ color: 'var(--zf-text)' }}>
                        Session Progress
                    </h2>
                    <p className="text-xs" style={{ color: 'var(--zf-text-muted)' }}>
                        {session.assets.length} item{session.assets.length !== 1 ? 's' : ''} added · {session.methodology}
                    </p>
                </div>
                <span className="zf-badge zf-badge--info">
                    {completedCount}/{progressSteps.length} categories
                </span>
            </div>

            {/* Progress segments */}
            <div className="flex gap-1.5 mb-3">
                {progressSteps.map((step) => (
                    <div
                        key={step}
                        className="flex-1 h-1.5 rounded-full transition-colors duration-300"
                        style={{
                            background: completedTypes.has(step) ? 'var(--zf-accent)' : 'var(--zf-track-bg)',
                        }}
                        title={ASSET_LABELS[step] || step}
                    />
                ))}
            </div>

            {/* Assets List */}
            {session.assets.length > 0 && (
                <div className="space-y-1.5 mb-3">
                    {session.assets.map((asset: SessionAsset, i: number) => (
                        <div
                            key={`${asset.type}-${i}`}
                            className="zf-surface flex items-center justify-between py-1.5 px-2.5"
                        >
                            <span className="text-sm" style={{ color: 'var(--zf-text)' }}>
                                {ASSET_LABELS[asset.type] || asset.type}
                            </span>
                            <span
                                className="text-sm font-medium tabular-nums"
                                style={{ color: asset.type === 'loans' ? 'var(--zf-danger-text)' : 'var(--zf-text)' }}
                            >
                                {asset.type === 'loans' ? '−' : ''}{fmt(asset.amount)}
                            </span>
                        </div>
                    ))}
                </div>
            )}

            {/* Running Totals */}
            <div className="pt-3 space-y-1.5" style={{ borderTop: '1px solid var(--zf-border)' }}>
                <div className="flex justify-between text-sm">
                    <span style={{ color: 'var(--zf-text-muted)' }}>Total Assets</span>
                    <span className="font-semibold tabular-nums" style={{ color: 'var(--zf-text)' }}>
                        {fmt(totalAssets)}
                    </span>
                </div>
                {totalLiabilities > 0 && (
                    <div className="flex justify-between text-sm">
                        <span style={{ color: 'var(--zf-text-muted)' }}>Liabilities</span>
                        <span className="font-semibold tabular-nums" style={{ color: 'var(--zf-danger-text)' }}>
                            −{fmt(totalLiabilities)}
                        </span>
                    </div>
                )}
                {session.runningZakat !== undefined && (
                    <div className="flex justify-between text-sm pt-1.5" style={{ borderTop: '1px dashed var(--zf-border)' }}>
                        <span style={{ color: 'var(--zf-text-muted)' }}>Estimated Zakat</span>
                        <span className="font-bold tabular-nums" style={{ color: 'var(--zf-accent-text)' }}>
                            {fmt(session.runningZakat)}
                        </span>
                    </div>
                )}
            </div>

            {/* Next step hint */}
            {session.nextHint && (
                <div className="zf-surface mt-3 px-3 py-2 text-xs" style={{ color: 'var(--zf-text-muted)' }}>
                    {session.nextHint}
                </div>
            )}
        </div>
    );
}

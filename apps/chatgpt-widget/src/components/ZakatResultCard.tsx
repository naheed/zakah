/*
 * Copyright (C) 2026 ZakatFlow
 *
 * AGPL-3.0-or-later
 */

import { ChangeSummary } from './ChangeSummary';
import { CountedAssets } from './Explanation';
import { Assumptions, InputReview } from './InputReview';
import { ReportLink } from './ReportLink';
import type { ZakatResult } from '../types';

import { Actions, resultActions, type FollowUp } from './Actions';

interface Props {
    send?: FollowUp;
    result: ZakatResult;
    onOpenExternal?: (url: string) => Promise<boolean>;
}

import { Basis, PriceDate } from './Nisab';
import { useMoney } from '../format';

export function ZakatResultCard({ result, onOpenExternal, send }: Props) {
    const { money } = useMoney();
    const remaining = result.nisab - result.netZakatableWealth;
    const gap = remaining < 0.01 ? `Less than ${money(0.01)}` : money(remaining);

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
            <Basis details={result.nisabDetails}/>
            <PriceDate details={result.nisabDetails}/>
            <ChangeSummary change={result.change} now={result.zakatDue}/>
            <dl className="zf-surface p-3 my-3 space-y-2 text-sm">
                <div className="zf-pair"><dt>Assets counted before deductions</dt><dd>{money(result.totalAssets)}</dd></div>
                <div className="zf-pair"><dt>Deductible liabilities</dt><dd>{result.totalLiabilities > 0 && '−'}{money(result.totalLiabilities)}</dd></div>
                <div className="zf-pair font-semibold"><dt>Net zakatable wealth</dt><dd>{money(result.netZakatableWealth)}</dd></div>
            </dl>

            <Assumptions review={result.review} methodology={result.methodology}/>
            <CountedAssets breakdown={result.breakdown} reviewable={!!result.review}/>
            <InputReview result={result}/>
            <Actions send={send} actions={resultActions} />
            <ReportLink key={result.reportLink} url={result.reportLink} open={onOpenExternal} />
            {/* Disclaimer */}
            <p className="zf-disclaimer">
                ZakatFlow provides calculations, not fatwas. Consult a qualified scholar.
            </p>
        </div>
    );
}

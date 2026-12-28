// AGPL-3.0-or-later
import { isAmount, useMoney, type Money } from '../format';
import type { Breakdown, ComparisonResult, MethodologyEntry, Difference } from '../types';

export function CountedAssets({ breakdown, reviewable }: { breakdown?: Breakdown; reviewable?: boolean }) {
    const { money } = useMoney();
    if (!breakdown) return null;
    const items = breakdown.items.filter(item => money(item.gross) !== money(item.counted));
    return <div className="space-y-1 text-sm">
        {breakdown.assumptions.map(text => <p key={text}>{text}</p>)}
        {breakdown.reconciled && items.slice(0,3).map(item =>
            <p key={item.id}><b>{item.label}</b> · {money(item.counted)} of {money(item.gross)} counted</p>)}
        {breakdown.reconciled && items.length > 3 &&
            <p className="zf-muted">{reviewable ? 'Review inputs to see' : 'Ask in chat for'} the remaining {items.length - 3} adjustments.</p>}
        {breakdown.rateOverrides?.map(item =>
            <p key={item.label}>{item.label} · {item.rate.toLocaleString('en-US',{style:'percent',maximumFractionDigits:3})} on {money(item.amount)}</p>)}
    </div>;
}

function reason(diff: Difference, a: MethodologyEntry, b: MethodologyEntry, money: Money) {
    if (diff.kind === 'threshold') return 'Only one estimate meets its nisab threshold.';
    if (diff.kind === 'rate') return 'The applicable rates differ.';
    if (diff.kind === 'deductions') return 'The methods allow different deductions.';
    if (diff.kind === 'assets' && diff.itemIds.length === 1 && a.breakdown?.reconciled && b.breakdown?.reconciled) {
        const first = a.breakdown.items.find(x=>x.id === diff.itemIds[0]);
        const second = b.breakdown.items.find(x=>x.id === diff.itemIds[0]);
        if (first && second && first.gross === second.gross) {
            return first.label + ' counted at ' + money(first.counted) + ' vs ' + money(second.counted) + '.';
        }
    }
    return 'Net wealth changes by ' + money(Math.abs(diff.netChange)) + '. Ask in chat for the full breakdown.';
}

export function Explanation({ result, referenceId }: { result: ComparisonResult; referenceId?:string }) {
    const { money } = useMoney();
    const valid = result.comparisons.filter(x=>!x.error && isAmount(x.zakatDue));
    const base = referenceId || valid[0]?.methodologyId;
    const changes = result.differences?.filter(d=>d.from === base || d.to === base)
        .sort((a,b)=>Math.abs(b.zakatChange) - Math.abs(a.zakatChange)).flatMap(diff => {
            const a = valid.find(x=>x.methodologyId === diff.from);
            const b = valid.find(x=>x.methodologyId === diff.to);
            if (!a || !b || !diff.zakatChange) return [];
            return [<p key={diff.from + '/' + diff.to} className="mt-2 text-sm">
                <b>{a.methodologyName} vs {b.methodologyName} · {money(Math.abs(diff.zakatChange))} difference</b>
                <br/>{reason(diff,a,b,money)}
            </p>];
        });
    const assumptions = [...new Set(valid.flatMap(r=>r.breakdown?.assumptions ?? []))];
    return <>
        {assumptions.map(text=><p className="mt-2 text-sm" key={text}>{text}</p>)}
        {!!changes?.length && <div className="mt-3"><h3>Why estimates differ</h3>{changes}</div>}
    </>;
}

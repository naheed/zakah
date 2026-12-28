// AGPL-3.0-or-later
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { Host } from '../host';
import { isAmount, useMoney, type Money } from '../format';
import type { MethodologyEntry } from '../types';
import { Actions, type Action, type FollowUp } from './Actions';

interface Props {
    rows: MethodologyEntry[];
    app?: Host | null;
    send?: FollowUp;
    referenceId?: string;
    /** A question about the largest confirmed difference. Without one, the general explanation is offered. */
    question?: Action | null;
}

const EXPLAIN: Action = ['Explain in chat', 'Explain which assets or thresholds changed these estimates using the existing results. Flag any missing breakdowns.'];

function matrixRows(rows: MethodologyEntry[], money: Money) {
    const assets = new Map<string, string>();
    for (const row of rows) {
        if (row.error || !row.breakdown?.reconciled) continue;
        for (const item of row.breakdown.items) assets.set(item.id, item.label);
    }
    const value = (n?: number) => isAmount(n) ? money(n) : 'Unavailable';
    return [
        ...Array.from(assets, ([id, label]) => ({
            label,
            cell: (row: MethodologyEntry) => {
                if (!row.breakdown?.reconciled) return 'Unavailable';
                const item = row.breakdown.items.find(x => x.id === id);
                if (!item) return 'Unavailable';
                if (item.gross > 0 && item.counted === 0) return 'Excluded';
                return money(item.counted);
            },
        })),
        {label: 'Deductions', cell: (row: MethodologyEntry) => value(row.totalLiabilities)},
        {label: 'Net wealth', cell: (row: MethodologyEntry) => value(row.netZakatableWealth)},
        {label: 'Zakat', cell: (row: MethodologyEntry) => value(row.zakatDue)},
    ];
}

export function AssetMatrix({rows, app, send, referenceId, question}: Props) {
    const { money } = useMoney();
    const [mode, setMode] = useState(app?.getHostContext()?.displayMode);
    const [denied, setDenied] = useState(false);
    const [busy, setBusy] = useState(false);
    const toggle = useRef<HTMLButtonElement>(null);
    const full = mode === 'fullscreen';
    const wasFull = useRef(full);
    useLayoutEffect(() => {
        if (wasFull.current && !full) toggle.current?.focus();
        wasFull.current = full;
    }, [full]);
    useEffect(() => {
        if (!app) return;
        const update = ({displayMode}: {displayMode?: 'fullscreen'|'inline'|'pip'}) => {
            if (displayMode) setMode(displayMode);
        };
        app.addEventListener('hostcontextchanged', update);
        return () => app.removeEventListener('hostcontextchanged', update);
    }, [app]);

    const hasDetails = rows.some(r => !r.error && r.breakdown?.reconciled);
    const supported = app?.getHostContext()?.availableDisplayModes?.includes('fullscreen');
    if (!full && (!supported || !hasDetails || denied)) {
        const action = question ?? EXPLAIN;
        // The key clears "Request sent" when a new reference changes the question.
        return <Actions key={action[1]} send={send} actions={[action]}/>;
    }

    async function resize() {
        if (!app || busy) return;
        setBusy(true);
        try {
            const response = await app.requestDisplayMode({mode: full ? 'inline' : 'fullscreen'});
            setDenied(response.mode !== (full ? 'inline' : 'fullscreen'));
            setMode(response.mode);
        } catch {
            setDenied(true);
        } finally {
            setBusy(false);
        }
    }

    return <div className={full ? 'zf-expanded' : ''}>
        <button className="zf-cta mt-3" ref={toggle} type="button" aria-expanded={full}
            aria-disabled={busy} onClick={resize}>{full ? 'Return to summary' : 'Compare assets'}</button>
        {!full && question && <div className="zf-follow-up"><Actions key={question[1]} send={send} actions={[question]}/></div>}
        {full && denied && <p role="alert">Use the host controls to exit fullscreen.</p>}
        {full && <table className="zf-matrix">
            <caption>Amounts counted by each method</caption>
            <thead><tr><th scope="col">Category</th>{rows.map(row=>
                <th key={row.methodologyId} scope="col">{row.methodologyName}
                    {referenceId === row.methodologyId && ' (reference)'}</th>)}</tr></thead>
            <tbody>{matrixRows(rows, money).map(({label,cell})=>
                <tr key={label}><th scope="row">{label}</th>{rows.map(row=>
                    <td key={row.methodologyId}>
                        <span aria-hidden="true">{row.methodologyName}{referenceId === row.methodologyId && ' (reference)'}</span>
                        <b>{row.error || !isAmount(row.zakatDue) ? 'Unavailable' : cell(row)}</b>
                    </td>)}</tr>)}</tbody>
        </table>}
    </div>;
}

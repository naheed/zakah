// AGPL-3.0-or-later
import type { Host } from '../host';
import { AssetMatrix } from './AssetMatrix';
import type { FollowUp } from './Actions';
import { useEffect, useState } from 'react';
import { Explanation } from './Explanation';
import { contextualQuestion } from '../followUp';
import { PriceDate } from './Nisab';
import { isAmount, useMoney, type Money } from '../format';
import type { ComparisonResult, MethodologyEntry } from '../types';

export function available(entry: MethodologyEntry): entry is MethodologyEntry & { zakatDue: number } {
    return !entry.error && isAmount(entry.zakatDue);
}

function threshold(entry: MethodologyEntry, money: Money) {
    const standard = entry.nisabDetails?.standard ?? entry.keyRules?.nisabStandard;
    const metal = standard === 'gold' || standard === 'silver' ? standard + ' ' : '';
    if (typeof entry.isAboveNisab !== 'boolean' || !isAmount(entry.nisab)) return null;
    const details = entry.nisabDetails;
    return <small>
        {entry.isAboveNisab ? 'Meets' : 'Below'} {metal}nisab of {money(entry.nisab)}
        {details && <> · {details.gramsRequired} g · {details.basis === 'default' ? 'Method default' : 'Your selected standard'}</>}
    </small>;
}

export function MethodologyComparisonCard({ result, app, send }: { result: ComparisonResult; app?: Host | null; send?: FollowUp }) {
    const { money } = useMoney();
    const rows = result.comparisons;
    const valid = rows.filter(available);
    const [referenceId, setReference] = useState('');
    const reference = valid.find(row => row.methodologyId === referenceId);

    useEffect(() => {
        if (referenceId && !reference) setReference('');
    }, [referenceId, reference]);
    const tied = valid.length === rows.length && valid.length > 1 &&
        valid.every(row => money(row.zakatDue) === money(valid[0].zakatDue));

    return (
        <section className="zf-card animate-fade-in">
            <h2>Compare Zakat estimates</h2>
            <p className="zf-muted">{tied ? 'Same estimate across all methods' : rows.length + ' calculation methods'}</p>
            {valid.length > 1 && !tied &&
                <label className="zf-pair zf-muted mt-3">
                    Compare with
                    <select className="zf-selector" value={referenceId}
                        onChange={event => setReference(event.currentTarget.value)}>
                        <option value="">No reference</option>
                        {valid.map(entry =>
                            <option key={entry.methodologyId} value={entry.methodologyId}>{entry.methodologyName}</option>)}
                    </select>
                </label>}
            <ul aria-live="polite" aria-label="Zakat estimates by method">
                {rows.map(entry => (
                    <li key={entry.methodologyId} className="zf-method">
                        <div className="zf-pair">
                            <h3>{entry.methodologyName}</h3>
                            <strong>{available(entry) ? money(entry.zakatDue) : 'Unavailable'}</strong>
                        </div>
                        {available(entry) && <div className="zf-pair zf-muted">
                            {isAmount(entry.netZakatableWealth) && <small>Net wealth {money(entry.netZakatableWealth)}</small>}
                            {threshold(entry, money)}
                        </div>}
                        {reference && !tied && available(entry) && <small>
                            {entry === reference ? 'Reference method' : difference(entry.zakatDue, reference.zakatDue, money)}
                        </small>}
                    </li>
                ))}
            </ul>
            <Explanation result={result} referenceId={reference?.methodologyId}/>
            <PriceDate details={valid[0]?.nisabDetails}/>
            {valid.length < rows.length && <p role="status">Ask in chat to retry the unavailable methods.</p>}
            {valid.length > 1 && <AssetMatrix rows={rows} app={app} send={send} referenceId={reference?.methodologyId}
                question={contextualQuestion(result, reference?.methodologyId)}/>}
            <p className="zf-disclaimer">For a personal ruling, consult a qualified scholar.</p>
        </section>
    );
}

// Compare the displayed cents, including when underlying amounts differ by fractions of a cent.
function difference(amount: number, reference: number, money: Money) {
    const cents = (n: number) => Number(money(n).replace(/[^0-9]/g, ''));
    const delta = cents(amount) - cents(reference);
    if (delta === 0) return 'Same estimate as reference';
    return money(Math.abs(delta) / 100) + (delta > 0 ? ' more' : ' less') + ' than reference';
}

// AGPL-3.0-or-later
import { PriceDate } from './Nisab';
import { isAmount, money } from '../format';
import type { ComparisonResult, MethodologyEntry } from '../types';

export function available(entry: MethodologyEntry): entry is MethodologyEntry & { zakatDue: number } {
    return !entry.error && isAmount(entry.zakatDue);
}

function threshold(entry: MethodologyEntry) {
    const standard = entry.nisabDetails?.standard ?? entry.keyRules?.nisabStandard;
    const metal = standard === 'gold' || standard === 'silver' ? standard + ' ' : '';
    if (typeof entry.isAboveNisab !== 'boolean' || !isAmount(entry.nisab)) return null;
    return <small>{entry.isAboveNisab ? 'Meets' : 'Below'} {metal}nisab of {money(entry.nisab)}</small>;
}

export function MethodologyComparisonCard({ result }: { result: ComparisonResult }) {
    const rows = result.comparisons;
    const valid = rows.filter(available);
    const tied = valid.length === rows.length && valid.length > 1 &&
        valid.every(row => money(row.zakatDue) === money(valid[0].zakatDue));

    return (
        <section className="zf-card animate-fade-in">
            <h2>Compare Zakat estimates</h2>
            <p className="zf-muted">{tied ? 'Same estimate across all methods' : rows.length + ' calculation methods'}</p>
            <ul aria-label="Zakat estimates by method">
                {rows.map(entry => (
                    <li key={entry.methodologyId} className="zf-method">
                        <div className="zf-pair">
                            <h3>{entry.methodologyName}</h3>
                            <strong>{available(entry) ? money(entry.zakatDue) : 'Unavailable'}</strong>
                        </div>
                        {available(entry) && <div className="zf-pair zf-muted">
                            {isAmount(entry.netZakatableWealth) && <small>Net wealth {money(entry.netZakatableWealth)}</small>}
                            {threshold(entry)}
                        </div>}
                    </li>
                ))}
            </ul>
            <PriceDate details={valid[0]?.nisabDetails}/>
            {valid.length < rows.length && <p role="status">Ask in chat to retry the unavailable methods.</p>}
            <p className="zf-disclaimer">For a personal ruling, consult a qualified scholar.</p>
        </section>
    );
}

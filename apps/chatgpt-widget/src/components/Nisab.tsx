// AGPL-3.0-or-later
import { useMoney } from '../format';
import type { NisabDetails } from '../types';

export function PriceDate({ details }: { details?: NisabDetails }) {
    if (!details) return null;
    if (!details.asOf || details.freshness === 'fallback')
        return <p className="text-sm">Approximate threshold using built-in prices. Check current prices before relying on this estimate.</p>;
    return details.freshness === 'stale'
        ? <p className="text-sm">Prices from {details.asOf} UTC are out of date. Check current prices.</p>
        : <p className="zf-muted">Prices as of {details.asOf} UTC</p>;
}

export function Basis({ details }: { details?: NisabDetails }) {
    if (!details) return null;
    return <p className="zf-muted">{details.gramsRequired} g {details.standard} · {details.basis === 'override' ?
        'Your selected standard, which may differ from method defaults' : 'Method default'}</p>;
}

export function NisabCard({ name, details }: {name: string; details: NisabDetails}) {
    const { money } = useMoney();
    return <section className="zf-card">
        <h2>{name} nisab</h2>
        <p className="text-3xl font-semibold my-2">{money(details.nisabValue)}</p>
        <Basis details={details}/>
        <PriceDate details={details}/>
        <p className="mt-3 text-sm">Net zakatable wealth must reach this threshold for the calculation to apply.</p>
    </section>;
}

// AGPL-3.0-or-later
import { useMoney } from '../format';
import type { Change } from '../types';

/** Complete on its own, because an earlier card in the chat cannot be updated. */
export function ChangeSummary({ change, now }: { change?: Change; now?: number }) {
    const { money, signedMoney } = useMoney();
    if (!change) return null;
    return <section className="zf-surface p-3 my-3 space-y-2 text-sm">
        <h3>This replaces the earlier estimate</h3>
        {change.verified && now !== undefined && <dl>
            <div className="zf-pair"><dt>Earlier</dt><dd>{money(change.previousZakatDue!)}</dd></div>
            <div className="zf-pair"><dt>Now</dt><dd>{money(now)}</dd></div>
            <div className="zf-pair font-semibold"><dt>Difference</dt><dd>{signedMoney(change.zakatChange!)}</dd></div>
        </dl>}
        {!!change.changed.length && <ul>{change.changed.map(line => <li key={line}>{line}</li>)}</ul>}
        {change.notes.map(note => <p className="zf-muted" key={note}>{note}</p>)}
    </section>;
}

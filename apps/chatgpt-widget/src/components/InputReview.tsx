// AGPL-3.0-or-later
import { useId, useState } from 'react';
import { useMoney, type Money } from '../format';
import { isMonthly } from '../types';
import type { Breakdown, Review, ZakatResult } from '../types';

type Input = Review['inputs'][number];

const QUALIFIERS: Record<Review['qualifiers'][number]['id'], [yes: string, no: string]> = {
    over_59_half: ['59½ or older', 'Under 59½'],
    first_retirement_access_year: ['First year of penalty-free access', 'Not the first year of penalty-free access'],
};

function entered({ value, unit }: Input, money: Money) {
    if (unit === 'grams') return value.toLocaleString('en-US', { maximumFractionDigits: 3 }) + ' g';
    return money(value) + (isMonthly(unit) ? ' per month' : '');
}

/** Say only what the server reported. A missing breakdown item is unavailable, never zero. */
function outcome(input: Input, money: Money, breakdown?: Breakdown) {
    if (!input.value) return 'Nothing to count';
    if (breakdown?.unassessed?.some(x => x.id === input.id)) return 'Left out: this method has no rule for it';
    const item = breakdown?.reconciled ? breakdown.items.find(x => x.id === input.id) : undefined;
    if (!item) return 'Counted amount unavailable';
    const worth = input.unit === 'grams' ? money(item.gross) + ' value · ' : '';
    return worth + (item.gross > 0 && item.counted === 0 ? 'Excluded by this method' : money(item.counted) + ' counted');
}

/** Choices made for the user that could change the estimate. These stay visible while the review is collapsed. */
export function Assumptions({ review, methodology }: { review?: Review; methodology: string }) {
    const { money } = useMoney();
    if (!review) return null;
    const cash = review.inputs.some(input => input.id === 'cash' && input.provenance === 'unknown');
    return <div className="space-y-1 text-sm">
        {review.methodologyBasis === 'default' && <p>No method was chosen, so this estimate uses {methodology}.</p>}
        {cash && <p>Cash was counted as {money(0)}. If you have any, add it in chat.</p>}
    </div>;
}

export function InputReview({ result }: { result: ZakatResult }) {
    const { money } = useMoney();
    const [open, setOpen] = useState(false);
    const panel = useId();
    const { review, breakdown } = result;
    if (!review) return null;
    const assets = review.inputs.filter(input => input.kind === 'asset');
    const debts = review.inputs.filter(input => input.kind === 'deduction');
    return <div className="mt-3">
        <button type="button" className="zf-disclosure" aria-expanded={open} aria-controls={panel}
            onClick={() => setOpen(!open)}>
            Review inputs <span aria-hidden="true">{open ? '−' : '+'}</span>
        </button>
        <div id={panel} hidden={!open} className="zf-review">
            <h3>Assets entered</h3>
            {assets.length ? <dl>{assets.map(input => <div className="zf-pair" key={input.id}>
                <dt>{input.label}</dt><dd>{entered(input, money)}</dd>
                <dd className="zf-muted basis-full">{outcome(input, money, breakdown)}</dd>
            </div>)}</dl> : <p className="zf-muted">None</p>}
            {!!debts.length && <>
                <h3>Debts and expenses entered</h3>
                <dl>{debts.map(input => <div className="zf-pair" key={input.id}>
                    <dt>{input.label}</dt><dd>{entered(input, money)}</dd>
                </div>)}
                <div className="zf-pair font-semibold"><dt>Total deducted</dt><dd>{money(result.totalLiabilities)}</dd></div></dl>
                {result.totalLiabilities > result.totalAssets &&
                    <p className="zf-muted">Deductions cannot take net wealth below {money(0)}.</p>}
            </>}
            {!!review.qualifiers.length && <>
                <h3>Retirement answers</h3>
                <ul>{review.qualifiers.map(({ id, value, basis }) =>
                    <li className="zf-pair" key={id}><span>{QUALIFIERS[id][value ? 0 : 1]}</span>
                        <span className="zf-muted">{basis === 'assumed' ? 'Assumed' : 'Entered'}</span></li>)}</ul>
            </>}
            <p className="zf-muted">Anything not listed was not included. Add or correct it in chat.</p>
        </div>
    </div>;
}

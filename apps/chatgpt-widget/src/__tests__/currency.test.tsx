// AGPL-3.0-or-later
import { cleanup, render } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { SessionProgressCard } from '../components/SessionProgressCard';
import { ZakatResultCard } from '../components/ZakatResultCard';
import { CurrencyFormat, formatters } from '../format';
import { readView } from '../state';

afterEach(cleanup);

const estimate = {
    methodology: 'UK', methodologyId: 'uk_nzf', totalAssets: 37500, totalLiabilities: 1800, netZakatableWealth: 35700,
    zakatDue: 892.5, nisab: 885, isAboveNisab: true, reportLink: '',
};
const session = {
    type: 'session_progress', sessionId: 's', methodology: 'UK', runningZakat: 283.5, assets: [],
    balances: { cash: 9000, stocks: 0, gold: 0, silver: 0, retirement: 0, loans: 0 },
    details: [{ field: 'pension_shariah', label: 'Pension in Shariah funds', kind: 'asset', unit: 'gbp', value: 9000 },
        { field: 'student_loans', label: 'Student loan payments', kind: 'deduction', unit: 'gbp_per_month', value: 150 }],
};
/** The card as App shows it. */
function show(structuredContent: object) {
    const view = readView({ structuredContent });
    if (view.kind !== 'result' && view.kind !== 'session') throw new Error('Expected a card, not ' + view.kind);
    return render(<CurrencyFormat.Provider value={formatters(view.currency)}>
        {view.kind === 'result' ? <ZakatResultCard result={view.data}/> : <SessionProgressCard session={view.data}/>}
    </CurrencyFormat.Provider>).container.textContent!;
}

it('shows an estimate in pounds, with no dollar sign', () => {
    const text = show({ ...estimate, currency: 'GBP' });
    expect(text).toContain('£892.50');
    expect(text).not.toContain('$');
});

it('shows a session in pounds, with pensions and monthly payments', () => {
    const text = show({ ...session, currency: 'GBP' });
    for (const part of ['£283.50', 'Pension in Shariah funds', 'Student loan payments, per month', '−£150.00']) expect(text).toContain(part);
    expect(text).not.toContain('$');
});

it('shows dollars for a result from before currencies, and no amount when the currency is unreadable', () => {
    expect(show(estimate)).toContain('$892.50');
    for (const currency of ['£', 5]) expect(readView({ structuredContent: { ...estimate, currency } }).kind).toBe('error');
});

it('names a pension that the method has no rule for', () => {
    const unassessed = [{ id: 'pension_shariah', label: 'Pension in Shariah funds', value: 9000 }];
    expect(show({ ...session, currency: 'GBP', provisional: true, unassessed })).toContain('no rule for it · Pension in Shariah funds');
    expect(readView({ structuredContent: { ...session, unassessed: [{}] } }).kind).toBe('error');
});

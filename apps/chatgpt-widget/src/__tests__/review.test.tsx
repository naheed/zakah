// AGPL-3.0-or-later
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { ZakatResultCard } from '../components/ZakatResultCard';
import { readView } from '../state';
import type { Review, ZakatResult } from '../types';

afterEach(cleanup);

const review: Review = {
    version: 1, methodologyBasis: 'requested', qualifiers: [],
    inputs: [
        { id: 'cash', label: 'Cash', kind: 'asset', value: 25000, unit: 'usd' },
        { id: 'stocks', label: 'Passive stocks', kind: 'asset', value: 40000, unit: 'usd' },
        { id: 'loans', label: 'Debts due now', kind: 'deduction', value: 3000, unit: 'usd' },
    ],
};
const bradford: ZakatResult = {
    methodology: 'Bradford', methodologyId: 'bradford', totalAssets: 37000, totalLiabilities: 3000,
    netZakatableWealth: 34000, zakatDue: 850, nisab: 800, isAboveNisab: true, reportLink: '', review,
    breakdown: { reconciled: true, deductions: 3000, rate: 0.025, assumptions: [], items: [
        { id: 'cash', label: 'Cash', gross: 25000, counted: 25000 },
        { id: 'stocks', label: 'Passive stocks', gross: 40000, counted: 12000 },
    ] },
};
const button = () => screen.getByRole('button', { name: 'Review inputs' });
function open(result: ZakatResult) {
    const ui = render(<ZakatResultCard result={result}/>);
    fireEvent.click(button());
    const panel = document.getElementById(button().getAttribute('aria-controls')!)!;
    return { ui, panel, text: panel.textContent! };
}
const row = (panel: HTMLElement, label: string) => within(panel).getByText(label).closest('dl > div')!.textContent;
const withInput = (input: Review['inputs'][number], result = bradford): ZakatResult =>
    ({ ...result, review: { ...review, inputs: [...review.inputs, input] } });

it('shows entered amounts beside counted ones and the combined deduction', () => {
    const { panel } = open(bradford);
    expect(row(panel, 'Cash')).toBe('Cash$25,000.00$25,000.00 counted');
    expect(row(panel, 'Passive stocks')).toBe('Passive stocks$40,000.00$12,000.00 counted');
    expect(row(panel, 'Debts due now')).toBe('Debts due now$3,000.00');
    expect(row(panel, 'Total deducted')).toBe('Total deducted$3,000.00');
    screen.getByText('$34,000.00');
    screen.getByText('$850.00');
});
it('starts collapsed, names its state and never claims the inputs were reviewed', () => {
    const { container } = render(<ZakatResultCard result={bradford}/>);
    expect(button().getAttribute('aria-expanded')).toBe('false');
    expect(document.getElementById(button().getAttribute('aria-controls')!)!.hidden).toBe(true);
    fireEvent.click(button());
    expect(button().getAttribute('aria-expanded')).toBe('true');
    expect(container.textContent).not.toMatch(/reviewed|confirmed/i);
});
it('tells excluded, zero and unavailable amounts apart', () => {
    const jewelry = { id: 'gold_jewelry', label: 'Gold jewelry', kind: 'asset', value: 5000, unit: 'usd' } as const;
    const exempt = { ...bradford, breakdown: { ...bradford.breakdown!, items: [
        ...bradford.breakdown!.items, { id: 'gold_jewelry', label: 'Gold jewelry', gross: 5000, counted: 0 }] } };
    expect(row(open(withInput(jewelry, exempt)).panel, 'Gold jewelry')).toBe('Gold jewelry$5,000.00Excluded by this method');
    cleanup();
    expect(row(open(withInput({ ...jewelry, value: 0 })).panel, 'Gold jewelry')).toBe('Gold jewelry$0.00Nothing to count');
    cleanup();
    expect(row(open(withInput(jewelry)).panel, 'Gold jewelry')).toBe('Gold jewelry$5,000.00Counted amount unavailable');
    cleanup();
    const { text } = open({ ...bradford, breakdown: { ...bradford.breakdown!, reconciled: false, items: [] } });
    expect(text.match(/Counted amount unavailable/g)).toHaveLength(2);
    expect(text).not.toMatch(/Excluded|12,000/);
});
it('keeps the units that were entered', () => {
    const { panel } = open({ ...withInput({ id: 'gold_value', label: 'Gold Investment', kind: 'asset', value: 100, unit: 'grams' }),
        breakdown: { ...bradford.breakdown!, items: [{ id: 'gold_value', label: 'Gold Investment', gross: 11574.28, counted: 11574.28 }] } });
    expect(row(panel, 'Gold Investment')).toBe('Gold Investment100 g$11,574.28 value · $11,574.28 counted');
    cleanup();
    const monthly = open(withInput({ id: 'monthly_mortgage', label: 'Mortgage payment', kind: 'deduction', value: 2000, unit: 'usd_per_month' }));
    expect(row(monthly.panel, 'Mortgage payment')).toBe('Mortgage payment$2,000.00 per month');
});
it('explains deductions larger than the assets', () => {
    expect(open(bradford).text).not.toMatch(/below \$0/);
    cleanup();
    expect(open({ ...bradford, totalAssets: 500, netZakatableWealth: 0 }).text).toMatch(/cannot take net wealth below \$0\.00/);
});
it('keeps assumptions visible while the review is collapsed', () => {
    const unknownCash = { ...review.inputs[0], value: 0, provenance: 'unknown' as const };
    render(<ZakatResultCard result={{ ...bradford, review: { ...review, methodologyBasis: 'default',
        inputs: [unknownCash], qualifiers: [{ id: 'over_59_half', value: false, basis: 'assumed' }] } }}/>);
    screen.getByText('No method was chosen, so this estimate uses Bradford.');
    screen.getByText(/Cash was counted as \$0\.00/);
    fireEvent.click(button());
    expect(screen.getByText('Under 59½').closest('li')!.textContent).toBe('Under 59½Assumed');
});
it.each([
    ['missing', undefined],
    ['newer version', { ...review, version: 2 }],
    ['malformed amount', { ...review, inputs: [{ ...review.inputs[0], value: '25000' }] }],
    ['repeated category', { ...review, inputs: [review.inputs[0], review.inputs[0]] }],
    ['unknown unit', { ...review, inputs: [{ ...review.inputs[0], unit: 'ounces' }] }],
    ['unknown qualifier', { ...review, qualifiers: [{ id: 'age', value: true, basis: 'entered' }] }],
])('keeps the estimate and hides the review when the data is %s', (_name, value) => {
    const view = readView({ structuredContent: { ...bradford, review: value } });
    if (view.kind !== 'result') throw new Error('Expected an estimate');
    render(<ZakatResultCard result={view.data}/>);
    screen.getByText('$850.00');
    expect(screen.queryByRole('button', { name: 'Review inputs' })).toBeNull();
});
it('replaces entered amounts when a correction arrives', () => {
    const { ui } = open(bradford);
    ui.rerender(<ZakatResultCard result={{ ...bradford, review: { ...review, inputs: [{ ...review.inputs[0], value: 9000 }] } }}/>);
    expect(button().getAttribute('aria-expanded')).toBe('true');
    screen.getByText('$9,000.00');
    expect(screen.queryByText('$40,000.00')).toBeNull();
});

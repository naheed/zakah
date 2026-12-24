// AGPL-3.0-or-later
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { SessionProgressCard } from '../components/SessionProgressCard';
import { ZakatResultCard } from '../components/ZakatResultCard';
import { readView } from '../state';

afterEach(cleanup);

const change = { verified: true, previousZakatDue: 850, zakatChange: 700, notes: [],
    changed: ['$40,000 moved from Passive stocks to Active trading'] };
const estimate = {
    methodology: 'Bradford', methodologyId: 'bradford', totalAssets: 65000, totalLiabilities: 3000,
    netZakatableWealth: 62000, zakatDue: 1550, nisab: 800, isAboveNisab: true, reportLink: '',
};
const session = { type: 'session_progress', sessionId: 's', methodology: 'Bradford', runningZakat: 1550, assets: [] };
function show(structuredContent: object) {
    const view = readView({ structuredContent });
    if (view.kind === 'result') return render(<ZakatResultCard result={view.data}/>).container.textContent!;
    if (view.kind === 'session') return render(<SessionProgressCard session={view.data}/>).container.textContent!;
    throw new Error('Expected a card, not ' + view.kind);
}

it.each([['estimate', estimate], ['session', session]])('shows both totals and the cause on the %s card', (_, card) => {
    expect(show({ ...card, change })).toContain(
        'This replaces the earlier estimateEarlier$850.00Now$1,550.00Difference+$700.00$40,000 moved from Passive stocks to Active trading');
});
it('signs a decrease and leaves no change unsigned', () => {
    show({ ...estimate, change: { ...change, previousZakatDue: 2250, zakatChange: -700 } });
    screen.getByText('−$700.00');
    cleanup();
    show({ ...estimate, change: { ...change, previousZakatDue: 1550, zakatChange: 0 } });
    screen.getByText('$0.00', { selector: 'section dd' });
});
it('gives the reason and no difference when the earlier estimate is unverified', () => {
    const text = show({ ...estimate, change: { verified: false, changed: [], notes: ['No difference is shown.'] } });
    expect(text).toContain('No difference is shown.');
    expect(text).not.toMatch(/Earlier\$|Difference/);
});
it.each([
    ['missing', undefined],
    ['from an unknown version', { summary: 'text' }],
    ['without an earlier total', { ...change, previousZakatDue: undefined }],
    ['that does not lead to this total', { ...change, zakatChange: 500 }],
    ['with malformed lines', { ...change, changed: [null] }],
])('keeps the estimate and hides a change %s', (_, broken) => {
    const text = show({ ...estimate, change: broken });
    expect(text).toContain('$1,550.00');
    expect(text).not.toContain('replaces');
});

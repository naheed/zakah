// AGPL-3.0-or-later
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { App } from '@modelcontextprotocol/ext-apps';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MethodologyComparisonCard } from '../components/MethodologyComparisonCard';
import { contextualQuestion } from '../followUp';
import type { ComparisonResult, Difference } from '../types';
afterEach(cleanup);

const row = (id: string, methodologyName: string, zakatDue: number, stocks: number, gold: number, reconciled = true) => ({
    methodologyId: id, methodologyName, zakatDue, isAboveNisab: true,
    breakdown: { reconciled, deductions: 0, rate: .025, assumptions: [], items: reconciled ? [
        { id: 'stocks', label: 'Passive stocks', gross: 50000, counted: stocks },
        { id: 'gold_jewelry', label: 'Gold jewelry', gross: 5000, counted: gold },
    ] : [] },
});
const difference = (from: string, to: string, zakatChange: number, itemIds: string[], kind: Difference['kind'] = 'assets'): Difference =>
    ({ from, to, zakatChange, itemIds, kind, netChange: zakatChange * 40 });
// $15k cash, $50k passive stocks and $5k worn gold.
const result: ComparisonResult = {
    type: 'comparison',
    comparisons: [row('hanafi', 'Hanafi', 1750, 50000, 5000), row('shafii', 'Shafi’i', 1625, 50000, 0), row('bradford', 'Bradford', 875, 15000, 5000)],
    differences: [
        difference('hanafi', 'shafii', -125, ['gold_jewelry']),
        difference('hanafi', 'bradford', -875, ['stocks']),
        difference('shafii', 'bradford', -750, ['stocks', 'gold_jewelry'], 'combined'),
    ],
};
const INVESTMENTS = 'Why are long-term investments counted differently?';
const JEWELRY = 'Why is worn jewelry treated differently?';

describe('the question', () => {
    it.each([
        [undefined, INVESTMENTS, /Hanafi and Bradford count long-term investments/],
        ['hanafi', INVESTMENTS, /Hanafi and Bradford count long-term investments/],
        // The $750 to Bradford is larger, but it has two causes.
        ['shafii', JEWELRY, /Hanafi and Shafi’i treat worn jewelry/],
        ['bradford', INVESTMENTS, /Hanafi and Bradford count long-term investments/],
    ])('with reference %s asks about the largest confirmed difference', (reference, label, prompt) => {
        const question = contextualQuestion(result, reference)!;
        expect(question[0]).toBe(label);
        expect(question[1]).toMatch(prompt);
        expect(question[1]).not.toMatch(/\d|\$|http|session|recommend|lowest|best/i);
    });

    it('explains a threshold only when exactly one method meets its nisab', () => {
        const [hanafi, shafii] = result.comparisons;
        const comparison = (isAboveNisab?: boolean): ComparisonResult => ({
            ...result, comparisons: [hanafi, { ...shafii, isAboveNisab }], differences: [difference('hanafi', 'shafii', -500, [], 'threshold')],
        });
        expect(contextualQuestion(comparison(false))![0]).toBe('Why does only one meet the nisab?');
        expect(contextualQuestion(comparison(true))).toBeNull();
        expect(contextualQuestion(comparison(undefined))).toBeNull();
    });

    const [hanafi, shafii, bradford] = result.comparisons;
    it.each<[string, Partial<ComparisonResult>]>([
        ['a result from before differences were sent', { differences: undefined }],
        ['tied estimates', { differences: [difference('hanafi', 'shafii', 0, ['gold_jewelry'])] }],
        ['several causes', { differences: [difference('hanafi', 'bradford', -875, ['stocks', 'gold_jewelry'], 'combined')] }],
        ['different deductions', { differences: [difference('hanafi', 'shafii', 75, [], 'deductions')] }],
        ['an unavailable method', { comparisons: [hanafi, shafii, { ...bradford, error: 'failed' }], differences: [difference('hanafi', 'bradford', -875, ['stocks'])] }],
        ['amounts that do not reconcile', { comparisons: [hanafi, row('shafii', 'Shafi’i', 1625, 0, 0, false)], differences: [difference('hanafi', 'shafii', -125, ['gold_jewelry'])] }],
        ['a cause the counted amounts do not show', { differences: [difference('hanafi', 'shafii', -125, ['stocks'])] }],
        ['another kind of asset', { differences: [difference('hanafi', 'shafii', -125, ['crypto'])] }],
        ['two causes of equal size', { differences: [difference('hanafi', 'shafii', -125, ['gold_jewelry']), difference('hanafi', 'bradford', -125, ['stocks'])] }],
    ])('is left out for %s', (_, change) => {
        expect(contextualQuestion({ ...result, ...change })).toBeNull();
    });
});

describe('on the card', () => {
    it('replaces the general explanation, follows the reference and sends one message', async () => {
        const send = vi.fn().mockResolvedValue(true);
        render(<MethodologyComparisonCard result={result} send={send}/>);
        expect(screen.queryByText('Explain in chat')).toBeNull();
        const button = screen.getByRole('button', { name: INVESTMENTS });
        button.focus();
        fireEvent.click(button);
        fireEvent.click(button);
        await screen.findByText('Request sent. Continue in chat.');
        expect(send).toHaveBeenCalledTimes(1);
        expect(document.activeElement).toBe(button);

        fireEvent.change(screen.getByLabelText('Compare with'), { target: { value: 'shafii' } });
        screen.getByRole('button', { name: JEWELRY });
        expect(screen.getAllByRole('button')).toHaveLength(1);
        expect(screen.queryByText('Request sent. Continue in chat.')).toBeNull();
    });

    it.each([vi.fn().mockResolvedValue(false), vi.fn().mockRejectedValue(Error()), undefined])('gives the question as text when the host refuses it', async send => {
        render(<MethodologyComparisonCard result={result} send={send}/>);
        fireEvent.click(screen.getByRole('button', { name: INVESTMENTS }));
        await waitFor(() => expect(screen.getByRole('status').textContent).toMatch(/In chat, ask: “Why do Hanafi and Bradford/));
    });

    it('sits beside Compare assets where the host can expand the card', () => {
        const app = { getHostContext: () => ({ availableDisplayModes: ['fullscreen', 'inline'] }), addEventListener: vi.fn(), removeEventListener: vi.fn() } as unknown as App;
        render(<MethodologyComparisonCard result={result} app={app}/>);
        expect(screen.getAllByRole('button').map(button => button.textContent)).toEqual(['Compare assets', INVESTMENTS]);
    });

    it('keeps the general explanation when there is no confirmed cause', () => {
        render(<MethodologyComparisonCard result={{ ...result, differences: undefined }}/>);
        screen.getByRole('button', { name: 'Explain in chat' });
    });
});

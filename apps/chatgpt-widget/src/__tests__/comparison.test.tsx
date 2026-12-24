// AGPL-3.0-or-later
import { afterEach, expect, it } from 'vitest';
import { cleanup, render, screen, fireEvent } from '@testing-library/react';
import { MethodologyComparisonCard } from '../components/MethodologyComparisonCard';
import type { MethodologyEntry } from '../types';

afterEach(cleanup);
const row = (name: string, due?: number): MethodologyEntry => ({
    methodologyId: name, methodologyName: name, zakatDue: due, netZakatableWealth: 5000,
    isAboveNisab: !!due, nisab: due ? 800 : 10000,
    keyRules: { nisabStandard: due ? 'silver' : 'gold', liabilityMethod: 'test', passiveInvestmentRate: 1 }
});
const show = (...comparisons: MethodologyEntry[]) =>
    render(<MethodologyComparisonCard result={{ type: 'comparison', comparisons }} />);

it('preserves user order and explains below-Nisab results', () => {
    show(row('Hanafi',125), row('Shafi’i',0));
    expect(screen.getAllByRole('heading', {level:3}).map(x=>x.textContent)).toEqual(['Hanafi','Shafi’i']);
    screen.getByText('Below gold nisab of $10,000.00');
    screen.getByText('$0.00');
    expect(screen.queryByText(/Lowest/i)).toBeNull();
});
it('announces a four-way tie once, without ranking', () => {
    show(...['Hanafi','Shafi’i','Maliki','Hanbali'].map(x=>row(x,2500)));
    screen.getByText(/Same estimate/);
    expect(screen.queryByText(/Lowest/i)).toBeNull();
});
it('distinguishes partial responses and real zeros', () => {
    show(row('A',25),row('B',25),row('C'),{...row('D',0),error:'failed'});
    expect(screen.getAllByText('Unavailable')).toHaveLength(2);
    expect(screen.queryByText(/Same estimate|^\$0.00$/)).toBeNull();
});
it('changes reference locally, excludes failed rows and resets when the method disappears',()=>{
    const ui = show(row('Hanafi',1750),row('Shafi’i',1625),row('Bradford',875),row('Unavailable'));
    const select = screen.getByRole('combobox',{name:/Compare with/});
    expect(screen.getAllByRole('option')).toHaveLength(4);
    fireEvent.change(select,{target:{value:'Hanafi'}});
    screen.getByText('$125.00 less than reference');
    screen.getByText('$875.00 less than reference');
    fireEvent.change(select,{target:{value:'Bradford'}});
    screen.getByText('$875.00 more than reference');
    ui.rerender(<MethodologyComparisonCard result={{type:'comparison',comparisons:[row('A',3),row('B',5)]}}/>);
    expect(screen.queryByText('Reference method')).toBeNull();
});
it('distinguishes the actual standard from conflicting legacy rule tags', () => {
    const details = {standard:'silver', gramsRequired:595, nisabValue:800, basis:'default',
        asOf:'2026-12-24', freshness:'current'} as const;
    show({...row('Hanafi',125), nisabDetails: details},
        {...row('Shafi’i',0), nisab:800, isAboveNisab:true, zakatDue:125, nisabDetails:{...details,basis:'override'}});
    screen.getByText(/Meets silver nisab.*595 g.*Method default/);
    screen.getByText(/Meets silver nisab.*595 g.*Your selected standard/);
    expect(screen.queryByText(/gold nisab/)).toBeNull();
});

// AGPL-3.0-or-later
import { afterEach, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { SessionProgressCard } from '../components/SessionProgressCard';
import type { SessionProgress } from '../types';
afterEach(cleanup);
const base: SessionProgress = {type:'session_progress', sessionId:'test',methodology:'Bradford', assets:[]};
it('shows silver and omits internal tool instructions',()=>{
    render(<SessionProgressCard session={{...base,assets:[{type:'silver',amount:3000}], nextHint:'call calculate_zakat'}}/>);
    screen.getByText('Silver');
    screen.getByText(/1 category entered/);
    expect(screen.queryByText(/calculate_zakat/)).toBeNull();
});
it('consolidates corrections and drops removed categories',()=>{
    render(<SessionProgressCard session={{...base,assets:[{type:'cash',amount:20000},{type:'gold',amount:10000},
        {type:'cash',amount:-5000},{type:'stocks',amount:800},{type:'stocks',amount:-800}],runningZakat:625}}/>);
    screen.getByText('$15,000.00'); screen.getByText('$10,000.00'); screen.getByText('$625.00');
    expect(screen.queryByText(/Stocks/)).toBeNull();
});
it('renders a liability correction with one minus sign',()=>{
    render(<SessionProgressCard session={{...base,assets:[{type:'loans',amount:2000},{type:'loans',amount:-300}]}}/>);
    screen.getByText('−$1,700.00');
});

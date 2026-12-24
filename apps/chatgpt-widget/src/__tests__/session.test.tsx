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
it('uses the authoritative snapshot and separates zero from skipped and unreviewed',()=>{
    render(<SessionProgressCard session={{...base,balances:{cash:3000,stocks:0,gold:0,silver:0,retirement:0,loans:0},
        skippedCategories:['gold'],reviewedCategories:['cash','stocks'],calculationInput:{cash:3000}}}/>);
    screen.getByText('$3,000.00');
    screen.getByText(/Reviewed at zero.*Stocks/);
    screen.getByText(/Skipped.*Gold/);
    expect(screen.queryByText(/Silver/)).toBeNull();
    screen.getByRole('button',{name:'Confirm estimate'});
});
it('lists each detail with its own unit and sign, and counts it as an entry',()=>{
    render(<SessionProgressCard session={{...base,runningZakat:100,balances:{cash:25000,stocks:0,gold:0,silver:0,retirement:0,loans:0},details:[
        {field:'active_trading',label:'Active trading',kind:'asset',unit:'usd',value:40000},
        {field:'gold_grams',label:'Gold Investment',kind:'asset',unit:'grams',value:100},
        {field:'monthly_mortgage',label:'Mortgage payment',kind:'deduction',unit:'usd_per_month',value:1800}]}}/>);
    screen.getByText('Active trading'); screen.getByText('$40,000.00');
    screen.getByText('Gold Investment'); screen.getByText('100 g');
    screen.getByText('Mortgage payment, per month'); screen.getByText('−$1,800.00');
    screen.getByText(/4 categories entered/);
    expect(screen.queryByText('Not in the subtotal yet')).toBeNull();
    screen.getByRole('button',{name:'Finish estimate'});
});
it('shows amounts that may be a double count apart from the provisional subtotal',()=>{
    const held = {...base,provisional:true,runningZakat:625,balances:{cash:25000,stocks:0,gold:0,silver:0,retirement:0,loans:0},
        handoff:{amounts:{active_trading:40000,gold_grams:100,four_oh_one_k:80000}}};
    const {rerender} = render(<SessionProgressCard session={held}/>);
    screen.getByText('Not in the subtotal yet');
    screen.getByText('Active trading'); screen.getByText('$40,000.00');
    screen.getByText('Gold by weight'); screen.getByText('100 g'); screen.getByText('401(k)');
    screen.getByText(/Provisional subtotal/);
    screen.getByText(/1 category entered/);
    screen.getByRole('button',{name:'Continue to full estimate'});
    expect(screen.queryByRole('button',{name:'Finish estimate'})).toBeNull();
    rerender(<SessionProgressCard session={{...held,calculationInput:{}}}/>);
    screen.getByRole('button',{name:'Confirm estimate'});
});

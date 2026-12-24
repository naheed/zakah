// AGPL-3.0-or-later
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { CountedAssets, Explanation } from '../components/Explanation';
import type { ComparisonResult, Breakdown } from '../types';
import { readView } from '../state';
afterEach(cleanup);

function breakdown(stock: number, gold: number): Breakdown {
    return {reconciled:true, deductions:0, rate:.025, assumptions:[],items:[
        {id:'stocks',label:'Passive stocks',gross:50000,counted:stock},
        {id:'gold_jewelry',label:'Gold jewelry',gross:5000,counted:gold},
    ]};
}
const result: ComparisonResult = {type:'comparison',comparisons:[
    {methodologyName:'Hanafi',methodologyId:'h',zakatDue:1750,breakdown:breakdown(50000,5000)},
    {methodologyName:'Shafi’i',methodologyId:'s',zakatDue:1625,breakdown:breakdown(50000,0)},
    {methodologyName:'Bradford',methodologyId:'b',zakatDue:875,breakdown:breakdown(15000,5000)},
],differences:[
    {from:'h',to:'s',kind:'assets',itemIds:['gold_jewelry'],netChange:-5000,zakatChange:-125},
    {from:'h',to:'b',kind:'assets',itemIds:['stocks'],netChange:-35000,zakatChange:-875},
]};
it('shows weighted assets without inferring unsupported categories',()=>{
    render(<CountedAssets breakdown={breakdown(12000,5000)}/>);
    screen.getByText(/\$12,000.00 of \$50,000.00 counted/);
    expect(screen.queryByText(/Gold/)).toBeNull();
});
it('connects the two differences to distinct verified causes',()=>{
    render(<Explanation result={result}/>);
    screen.getByText(/Hanafi vs Bradford.*875.00 difference/);
    screen.getByText(/Hanafi vs Shafi’i.*125.00 difference/);
    screen.getByText(/Gold jewelry counted at.*5,000.00 vs.*0.00/);
    screen.getByText(/Passive stocks counted at.*50,000.00 vs.*15,000.00/);
});
it('uses net change only for interacting rules and hides legacy attribution',()=>{
    const ui=render(<Explanation result={{...result,differences:[{...result.differences![0],kind:'combined'}]}}/>);
    screen.getByText(/Net wealth changes/);
    expect(screen.queryByText(/Gold jewelry/)).toBeNull();
    ui.rerender(<Explanation result={{...result,differences:undefined}}/>);
    expect(ui.container.textContent).toBe('');
});
it('rejects malformed nested facts',()=>{
    expect(readView({structuredContent:{...result,differences:[null]}}).kind).toBe('error');
});

// AGPL-3.0-or-later
import { afterEach, it, expect } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import { NisabCard } from '../components/Nisab';
import { readView } from '../state';
import type { NisabDetails } from '../types';
afterEach(cleanup);
const details: NisabDetails = { standard:'silver', gramsRequired:595, basis:'override', asOf:'2026-12-24', nisabValue:810.51, freshness:'current' };
it('uses the exact snapshot and explicitly labels an override',()=>{
    const data = {type:'nisab_info', methodologyName:'Shafi’i', nisabDetails:details};
    expect(readView({structuredContent:data}).kind).toBe('nisab');
    render(<NisabCard name={data.methodologyName} details={details}/>);
    screen.getByText('$810.51'); screen.getByText(/595 g silver.*selected/);
    screen.getByText(/2026-12-24 UTC/);
});
it('distinguishes stale and unavailable prices',()=>{
    const view=render(<NisabCard name="Test" details={{...details,freshness:'stale'}}/>);
    screen.getByText(/out of date/);
    view.rerender(<NisabCard name="Test" details={{...details,asOf:null,freshness:'fallback'}}/>);
    screen.getByText(/built-in prices/);
    expect(screen.queryByText(/2026-12-24/)).toBeNull();
});

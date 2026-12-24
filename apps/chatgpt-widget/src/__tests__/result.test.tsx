// AGPL-3.0-or-later
import { afterEach, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { ZakatResultCard } from '../components/ZakatResultCard';

afterEach(cleanup);
const result = {
    methodology: 'Bradford', methodologyId: 'bradford', totalAssets: 37000, totalLiabilities: 3000,
    netZakatableWealth: 34000, zakatDue: 850, nisab: 800, isAboveNisab: true, reportLink: ''
};
it('shows assessed assets, deductions and the server estimate without assuming a rate', () => {
    render(<ZakatResultCard result={result} />);
    for (const text of ['Bradford', 'Assets counted before deductions','$37,000.00','−$3,000.00','$34,000.00','$850.00']) screen.getByText(text);
    expect(screen.queryByText(/2\.5%|100%/)).toBeNull();
});
it.each([[0,'$800.00 below'],[799.999,'Less than $0.01 below'],[800,'Nisab met'],[1000000,'Nisab met']] as const)(
    'shows the correct threshold state at %s', (net, status) => {
        render(<ZakatResultCard result={{...result, totalLiabilities:0, totalAssets:net, netZakatableWealth:net,
            isAboveNisab:net>=800, zakatDue:net>=800?net*0.025:0}}/>);
        screen.getByText('Bradford');
        screen.getByText(status,{exact:false});
    });

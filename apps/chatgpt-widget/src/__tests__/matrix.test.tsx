// AGPL-3.0-or-later
import { fireEvent, cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import type { App } from '@modelcontextprotocol/ext-apps';
import { AssetMatrix } from '../components/AssetMatrix';
afterEach(cleanup);
const rows = [0,1,2].map(i=>({
    methodologyName:'Method '+i,methodologyId:String(i),zakatDue:100,
    error:i===2?'failed':undefined, totalLiabilities:0,netZakatableWealth:4000,
    breakdown:{reconciled:true,items:[{label:'Gold',id:'gold',gross:2000,counted:i?0:2000}],
        deductions:0,assumptions:[],rate:.025}
}));
function bridge(requestDisplayMode: ReturnType<typeof vi.fn>) {
    return {getHostContext:()=>({availableDisplayModes:['fullscreen','inline']}),
        addEventListener:vi.fn(), removeEventListener:vi.fn(), requestDisplayMode} as unknown as App;
}
it('uses the current snapshot, preserves reference and returns focus',async()=>{
    const request=vi.fn().mockResolvedValueOnce({mode:'fullscreen'}).mockResolvedValueOnce({mode:'inline'});
    render(<AssetMatrix rows={rows} referenceId="0" app={bridge(request)}/>);
    const toggle=screen.getByRole('button');
    fireEvent.click(toggle);
    const table=within(await screen.findByRole('table'));
    table.getByText('Excluded');
    table.getByText('$2,000.00');
    expect(table.getAllByText('Unavailable')).toHaveLength(4);
    table.getByRole('columnheader',{name:'Method 0 (reference)'});
    fireEvent.click(toggle);
    await screen.findByText('Compare assets');
    expect(document.activeElement).toBe(toggle);
    expect(screen.queryByRole('table')).toBeNull();
    expect(request.mock.calls).toEqual([[{mode:'fullscreen'}],[{mode:'inline'}]]);
});
it.each([vi.fn().mockResolvedValue({mode:'inline'}),vi.fn().mockRejectedValue(Error())])(
    'retains a conversational alternative after expansion is denied',async request=>{
        render(<AssetMatrix rows={rows} app={bridge(request)}/>);
        fireEvent.click(screen.getByText('Compare assets'));
        await screen.findByText('Explain in chat');
        expect(screen.queryByRole('table')).toBeNull();
    });

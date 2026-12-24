// AGPL-3.0-or-later
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, render, screen, fireEvent } from '@testing-library/react';
import { ReportLink } from '../components/ReportLink';
afterEach(()=>{cleanup();vi.restoreAllMocks()});
const url = 'https://zakatflow.org?data=synthetic';
it.each([undefined, '', 'bad', 'http://zakatflow.org?data=x', 'https://zakatflow.org.invalid?data=x',
    'https://a@zakatflow.org?data=x','https://zakatflow.org/missing?data=x','https://zakatflow.org'])(
    'never renders an unapproved destination (%s)', value=>{
        render(<ReportLink url={value}/>);
        expect(screen.queryByRole('link')).toBeNull();
    });
it('associates disclosure with the report and handles host denial without another tab',async()=>{
    const open = vi.fn().mockResolvedValue(false);
    const popup = vi.spyOn(window,'open');
    render(<ReportLink url={url} open={open}/>);
    const link=screen.getByRole('link',{description:/Anyone with this link/});
    expect(open).not.toHaveBeenCalled();
    fireEvent.click(link);
    await screen.findByRole('alert');
    expect(open).toHaveBeenCalledTimes(1);
    expect(popup).not.toHaveBeenCalled();
});

// AGPL-3.0-or-later
import { afterEach, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen } from '@testing-library/react';
import { App } from '../App';

const host = vi.hoisted(() => ({
    current: {} as Record<string, (payload?: unknown) => void>,
    error: null as Error | null,
}));
vi.mock('@modelcontextprotocol/ext-apps/react', () => ({
    useHostStyles: () => {},
    useApp: ({ onAppCreated }: {onAppCreated: (app: unknown) => void}) => {
        onAppCreated(host.current);
        return {isConnected:true, app:null, error:host.error};
    }
}));
afterEach(() => { cleanup(); host.current = {}; host.error = null; });
const success = { structuredContent: { methodology:'Bradford',methodologyId:'bradford',totalAssets:10000,
    totalLiabilities:0,netZakatableWealth:10000,nisab:810,isAboveNisab:true,zakatDue:250 }};
const receive = (data: unknown) => act(() => host.current.ontoolresult(data));
it('clears stale values through loading, failure, correction and cancellation', () => {
    render(<App/>);
    receive(success);
    screen.getByText('$250.00');
    act(()=>host.current.ontoolinput());
    expect(screen.queryByText('$250.00')).toBeNull();
    receive({isError:true,content:[{type:'text',text:'Session not found: sensitive-id'}]});
    screen.getByText(/Start a new session/);
    expect(screen.queryByText(/sensitive-id/)).toBeNull();
    receive(success);
    screen.getByText('$250.00');
    act(()=>host.current.ontoolcancelled());
    screen.getByRole('alert');
    expect(screen.queryByText('$250.00')).toBeNull();
});
it.each([null, {}, {structuredContent:{zakatDue:0}}, {structuredContent:{type:'comparison',comparisons:[null]}}])(
    'rejects malformed data', data => {
        render(<App/>);
        receive(success);
        receive(data);
        screen.getByRole('alert');
        expect(screen.queryByText('$250.00')).toBeNull();
    });
it('ignores results from a superseded bridge', () => {
    const old = host.current;
    const ui = render(<App/>);
    host.current = {};
    ui.rerender(<App/>);
    receive(success);
    act(()=>old.ontoolresult({isError:true}));
    screen.getByText('$250.00');
});
it('hides raw connection errors', () => {
    host.error = Error('private information');
    render(<App/>);
    screen.getByRole('alert');
    expect(screen.queryByText(/private information/)).toBeNull();
});

it('blocks older balances across pending and failed updates while allowing a new session', () => {
    const session = (revision: number, amount: number, sessionId = 'test') => ({structuredContent: {
        type:'session_progress', sessionId, revision, methodology:'Bradford', assets:[{type:'cash',amount}]
    }});
    render(<App/>);
    receive(session(3, 4000));
    receive(session(2, 3000));
    screen.getByText('$4,000.00');
    act(() => host.current.ontoolinputpartial());
    receive(session(1, 2000));
    screen.getByText(/Waiting for results/);
    receive({isError:true, content:[{type:'text',text:'This session changed.'}]});
    receive(session(2, 3000));
    screen.getByRole('alert');
    expect(screen.queryByText('$3,000.00')).toBeNull();
    receive(session(4, 4500));
    screen.getByText('$4,500.00');
    receive(session(1, 5000, 'new'));
    screen.getByText('$5,000.00');
});

// AGPL-3.0-or-later
import { renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const { invoke } = vi.hoisted(() => ({ invoke: vi.fn(() => Promise.resolve({ data: { success: true, referralSettled: true }, error: null })) }));
vi.mock('@/integrations/supabase/runtimeClient', () => ({ supabase: { functions: { invoke } } }));

import { receiveInvite, saveMyInvite } from '@/lib/invites';
import { useTrackCalculation } from '../useTrackCalculation';

afterEach(() => {
    invoke.mockClear();
    localStorage.clear();
    vi.useRealTimers();
    window.history.replaceState(null, '', '/');
});

describe('website calculations in the usage totals', () => {
    it.each(['/', '/?utm_source=newsletter&utm_medium=email', '/?data=abc'])('counts a visit to %s once, rounded', async address => {
        window.history.replaceState(null, '', address);
        const { result } = renderHook(() => useTrackCalculation());
        await result.current.trackCalculation({ totalAssets: 12_345, zakatDue: 308 });
        await result.current.trackCalculation({ totalAssets: 20_000, zakatDue: 500 });
        await waitFor(() => expect(invoke).toHaveBeenCalledTimes(1));
        expect(invoke).toHaveBeenCalledWith('track-zakat-calculation', { body: expect.objectContaining({ totalAssets: 12_000, zakatDue: 300 }) });
    });

    it.each(['chatgpt', 'claude', 'mcp'])('leaves out a report from %s, which the connector has counted', async source => {
        window.history.replaceState(null, '', `/?utm_source=${source}&utm_medium=widget`);
        const { result } = renderHook(() => useTrackCalculation());
        await result.current.trackCalculation({ totalAssets: 12_345, zakatDue: 308 });
        expect(invoke).not.toHaveBeenCalled();
    });
});

describe('an invite link that the person came through', () => {
    const calculate = async () => {
        const { result } = renderHook(() => useTrackCalculation());
        await result.current.trackCalculation({ totalAssets: 12_345, zakatDue: 308 });
        await waitFor(() => expect(invoke).toHaveBeenCalled());
        await Promise.resolve();
        const [, { body }] = invoke.mock.lastCall as unknown as [string, { body: { referredBy?: string } }];
        return body.referredBy;
    };

    it('is counted once, also in a new tab', async () => {
        receiveInvite('friend01');
        sessionStorage.clear();
        expect(await calculate()).toBe('friend01');
        await waitFor(() => expect(localStorage.getItem('zakat_received_invite')).toBeNull());
        expect(await calculate()).toBeUndefined();
    });

    it.each([
        ['the request', { data: null, error: new Error('offline') }],
        ['recording the referral', { data: { success: true, referralSettled: false }, error: null }],
    ])('is kept for another try when %s fails', async (_what, answer) => {
        receiveInvite('friend01');
        invoke.mockResolvedValueOnce(answer as never);
        expect(await calculate()).toBe('friend01');
        expect(await calculate()).toBe('friend01');
    });

    it('is forgotten after 30 days', async () => {
        vi.useFakeTimers({ now: Date.now() - 31 * 24 * 60 * 60 * 1000, toFake: ['Date'] });
        receiveInvite('friend01');
        vi.useRealTimers();
        expect(await calculate()).toBeUndefined();
    });

    it("is ignored when it is the person's own", async () => {
        saveMyInvite({ key: 'k', code: 'mine0001', userId: null });
        receiveInvite('mine0001');
        expect(await calculate()).toBeUndefined();
    });
});

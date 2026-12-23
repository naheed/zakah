/*
 * Copyright (C) 2026 ZakatFlow
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU Affero General Public License as published
 * by the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 */

import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const { mockMaybeSingle, mockInvoke } = vi.hoisted(() => ({
    mockMaybeSingle: vi.fn(),
    mockInvoke: vi.fn(),
}));

vi.mock('@/integrations/supabase/runtimeClient', () => ({
    supabase: {
        from: () => ({
            select: () => ({
                lte: () => ({
                    order: () => ({
                        limit: () => ({
                            maybeSingle: mockMaybeSingle,
                        }),
                    }),
                }),
            }),
        }),
        functions: {
            invoke: mockInvoke,
        },
    },
}));

import { useNisab } from '../useNisab';

function createWrapper() {
    const queryClient = new QueryClient({
        defaultOptions: { queries: { retry: false } },
    });
    return ({ children }: { children: React.ReactNode }) =>
        React.createElement(QueryClientProvider, { client: queryClient }, children);
}

beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-23T12:00:00Z') });
    vi.spyOn(console, 'error').mockImplementation(() => {});
    mockMaybeSingle.mockReset();
    mockInvoke.mockReset();
});

afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
});

describe('useNisab', () => {
    it('returns fresh row for today without invoking edge function', async () => {
        const fresh = { date: '2026-12-23', gold_price: 3610, silver_price: 41.7, currency: 'USD' };
        mockMaybeSingle.mockResolvedValue({ data: fresh, error: null });

        const { result } = renderHook(() => useNisab(), { wrapper: createWrapper() });
        await waitFor(() => expect(result.current.isSuccess).toBe(true));

        expect(result.current.data).toEqual(fresh);
        expect(mockInvoke).not.toHaveBeenCalled();
    });

    it('invokes fetch-daily-nisab when live row is stale and returns refreshed latest', async () => {
        const stale = { date: '2026-02-20', gold_price: 5059.3, silver_price: 82.28, currency: 'USD' };
        const refreshed = { date: '2026-12-23', gold_price: 3610.28, silver_price: 41.75, currency: 'USD' };
        mockMaybeSingle.mockResolvedValue({ data: stale, error: null });
        mockInvoke.mockResolvedValue({ data: { success: true, latest: refreshed }, error: null });

        const { result } = renderHook(() => useNisab(), { wrapper: createWrapper() });
        await waitFor(() => expect(result.current.isSuccess).toBe(true));

        expect(mockInvoke).toHaveBeenCalledWith('fetch-daily-nisab', { body: { mode: 'daily' } });
        expect(result.current.data).toEqual(refreshed);
    });

    it('falls back to existing stale row when edge function fails', async () => {
        const stale = { date: '2026-02-20', gold_price: 5059.3, silver_price: 82.28, currency: 'USD' };
        mockMaybeSingle.mockResolvedValue({ data: stale, error: null });
        mockInvoke.mockResolvedValue({ data: null, error: new Error('unavailable') });

        const { result } = renderHook(() => useNisab(), { wrapper: createWrapper() });
        await waitFor(() => expect(result.current.isSuccess).toBe(true));

        expect(mockInvoke).toHaveBeenCalledOnce();
        expect(result.current.data).toEqual(stale);
    });

    it('does not invoke fetch-daily-nisab for historical date lookups', async () => {
        const historical = { date: '2025-01-14', gold_price: 2670, silver_price: 30.1, currency: 'USD' };
        mockMaybeSingle.mockResolvedValue({ data: historical, error: null });

        const { result } = renderHook(() => useNisab(new Date('2025-01-15T00:00:00Z')), {
            wrapper: createWrapper(),
        });
        await waitFor(() => expect(result.current.isSuccess).toBe(true));

        expect(result.current.data).toEqual(historical);
        expect(mockInvoke).not.toHaveBeenCalled();
    });

    it('returns lagged weekend quote without refreshing when recently fetched', async () => {
        const lagged = {
            date: '2026-12-22',
            gold_price: 3605,
            silver_price: 41.6,
            currency: 'USD',
            updated_at: '2026-12-23T11:30:00Z',
            meta: { source: 'gold-api.com', fetched_at: '2026-12-23T11:30:00Z' },
        };
        mockMaybeSingle.mockResolvedValue({ data: lagged, error: null });

        const { result } = renderHook(() => useNisab(), { wrapper: createWrapper() });
        await waitFor(() => expect(result.current.isSuccess).toBe(true));

        expect(result.current.data).toEqual(lagged);
        expect(mockInvoke).not.toHaveBeenCalled();
    });
});

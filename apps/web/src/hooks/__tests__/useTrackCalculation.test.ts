// AGPL-3.0-or-later
import { renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const { invoke } = vi.hoisted(() => ({ invoke: vi.fn(() => Promise.resolve({ error: null })) }));
vi.mock('@/integrations/supabase/runtimeClient', () => ({ supabase: { functions: { invoke } } }));

import { useTrackCalculation } from '../useTrackCalculation';

afterEach(() => {
    invoke.mockClear();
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

/*
 * Copyright (C) 2026 ZakatFlow
 *
 * AGPL-3.0-or-later
 */

import { afterEach, describe, expect, it, vi } from 'vitest';
import * as supabase from '../supabase.js';
import { connectClient } from './helpers/client.js';

afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
});

describe('estimates in a chat', () => {
    it('are not recorded, on the live service too', async () => {
        vi.stubEnv('K_SERVICE', 'zakah-git');
        const invoke = vi.fn().mockResolvedValue({ error: null });
        vi.spyOn(supabase, 'getSupabase').mockReturnValue({ functions: { invoke } } as never);
        vi.spyOn(console, 'error').mockImplementation(() => {}); // prices fall back

        const mcp = await connectClient();
        const amounts = { cash: 30_000, stocks: 50_000 };
        const estimate = await mcp.call('calculate_zakat', { ...amounts, madhab: 'hanafi' });
        const comparison = await mcp.call('compare_madhabs', { ...amounts, methodologies: ['shafii', 'bradford'] });
        expect([estimate.isError, comparison.isError]).toEqual([undefined, undefined]);
        expect(invoke).not.toHaveBeenCalled();
    });
});

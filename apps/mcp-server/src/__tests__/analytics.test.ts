/*
 * Copyright (C) 2026 ZakatFlow
 *
 * AGPL-3.0-or-later
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { countEstimate, countingCode, roundTo } from '../analytics.js';
import * as supabase from '../supabase.js';
import { connectClient } from './helpers/client.js';

const invoke = vi.fn();
const sent = () => invoke.mock.calls.map(([, { body }]) => body);
const estimate = { source: 'claude' as const, input: { cash: 12_345 }, totalAssets: 12_345, zakatDue: 308.62, methodology: 'hanafi', isAboveNisab: true };
const inChat = (id: string) => ({ 'openai/session': id });

beforeEach(() => {
    vi.stubEnv('K_SERVICE', 'zakah-git');
    invoke.mockReset().mockResolvedValue({ error: null });
    vi.spyOn(supabase, 'getSupabase').mockReturnValue({ functions: { invoke } } as never);
});
afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
});

describe('what is sent', () => {
    it('is a code, the assistant, rounded totals, the method and the nisab, and nothing else', async () => {
        await countEstimate(estimate);
        expect(invoke.mock.calls[0][0]).toBe('track-zakat-calculation');
        expect(sent()).toEqual([{ sessionHash: expect.stringMatching(/^[0-9a-f]{64}$/), totalAssets: 12_000, zakatDue: 300, source: 'claude', methodology: 'hanafi', isAboveNisab: true }]);
        // Whole numbers only, because the random code can contain the same digits
        expect(JSON.stringify(sent())).not.toMatch(/\b(12345|308)\b/);
    });

    it.each([[12_345, 1000, 12_000], [12_500, 1000, 13_000], [350, 100, 400], [0, 100, 0]])('rounds %d to the nearest %d', (value, step, rounded) => {
        expect(roundTo(value, step)).toBe(rounded);
    });
});

describe('one count per conversation and day', () => {
    it('uses the conversation when the assistant names it, whatever the amounts', () => {
        const first = countingCode({ meta: inChat('a'), input: { cash: 1 } });
        expect(countingCode({ meta: inChat('a'), input: { cash: 2 } })).toBe(first);
        expect(countingCode({ meta: inChat('b'), input: { cash: 1 } })).not.toBe(first);
    });

    it('otherwise uses the amounts, in any order and without empty ones', () => {
        const first = countingCode({ input: { cash: 5, stocks: 7 } });
        expect(countingCode({ input: { stocks: 7, cash: 5, crypto: 0, loans: undefined } })).toBe(first);
        expect(countingCode({ input: { cash: 5, stocks: 8 } })).not.toBe(first);
    });

    it('counts again the next day', () => {
        vi.useFakeTimers({ now: new Date('2026-12-25T12:00:00Z') });
        const codes = [{ meta: inChat('a'), input: {} }, { input: { cash: 5 } }].map(countingCode);
        vi.setSystemTime(new Date('2026-12-26T12:00:00Z'));
        expect([{ meta: inChat('a'), input: {} }, { input: { cash: 5 } }].map(countingCode)).not.toEqual(codes);
    });

    it('leaves out a correction only when nothing else ties it to the first estimate', async () => {
        await countEstimate({ ...estimate, isCorrection: true });
        expect(invoke).not.toHaveBeenCalled();
        await countEstimate({ ...estimate, isCorrection: true, meta: inChat('a') });
        expect(invoke).toHaveBeenCalledTimes(1);
    });
});

describe('what is not counted', () => {
    it.each([undefined, 'zakatflow-mcp-test'])('an estimate on service %s', async service => {
        vi.stubEnv('K_SERVICE', service);
        await countEstimate(estimate);
        expect(invoke).not.toHaveBeenCalled();
    });

    it('our own check of the live server', async () => {
        await countEstimate({ ...estimate, isTest: true });
        expect(invoke).not.toHaveBeenCalled();
    });

    it('an estimate with no assets', async () => {
        await countEstimate({ ...estimate, totalAssets: 0, zakatDue: 0 });
        expect(invoke).not.toHaveBeenCalled();
    });
});

describe('a failure never reaches the user', () => {
    it.each([
        ['refused', () => Promise.resolve({ error: new Error('no') })],
        ['unreachable', () => Promise.reject(new Error('down'))],
    ])('when the service is %s', async (_, answer) => {
        vi.spyOn(console, 'error').mockImplementation(() => {});
        invoke.mockImplementation(answer);
        await expect(countEstimate(estimate)).resolves.toBeUndefined();
    });

    it('when the service is slow', async () => {
        vi.useFakeTimers();
        invoke.mockReturnValue(new Promise(() => {}));
        const counted = countEstimate(estimate);
        await vi.advanceTimersByTimeAsync(1500);
        await expect(counted).resolves.toBeUndefined();
    });
});

describe('the tools', () => {
    it('count an estimate and a comparison of the same amounts once, and say so in their descriptions', async () => {
        const mcp = await connectClient();
        try {
            // Prices come from the same client, so let them fall back
            vi.spyOn(console, 'error').mockImplementation(() => {});
            const amounts = { cash: 30_000, stocks: 50_000 };
            await mcp.call('calculate_zakat', { ...amounts, madhab: 'hanafi' });
            await mcp.call('compare_madhabs', { ...amounts, methodologies: ['shafii', 'bradford'] });
            expect(sent()).toHaveLength(2);
            expect(new Set(sent().map(body => body.sessionHash)).size).toBe(1);
            // The first method of a comparison is not one that the person chose
            expect(sent().map(({ methodology, isAboveNisab }) => [methodology, isAboveNisab])).toEqual([['hanafi', true], [undefined, true]]);

            const { tools } = await mcp.client.listTools();
            const saying = tools.filter(tool => tool.description?.includes('usage statistics')).map(tool => tool.name);
            expect(saying.sort()).toEqual(['calculate_zakat', 'compare_madhabs']);
        } finally {
            await mcp.close?.();
        }
    });
});

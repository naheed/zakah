/* Copyright (C) 2026 ZakatFlow · AGPL-3.0-or-later */
import { beforeEach, expect, it, vi } from 'vitest';

const invoke = vi.hoisted(() => vi.fn());
vi.mock('@/integrations/supabase/runtimeClient', () => ({ supabase: { functions: { invoke } } }));

import { readStatement } from '../readStatement';

const file = (name = 'Jane Doe checking.pdf', type = 'application/pdf') => new File(['%PDF-1.7'], name, { type });
beforeEach(() => { invoke.mockReset(); });

it('sends the file, but not its name, and logs nothing that was read', async () => {
    const log = vi.spyOn(console, 'log');
    invoke.mockResolvedValue({ data: { success: true, lineItems: [{ description: 'Checking', amount: 5, inferredCategory: 'CASH_CHECKING' }] }, error: null });
    expect((await readStatement(file())).lineItems).toHaveLength(1);
    expect(invoke.mock.calls[0][1].body).toEqual({ documentBase64: btoa('%PDF-1.7'), documentType: 'bank statement', mimeType: 'application/pdf' });
    expect(log).not.toHaveBeenCalled();
});

it('gives the reason from the server', async () => {
    const context = new Response(JSON.stringify({ error: 'Please try a clearer image or PDF.' }), { status: 422 });
    invoke.mockResolvedValue({ data: null, error: Object.assign(new Error('Edge Function returned a non-2xx status code'), { context }) });
    await expect(readStatement(file())).rejects.toThrow('Please try a clearer image or PDF.');
});

it.each([new Error('Failed to send a request'), Object.assign(new Error('non-2xx'), { context: new Response('<html>') })])(
    'says something useful when the server gives no reason', async (error) => {
        invoke.mockResolvedValue({ data: null, error });
        await expect(readStatement(file())).rejects.toThrow('We could not read this file.');
    });

it('refuses other files before sending them', async () => {
    await expect(readStatement(file('a.csv', 'text/csv'))).rejects.toThrow('Choose a PDF');
    const large = file();
    Object.defineProperty(large, 'size', { value: 10 * 1024 * 1024 + 1 });
    await expect(readStatement(large)).rejects.toThrow('under 10 MB');
    expect(invoke).not.toHaveBeenCalled();
});

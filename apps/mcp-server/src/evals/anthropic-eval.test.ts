// AGPL-3.0-or-later
import { Anthropic } from '@anthropic-ai/sdk';
import { describe, expect, it, vi } from 'vitest';
import { requestMapping } from './anthropic-eval';

const tool: Anthropic.Tool = { name: 'calculate_zakat', input_schema: { type: 'object' } };
const call = { type: 'tool_use', id: 'test', name: tool.name, input: { cash: 1000 } };

function mockClient(content: unknown[], stop_reason = 'tool_use') {
    const fetch = vi.fn(async (_url: unknown, _init?: RequestInit) =>
        Response.json({ type: 'message', role: 'assistant', content, stop_reason }));
    const client = new Anthropic({ apiKey: 'synthetic', baseURL: 'https://example.invalid', fetch, maxRetries: 0 });
    return { client, fetch };
}

describe('Ahmed matrix Claude mapping', () => {
    it('sends the supported Sonnet request and finds a tool call following thinking', async () => {
        const { client, fetch } = mockClient([{ type: 'thinking', thinking: 'fixture' }, call]);
        await expect(requestMapping(client, tool, 'test')).resolves.toEqual(call.input);
        expect(fetch).toHaveBeenCalledOnce();
        const body = JSON.parse(String(fetch.mock.calls[0][1]?.body));
        expect(body).toMatchObject({
            model: 'claude-sonnet-5-6', tools: [tool], tool_choice: { type: 'auto' },
            output_config: { effort: 'low' }, messages: [{ role: 'user', content: 'test' }],
        });
        expect(body.max_tokens).toBeGreaterThan(1024);
        for (const key of ['temperature', 'top_p', 'top_k']) expect(body).not.toHaveProperty(key);
    });

    it.each([
        { content: [call], stop: 'max_tokens' },
        { content: [], stop: 'end_turn' },
        { content: [call, call], stop: 'tool_use' },
        { content: [{ ...call, name: 'wrong' }], stop: 'tool_use' },
    ])('rejects incomplete or ambiguous mappings ($stop)', async ({ content, stop }) => {
        const { client } = mockClient(content, stop);
        await expect(requestMapping(client, tool, 'test')).rejects.toThrow('Expected one calculate_zakat');
    });
});

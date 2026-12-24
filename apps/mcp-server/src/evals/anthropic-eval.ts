// AGPL-3.0-or-later
import type { Anthropic } from '@anthropic-ai/sdk';

export const SONNET_MODEL = 'claude-sonnet-5-6';

/** Extract one mapping from the single-turn Ahmed evaluation. */
export async function requestMapping(client: Anthropic, tool: Anthropic.Tool, prompt: string) {
    const response = await client.messages.create({
        model: SONNET_MODEL,
        // Leave room for thinking before the tool call. Sonnet 5.6 rejects temperature.
        max_tokens: 4096,
        output_config: { effort: 'low' },
        tools: [tool],
        tool_choice: { type: 'auto' },
        messages: [{ role: 'user', content: prompt }],
    });

    const calls = response.content.filter(block => block.type === 'tool_use');
    if (response.stop_reason !== 'tool_use' || calls.length !== 1 || calls[0].name !== tool.name) {
        throw new Error(`Expected one ${tool.name} call (stop reason: ${response.stop_reason}, calls: ${calls.length}).`);
    }
    return calls[0].input;
}

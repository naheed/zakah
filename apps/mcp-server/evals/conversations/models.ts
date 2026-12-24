// AGPL-3.0-or-later
// One conversation with a model. Each provider keeps its own history, so the runner stays the same for all.
import Anthropic from '@anthropic-ai/sdk';

export interface ToolSpec { name: string; description: string; parameters: Record<string, unknown> }
export interface ToolCall { id: string; name: string; /** JSON text, which may be malformed. */ args: string }
export interface ToolOutput { id: string; output: string; isError: boolean }
export interface Tokens { input: number; cached: number; output: number }
export interface Reply { text: string; calls: ToolCall[]; tokens?: Tokens }
export interface Chat {
    say(text: string): Promise<Reply>;
    giveResults(results: ToolOutput[]): Promise<Reply>;
    close?(): Promise<void>;
}
export type StartChat = (setup: { instructions: string; tools: ToolSpec[] }) => Chat;

const MAX_RETRIES = 8;
const MAX_WAIT_MS = 60_000;

type OpenAiItem = Record<string, unknown> & { type?: string };
interface OpenAiReply {
    output: OpenAiItem[];
    usage?: { input_tokens: number; output_tokens: number; input_tokens_details?: { cached_tokens?: number } };
}

/** The OpenAI Responses API. Nothing is stored there, so reasoning is passed back encrypted. */
export function openAi(model: string, apiKey: string, baseUrl = 'https://api.openai.com/v1'): StartChat {
    const request = async (body: object): Promise<OpenAiReply> => {
        for (let attempt = 0; ; attempt++) {
            const response = await fetch(`${baseUrl}/responses`, {
                method: 'POST',
                headers: { 'content-type': 'application/json', authorization: `Bearer ${apiKey}` },
                body: JSON.stringify(body),
                signal: AbortSignal.timeout(120_000),
            });
            if (response.ok) return await response.json() as OpenAiReply;
            await response.body?.cancel();
            const retryable = response.status === 429 || response.status >= 500;
            if (!retryable || attempt === MAX_RETRIES) throw new Error(`model request failed with HTTP ${response.status}`);
            const asked = Number(response.headers.get('retry-after')) * 1000 || 0;
            const wait = Math.max(asked, 2 ** attempt * 1000) + Math.random() * 1000;
            await new Promise((resolve) => setTimeout(resolve, Math.min(wait, MAX_WAIT_MS)));
        }
    };
    return ({ instructions, tools }) => {
        const input: OpenAiItem[] = [];
        const next = async (): Promise<Reply> => {
            const { output, usage } = await request({
                model, instructions, input, store: false, include: ['reasoning.encrypted_content'],
                tools: tools.map((tool) => ({ type: 'function', strict: false, ...tool })),
            });
            input.push(...output);
            return {
                text: output.filter((item) => item.type === 'message')
                    .flatMap((item) => item.content as { text?: string }[]).map((part) => part.text ?? '').join('\n'),
                calls: output.filter((item) => item.type === 'function_call')
                    .map((item) => ({ id: String(item.call_id), name: String(item.name), args: String(item.arguments) })),
                tokens: usage && {
                    input: usage.input_tokens, cached: usage.input_tokens_details?.cached_tokens ?? 0, output: usage.output_tokens,
                },
            };
        };
        return {
            say(text) {
                input.push({ role: 'user', content: text });
                return next();
            },
            giveResults(results) {
                input.push(...results.map(({ id, output }) => ({ type: 'function_call_output', call_id: id, output })));
                return next();
            },
        };
    };
}

/** The Claude Messages API, at the model's default effort. */
export function claude(model: string, client = new Anthropic({ maxRetries: MAX_RETRIES })): StartChat {
    return ({ instructions, tools }) => {
        const messages: Anthropic.MessageParam[] = [];
        const next = async (): Promise<Reply> => {
            const { content, usage } = await client.messages.create({
                model, max_tokens: 16_000, system: instructions, messages, cache_control: { type: 'ephemeral' },
                tools: tools.map(({ name, description, parameters }) =>
                    ({ name, description, input_schema: parameters as Anthropic.Tool.InputSchema })),
            });
            // Everything goes back unchanged, including thinking. An empty turn cannot be sent back.
            if (content.length) messages.push({ role: 'assistant', content });
            const cached = usage.cache_read_input_tokens ?? 0;
            return {
                text: content.flatMap((block) => (block.type === 'text' ? [block.text] : [])).join('\n'),
                calls: content.flatMap((block) =>
                    (block.type === 'tool_use' ? [{ id: block.id, name: block.name, args: JSON.stringify(block.input) }] : [])),
                tokens: {
                    input: usage.input_tokens + (usage.cache_creation_input_tokens ?? 0) + cached, cached, output: usage.output_tokens,
                },
            };
        };
        return {
            say(text) {
                messages.push({ role: 'user', content: text });
                return next();
            },
            giveResults(results) {
                messages.push({
                    role: 'user',
                    content: results.map(({ id, output, isError }) =>
                        ({ type: 'tool_result', tool_use_id: id, content: output, is_error: isError })),
                });
                return next();
            },
        };
    };
}

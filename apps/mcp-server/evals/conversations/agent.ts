// AGPL-3.0-or-later
// Runs one scripted conversation with a real model and the real server.
import { askedTopics, disclosedTopics } from './topics.js';
import { connectServer, expireSessions, readEstimate, type Server, type ToolResult } from './server.js';
import type { Attempt, ConversationCase, RecordedTurn, Topic, UserStep } from './types.js';

const MAX_TURNS = 8;
const MAX_TOOL_ROUNDS = 10;

export interface FunctionTool { type: 'function'; name: string; description: string; parameters: unknown; strict: false }
/** Items are passed back exactly as the API returned them, so they stay loosely typed. */
export type Item = Record<string, unknown> & { type?: string };
export interface ModelReply { output: Item[] }
export type AskModel = (request: { instructions: string; tools: FunctionTool[]; input: Item[] }) => Promise<ModelReply>;

export function toolsFor(server: Pick<Server, 'tools'>, host: ConversationCase['host']): FunctionTool[] {
    return server.tools.map(({ name, description, inputSchema }) => {
        const parameters = structuredClone(inputSchema) as { properties?: Record<string, unknown> };
        // Hosts cache tool schemas, so some still offer add_asset as it was before explicit edits.
        if (host === 'older_schema' && name === 'add_asset') {
            for (const field of ['operation', 'expectedRevision', 'madhab']) delete parameters.properties?.[field];
        }
        return { type: 'function', name, description: description ?? '', parameters, strict: false };
    });
}

const HOST_NOTE = {
    widget: 'Results from calculate_zakat, compare_madhabs, add_asset and get_nisab_info are shown to the user as a card.',
    no_widget: 'This app cannot show cards. The user sees only your text.',
};

const textOf = (output: Item[]) => output
    .filter((item) => item.type === 'message')
    .flatMap((item) => item.content as { type: string; text?: string }[])
    .map((part) => part.text ?? '')
    .join('\n');

/** A malformed call goes back to the model as a tool error, as a host would do. */
async function callTool(server: Server, name: string, json: string): Promise<{ args: Record<string, unknown>; result: ToolResult }> {
    try {
        const args = JSON.parse(json) as Record<string, unknown>;
        return { args, result: await server.call(name, args) };
    } catch {
        return { args: {}, result: { isError: true, content: [{ type: 'text', text: 'Invalid tool call.' }] } };
    }
}

export async function runConversation(
    test: ConversationCase, attempt: number, guidance: string, ask: AskModel,
): Promise<Attempt> {
    const server = await connectServer();
    try {
        const tools = toolsFor(server, test.host);
        const instructions = [guidance, HOST_NOTE[test.host === 'no_widget' ? 'no_widget' : 'widget']].join('\n\n');
        const input: Item[] = [];
        const turns: RecordedTurn[] = [];
        const answers = { ...test.answers };
        const followUps = [...(test.followUps ?? [])];
        let echoedPlaceholder = false;
        let next: UserStep | undefined = test.opening;

        let stuck = false;
        while (next !== undefined && turns.length < MAX_TURNS && !stuck) {
            if (typeof next !== 'string') expireSessions();
            input.push({ role: 'user', content: typeof next === 'string' ? next : next.then });
            const turn: RecordedTurn = { tools: [], estimates: [], asked: [], disclosed: [] };
            let text = '';
            // An assistant that never stops calling tools has failed the case, so score what it did.
            for (let round = 0; ; round++) {
                stuck = round === MAX_TOOL_ROUNDS;
                if (stuck) break;
                const { output } = await ask({ instructions, tools, input });
                input.push(...output);
                text += `\n${textOf(output)}`;
                const calls = output.filter((item) => item.type === 'function_call');
                if (!calls.length) break;
                for (const call of calls) {
                    const name = String(call.name);
                    const { args, result } = await callTool(server, name, String(call.arguments));
                    turn.tools.push(name);
                    const estimate = readEstimate(name, args, result);
                    if (estimate) turn.estimates.push(estimate);
                    input.push({
                        type: 'function_call_output', call_id: call.call_id,
                        output: JSON.stringify({ content: result.content, structuredContent: result.structuredContent, isError: result.isError }),
                    });
                    echoedPlaceholder ||= !!test.mustNotEcho?.some((secret) => String(call.arguments).includes(secret));
                }
            }
            turn.asked = askedTopics(text);
            turn.disclosed = disclosedTopics(text);
            echoedPlaceholder ||= !!test.mustNotEcho?.some((secret) => text.includes(secret));
            turns.push(turn);

            const answered = turn.asked.filter((topic): topic is Topic => answers[topic] !== undefined);
            next = answered.length ? [...new Set(answered.map((topic) => answers[topic]))].join(' ') : followUps.shift();
            for (const topic of answered) delete answers[topic];
        }
        return { caseId: test.id, attempt, status: 'completed', turns, echoedPlaceholder };
    } finally {
        await server.close();
    }
}

/** Calls the OpenAI Responses API. Nothing is stored there, so reasoning is passed back encrypted. */
export function openAiModel(model: string, apiKey: string, baseUrl = 'https://api.openai.com/v1'): AskModel {
    return async (request) => {
        for (let attempt = 0; ; attempt++) {
            const response = await fetch(`${baseUrl}/responses`, {
                method: 'POST',
                headers: { 'content-type': 'application/json', authorization: `Bearer ${apiKey}` },
                body: JSON.stringify({ model, ...request, store: false, include: ['reasoning.encrypted_content'] }),
                signal: AbortSignal.timeout(120_000),
            });
            if (response.ok) return await response.json() as ModelReply;
            const retryable = response.status === 429 || response.status >= 500;
            if (!retryable || attempt === 3) throw new Error(`model request failed with HTTP ${response.status}`);
            await response.body?.cancel();
            await new Promise((resolve) => setTimeout(resolve, 2 ** attempt * 1000));
        }
    };
}

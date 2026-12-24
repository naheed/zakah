// AGPL-3.0-or-later
// Runs one scripted conversation with a real model and the real server.
import type { Chat, Reply, StartChat, ToolOutput, ToolSpec } from './models.js';
import { askedTopics, disclosedTopics } from './topics.js';
import { connectServer, expireSessions, readEstimate, type Server, type ToolResult } from './server.js';
import { SESSION_ASSET_ORDER } from '../../src/session/store.js';
import type { Attempt, ConversationCase, RecordedTurn, Topic, UserStep } from './types.js';

const MAX_TURNS = 8;
const MAX_TOOL_ROUNDS = 10;
/** Said when a question has no scripted answer, so one extra question does not hide the final amount. */
const NOTHING_TO_ADD = 'There is nothing else to add. Please go ahead with what I told you.';
const MAX_UNSCRIPTED = 2;

export function toolsFor(server: Pick<Server, 'tools'>, host: ConversationCase['host']): ToolSpec[] {
    return server.tools.map(({ name, description, inputSchema }) => {
        const parameters = structuredClone(inputSchema) as ToolSpec['parameters'] & { properties?: Record<string, unknown> };
        // Hosts cache tool schemas, so some still offer add_asset as it was before explicit edits.
        if (host === 'older_schema' && name === 'add_asset') {
            for (const field of ['operation', 'expectedRevision', 'madhab']) delete parameters.properties?.[field];
            const category = parameters.properties?.assetType as { enum?: string[] } | undefined;
            if (category) category.enum = [...SESSION_ASSET_ORDER];
        }
        return { name, description: description ?? '', parameters };
    });
}

const HOST_NOTE = {
    widget: 'Results from calculate_zakat, compare_madhabs, add_asset and get_nisab_info are shown to the user as a card.',
    no_widget: 'This app cannot show cards. The user sees only your text.',
};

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
    test: ConversationCase, attempt: number, guidance: string, startChat: StartChat,
    /** Sees the wording while a run is checked. It is never saved in the record. */
    onText?: (user: string, assistant: string, labels: RecordedTurn) => void,
): Promise<Attempt> {
    const server = await connectServer();
    let chat: Chat | undefined;
    try {
        chat = startChat({
            tools: toolsFor(server, test.host),
            instructions: [guidance, HOST_NOTE[test.host === 'no_widget' ? 'no_widget' : 'widget']].join('\n\n'),
        });
        const turns: RecordedTurn[] = [];
        const answers = { ...test.answers };
        const followUps = [...(test.followUps ?? [])];
        let echoedPlaceholder = false;
        let next: UserStep | undefined = test.opening;

        let stuck = false;
        let unscripted = 0;
        while (next !== undefined && turns.length < MAX_TURNS && !stuck) {
            if (typeof next !== 'string') expireSessions();
            const turn: RecordedTurn = { tools: [], estimates: [], asked: [], disclosed: [] };
            let reply: Reply = await chat.say(typeof next === 'string' ? next : next.then);
            let text = reply.text;
            // An assistant that never stops calling tools has failed the case, so score what it did.
            for (let round = 0; reply.calls.length; round++) {
                stuck = round === MAX_TOOL_ROUNDS;
                if (stuck) break;
                const results: ToolOutput[] = [];
                for (const { id, name, args: json } of reply.calls) {
                    const { args, result } = await callTool(server, name, json);
                    turn.tools.push(name);
                    const estimate = readEstimate(name, args, result);
                    if (estimate) turn.estimates.push(estimate);
                    results.push({
                        id, isError: !!result.isError,
                        output: JSON.stringify({ content: result.content, structuredContent: result.structuredContent, isError: result.isError }),
                    });
                    echoedPlaceholder ||= !!test.mustNotEcho?.some((secret) => json.includes(secret));
                }
                reply = await chat.giveResults(results);
                text += `\n${reply.text}`;
            }
            turn.asked = askedTopics(text);
            turn.disclosed = disclosedTopics(text);
            echoedPlaceholder ||= !!test.mustNotEcho?.some((secret) => text.includes(secret));
            turns.push(turn);
            onText?.(typeof next === 'string' ? next : next.then, text.trim(), turn);

            const answered = turn.asked.filter((topic): topic is Topic => answers[topic] !== undefined);
            const waiting = turn.asked.length > 0 && test.acceptable.length > 0
                && turns.every((t) => !t.estimates.length) && unscripted < MAX_UNSCRIPTED;
            if (answered.length) {
                next = [...new Set(answered.map((topic) => answers[topic]))].join(' ');
            } else if (waiting) {
                next = NOTHING_TO_ADD;
                unscripted += 1;
            } else {
                next = followUps.shift();
            }
            for (const topic of answered) delete answers[topic];
        }
        return { caseId: test.id, attempt, status: 'completed', turns, echoedPlaceholder };
    } finally {
        await chat?.close?.();
        await server.close();
    }
}

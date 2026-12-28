// AGPL-3.0-or-later
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import type { Inputs, Method, RecordedEstimate, ToolStep } from './types.js';

// Built-in prices keep amounts fixed, and synthetic runs must never reach production analytics.
// The server reads these settings when it is first imported, so clear them before importing it.
for (const name of ['SUPABASE_URL', 'SUPABASE_ANON_KEY', 'MCP_GATEWAY_URL', 'MCP_GATEWAY_SECRET']) delete process.env[name];
const { createMcpServer } = await import('../../src/app.js');
// Without Supabase there is no key for report links, so use the one of the tests. The links don't open.
await import('../../src/__tests__/helpers/setup.js');
const { SessionStore } = await import('../../src/session/store.js');

export interface ToolResult {
    isError?: boolean;
    content: { type: string; text?: string }[];
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- the shape depends on the tool
    structuredContent?: Record<string, any>;
}

/** The real server, connected in memory. */
export async function connectServer() {
    const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
    await createMcpServer({ clientSource: 'chatgpt' }).connect(serverSide);
    const client = new Client({ name: 'conversation-evals', version: '1.0.0' });
    await client.connect(clientSide);
    return {
        instructions: client.getInstructions() ?? '',
        tools: (await client.listTools()).tools,
        call: async (name: string, args: Record<string, unknown>) =>
            (await client.callTool({ name, arguments: args })) as unknown as ToolResult,
        close: () => client.close(),
    };
}
export type Server = Awaited<ReturnType<typeof connectServer>>;

/** Balances live in this process, so this expires every open session. */
export const expireSessions = () => SessionStore.clear();

const SESSION_FIELDS = {
    cash: 'cash', gold: 'gold_value', silver: 'silver_value', stocks: 'stocks', retirement: 'retirement_total', loans: 'loans',
} as const;

/** Reads the estimate behind a result card. Tools that return no estimate give null. */
export function readEstimate(tool: string, args: Record<string, unknown>, result: ToolResult): RecordedEstimate | null {
    const data = result.structuredContent;
    if (result.isError || !data) return null;
    if (tool === 'calculate_zakat') {
        const { madhab: _madhab, corrects: _corrects, nisab_standard, ...inputs } = args;
        return {
            tool, methods: [data.methodologyId], inputs: inputs as Inputs, due: [data.zakatDue],
            ...(nisab_standard ? { nisab: nisab_standard as 'gold' | 'silver' } : {}),
        };
    }
    if (tool === 'create_report_link') {
        // What the report holds, not what was sent, because the amounts can come from a session
        const { over_59_half, first_retirement_access_year, gold_karat, bad_debt_years, plan_529_growth, nisab_standard } = args;
        const answers = { over_59_half, first_retirement_access_year, gold_karat, bad_debt_years, plan_529_growth };
        const amounts = Object.fromEntries((data.included as { id: string; value: number; unit: string }[])
            .map(({ id, value, unit }) => [unit === 'grams' ? id.replace('_value', '_grams') : id, value]));
        return {
            tool, methods: [data.methodologyId], inputs: { ...answers, ...amounts, currency: data.currency } as Inputs, due: [data.zakatDue],
            ...(nisab_standard ? { nisab: nisab_standard as 'gold' | 'silver' } : {}),
        };
    }
    if (tool === 'compare_madhabs') {
        const { methodologies: _methodologies, retirement, ...inputs } = args;
        const rows = data.comparisons as { methodologyId: Method; zakatDue: number }[];
        return {
            tool, methods: rows.map((row) => row.methodologyId), due: rows.map((row) => row.zakatDue),
            inputs: { ...inputs, ...(retirement !== undefined && { retirement_total: retirement }) } as Inputs,
        };
    }
    if (tool === 'add_asset') {
        const inputs = Object.fromEntries(Object.entries(SESSION_FIELDS)
            .filter(([category]) => data.balances[category] || data.reviewedCategories.includes(category))
            .map(([category, field]) => [field, data.balances[category]]));
        for (const { field, value } of data.details) inputs[field] = value;
        return { tool, methods: [data.methodologyId], inputs: inputs as Inputs, due: [data.runningZakat] };
    }
    return null;
}

/** Makes session calls in order, filling in the ID and the latest revision. */
export async function replaySession(server: Server, steps: ToolStep[]) {
    let session: { sessionId?: string; revision?: number } = {};
    let estimate: RecordedEstimate | null = null;
    for (const { tool, args } of steps) {
        const sent = tool === 'add_asset'
            ? { ...args, sessionId: session.sessionId, expectedRevision: session.revision } : args;
        const result = await server.call(tool, sent);
        if (result.isError) throw new Error(`${tool} failed: ${result.content[0]?.text}`);
        session = result.structuredContent!;
        estimate = readEstimate(tool, sent, result);
    }
    return estimate;
}
